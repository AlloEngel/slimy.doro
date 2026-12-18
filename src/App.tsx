import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useAppStore } from "@/store/useAppStore";
import { usePomodoroTicker } from "@/hooks/usePomodoroTicker";
import { useClickThrough } from "@/hooks/useClickThrough";
import { useWindowDrag } from "@/hooks/useWindowDrag";
import { getThemeById, themeToCssVars } from "@/lib/theme";
import { COMPACT_HEIGHT, WINDOW_HEIGHT, WINDOW_WIDTH } from "@/lib/layout";
import {
    closeApp, isTauri, setAlwaysOnTop, setBackgroundEffect, setWindowHeight, setWindowWidth,
} from "@/lib/tauri";
import { SlimeStage } from "@/components/SlimeStage";
import { TimerDisplay } from "@/components/TimerDisplay";
import { TitleBarControls } from "@/components/TitleBarControls";
import { TodoList } from "@/components/TodoList";
import { SettingsPanel } from "@/components/SettingsPanel";

export default function App() {
    const hydrated = useAppStore((s) => s.hydrated);
    const hydrate = useAppStore((s) => s.hydrate);
    const settings = useAppStore((s) => s.settings);
    const [loadFailed, setLoadFailed] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const settingsButton = useRef<HTMLButtonElement>(null);
    const { pinned, togglePin } = useClickThrough();
    const handleDragStart = useWindowDrag();
    const { showSlime, showTimer, showTodo, blurBackground, alwaysOnTop } = settings;
    const height = settingsOpen || showTodo ? WINDOW_HEIGHT : COMPACT_HEIGHT;

    usePomodoroTicker();
    useEffect(() => {
        void hydrate().catch(() => setLoadFailed(true));
    }, [hydrate]);

    useEffect(() => {
        if (!hydrated) return;
        async function syncWindow() {
            await setWindowWidth(WINDOW_WIDTH);
            await setWindowHeight(height);
            await setBackgroundEffect(blurBackground);
            await setAlwaysOnTop(alwaysOnTop);
        }
        void syncWindow();
    }, [hydrated, height, blurBackground, alwaysOnTop]);

    useEffect(() => {
        if (pinned) setSettingsOpen(false);
    }, [pinned]);

    if (!hydrated && !loadFailed) return null;

    const theme = getThemeById(settings.themeId);
    const opacity = blurBackground ? 38 : settings.opacity;
    const style = {
        ...themeToCssVars(theme),
        "--opacity": `${opacity}%`,
        width: WINDOW_WIDTH,
        height,
    } as CSSProperties;

    if (loadFailed) {
        return (
            <main className="widget grid" style={style} onMouseDown={handleDragStart}>
                <section className="empty-widget p-4 text-center" role="alert">
                    <strong>Couldn’t load saved data</strong>
                    <p>Check config.json and tasks.json in the app data folder. Your files are unchanged.</p>
                    <button className="primary" onClick={() => location.reload()}>Try again</button>
                    <button onClick={closeApp}>Close</button>
                </section>
            </main>
        );
    }

    return (
        <main
            className={isTauri ? "widget" : "widget preview"}
            style={style}
            data-theme={theme.id}
            data-translucent={opacity < 80}
            onMouseDown={handleDragStart}
            aria-label="slimy.doro"
        >
            <div className="dashboard" hidden={settingsOpen}>
                <TitleBarControls
                    pinned={pinned}
                    onTogglePin={togglePin}
                    settingsButton={settingsButton}
                    onOpenSettings={() => setSettingsOpen(true)}
                />
                {(showSlime || showTimer) && (
                    <div className="session">
                        {showSlime && <SlimeStage />}
                        {showTimer && <TimerDisplay />}
                    </div>
                )}
                {showTodo && <TodoList />}
                {!showSlime && !showTimer && !showTodo && (
                    <div className="empty-widget">
                        All modules are hidden.
                        <button className="primary" onClick={() => setSettingsOpen(true)}>
                            Choose modules
                        </button>
                    </div>
                )}
            </div>
            {settingsOpen && (
                <SettingsPanel onClose={() => {
                    setSettingsOpen(false);
                    requestAnimationFrame(() => settingsButton.current?.focus());
                }} />
            )}
        </main>
    );
}
