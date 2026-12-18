use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};

use serde_json::Value;
use tauri::{AppHandle, Manager, Runtime};

const MAX_BYTES: u64 = 128 * 1024;

fn resolve_path<R: Runtime>(app: &AppHandle<R>, file_name: &str) -> Result<PathBuf, String> {
    if !matches!(file_name, "config.json" | "tasks.json") {
        return Err("Unrecognized app data file".into());
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join(file_name))
}

fn read_data(path: &Path) -> io::Result<Value> {
    match fs::symlink_metadata(path) {
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(Value::Null),
        Err(e) => return Err(e),
        Ok(info) if !info.is_file() || info.len() > MAX_BYTES => {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Invalid app data file",
            ));
        }
        Ok(_) => {}
    }
    let mut raw = String::new();
    File::open(path)?
        .take(MAX_BYTES + 1)
        .read_to_string(&mut raw)?;
    if raw.len() as u64 > MAX_BYTES {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "App data too large",
        ));
    }
    if raw.trim().is_empty() {
        return Ok(Value::Null);
    }
    Ok(serde_json::from_str(&raw)?)
}

fn write_data(path: &Path, contents: &Value) -> io::Result<()> {
    let data = serde_json::to_vec_pretty(contents)?;
    if data.len() as u64 > MAX_BYTES {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "App data too large",
        ));
    }
    let parent = path.parent().ok_or(io::ErrorKind::InvalidInput)?;
    let mut temp = tempfile::NamedTempFile::new_in(parent)?;
    temp.write_all(&data)?;
    temp.as_file().sync_all()?;
    temp.persist(path).map_err(|e| e.error)?;
    Ok(())
}

#[tauri::command]
pub fn read_json_file<R: Runtime>(app: AppHandle<R>, file_name: String) -> Result<Value, String> {
    read_data(&resolve_path(&app, &file_name)?).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn write_json_file<R: Runtime>(
    app: AppHandle<R>,
    file_name: String,
    contents: Value,
) -> Result<(), String> {
    write_data(&resolve_path(&app, &file_name)?, &contents).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn replaces_saved_data_only_after_a_successful_write() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("tasks.json");
        assert_eq!(read_data(&file).unwrap(), Value::Null);
        write_data(&file, &json!([])).unwrap();
        let tasks = json!([{"title": "Add pin feature"}]);
        write_data(&file, &tasks).unwrap();
        assert!(write_data(&file, &Value::String("a".repeat(MAX_BYTES as usize))).is_err());
        assert_eq!(read_data(&file).unwrap(), tasks);
        assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
    }

    #[test]
    fn rejects_invalid_or_oversized_data() {
        let dir = tempfile::tempdir().unwrap();
        let file = dir.path().join("config.json");
        for data in ["{".to_owned(), " ".repeat(MAX_BYTES as usize + 1)] {
            fs::write(&file, data).unwrap();
            assert!(read_data(&file).is_err());
        }
        assert!(read_data(dir.path()).is_err());
    }
}
