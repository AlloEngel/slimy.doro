import { useEffect, useRef, useState } from "react";
import {
    ArrowDownLeft, ArrowDownRight, ArrowUpLeft, ArrowUpRight, Check, Crosshair,
    Minus, Plus, RotateCcw, X,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { snapWindow } from "@/lib/tauri";
import { getThemes } from "@/lib/theme";
import { DEFAULT_TIMER_SETTINGS } from "@/types";
import { UNPIN } from "./TitleBarControls";

const positions = [
    ["top-left", "Top left", ArrowUpLeft],
    ["top-right", "Top right", ArrowUpRight],
    ["center", "Center", Crosshair],
    ["bottom-left", "Bottom left", ArrowDownLeft],
    ["bottom-right", "Bottom right", ArrowDownRight],
] as const;
const pages = ["Display", "Timer", "Window"] as const;
const fields = [
    ["focusMinutes", "Focus", 120],
    ["shortBreakMinutes", "Short break", 120],
    ["longBreakMinutes", "Long break", 120],
    ["cyclesBeforeLongBreak", "Cycles", 12],
] as const;

function Toggle({ label, checked, onChange }: {
    label: string;
    checked: boolean;
    onChange: () => void;
}) {
    return (
        <button className="toggle" role="switch" aria-checked={checked} onClick={onChange}>
            {label}
            <span aria-hidden="true">{checked && <Check />}</span>
        </button>
    );
}

function NumberField({ label, value, onChange, initial, max }: {
    label: string;
    value: number;
    onChange: (value: number) => void;
    initial: number;
    max: number;
}) {
    const [draft, setDraft] = useState(String(value));
    useEffect(() => setDraft(String(value)), [value]);

    return (
        <div className="number-field">
            <label htmlFor={label.replace(" ", "-")}>{label}</label>
            <button onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label={`Decrease ${label}`}>
                <Minus />
            </button>
            <input id={label.replace(" ", "-")} type="number" min={1} max={max} value={draft}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => {
                    const next = draft ? Math.min(max, Math.max(1, Math.round(Number(draft)))) : value;
                    setDraft(String(next));
                    if (next !== value) onChange(next);
                }}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.currentTarget.blur();
                        e.currentTarget.focus();
                    }
                    if (e.key === "Escape" && draft !== String(value)) {
                        e.stopPropagation();
                        setDraft(String(value));
                    }
                }} />
            <button onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`Increase ${label}`}>
                <Plus />
            </button>
            <button disabled={value === initial} onClick={() => onChange(initial)}
                aria-label={`Reset ${label} to ${initial}`} title={`Reset to ${initial}`}>
                <RotateCcw />
            </button>
        </div>
    );
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
    const [page, setPage] = useState<typeof pages[number]>("Display");
    const content = useRef<HTMLDivElement>(null);
    const settings = useAppStore((s) => s.settings);
    const cycle = useAppStore((s) => s.cycle);
    const started = useAppStore((s) => s.isRunning || s.secondsLeft < s.sessionDuration);
    const {
        setOpacity, setTheme, toggleBlurBackground, toggleShowSlime, toggleShowTimer,
        toggleShowTodo, toggleAlwaysOnTop, toggleSound, toggleNotifications,
        updateTimerSettings, resetCycles,
    } = useAppStore.getState();
    const { timer, blurBackground, opacity } = settings;

    useEffect(() => {
        if (content.current) content.current.scrollTop = 0;
    }, [page]);

    useEffect(() => {
        function closeOnEscape(e: KeyboardEvent) {
            if (e.key !== "Escape" || e.isComposing || e.defaultPrevented) return;
            if (e.target instanceof HTMLInputElement) e.target.blur();
            onClose();
        }
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [onClose]);

    return (
        <section className="settings" aria-labelledby="settings-title">
            <header>
                <h1 id="settings-title">Settings</h1>
                <button autoFocus onClick={onClose} title="Close settings (Esc)" aria-label="Close settings">
                    <X />
                </button>
            </header>
            <div className="pages" role="group" aria-label="Settings sections">
                {pages.map((item) => (
                    <button key={item} aria-pressed={page === item} onClick={() => setPage(item)}>
                        {item}
                    </button>
                ))}
            </div>
            <div className="preferences" ref={content} data-no-drag>
                {page === "Display" && (
                    <>
                        <label className="theme">
                            Theme
                            <select value={settings.themeId} onChange={(e) => setTheme(e.target.value)}>
                                {getThemes().map((theme) => (
                                    <option key={theme.id} value={theme.id}>{theme.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="opacity">
                            Window opacity <span>{blurBackground ? "Auto" : `${opacity}%`}</span>
                            <input type="range" min={0} max={100} step={5} value={opacity}
                                aria-label="Window opacity" aria-valuetext={`${opacity}%`}
                                onChange={(e) => setOpacity(Number(e.target.value))}
                                disabled={blurBackground} />
                        </label>
                        <Toggle label="Background blur" checked={blurBackground} onChange={toggleBlurBackground} />
                        {blurBackground && <p>Turn off blur to adjust opacity.</p>}
                        <h2>Modules</h2>
                        <Toggle label="Slime" checked={settings.showSlime} onChange={toggleShowSlime} />
                        <Toggle label="Timer" checked={settings.showTimer} onChange={toggleShowTimer} />
                        <Toggle label="Task list" checked={settings.showTodo} onChange={toggleShowTodo} />
                    </>
                )}
                {page === "Timer" && (
                    <>
                        <h2>Duration in minutes</h2>
                        {fields.map(([key, label, max]) => (
                            <NumberField key={key} value={timer[key]} initial={DEFAULT_TIMER_SETTINGS[key]}
                                label={label} max={max} onChange={(n) => updateTimerSettings({ [key]: n })} />
                        ))}
                        <p>Cycles count focus sessions before a long break.</p>
                        {started && <p>New durations apply after this session or a reset.</p>}
                        <Toggle label="Auto-start next session" checked={timer.autoStartNext}
                            onChange={() => updateTimerSettings({ autoStartNext: !timer.autoStartNext })} />
                        <div className="cycles">
                            <span>Cycle {cycle}/{timer.cyclesBeforeLongBreak}</span>
                            <button disabled={cycle === 1} onClick={resetCycles} title="Keep the timer and return to cycle 1">
                                <RotateCcw /> Reset cycles
                            </button>
                        </div>
                    </>
                )}
                {page === "Window" && (
                    <>
                        <Toggle label="Always on top" checked={settings.alwaysOnTop} onChange={toggleAlwaysOnTop} />
                        <h2>Window position</h2>
                        <div className="positions">
                            {positions.map(([id, label, Icon]) => (
                                <button key={id} title={label} aria-label={label} onClick={() => snapWindow(id)}>
                                    <Icon />
                                </button>
                            ))}
                        </div>
                        <h2>Alerts</h2>
                        <Toggle label="Chiptune sounds" checked={settings.soundEnabled} onChange={toggleSound} />
                        <Toggle label="Desktop notifications" checked={settings.notificationsEnabled}
                            onChange={toggleNotifications} />
                        <h2>Pin mode</h2>
                        <p>Clicks pass through the pinned window. Press <kbd>{UNPIN}</kbd> to unlock it.</p>
                    </>
                )}
            </div>
        </section>
    );
}
