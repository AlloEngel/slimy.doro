import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { setPinMode, isTauri } from "@/lib/tauri";

export function useClickThrough() {
    const [pinned, setPinned] = useState(false);
    const pending = useRef(false);

    const togglePin = useCallback(async () => {
        if (pending.current) return;
        pending.current = true;
        try {
            await setPinMode(!pinned);
            setPinned(!pinned);
        } finally {
            pending.current = false;
        }
    }, [pinned]);

    useEffect(() => {
        if (!isTauri) return;
        const app = getCurrentWindow();
        const listeners = [
            app.listen("shortcut://force-unpin", () => setPinned(false)),
            app.listen("tray://toggle-pin", togglePin),
        ];
        return () => {
            for (const listener of listeners) void listener.then((stop) => stop());
        };
    }, [togglePin]);

    return { pinned, togglePin };
}
