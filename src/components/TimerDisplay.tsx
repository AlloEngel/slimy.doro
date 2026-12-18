import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

const modes = {
    focus: "Focus",
    "short-break": "Short break",
    "long-break": "Long break",
};

const digits = [
    "M1 0H6V1H7V8H6V9H1V8H0V1H1ZM2 2V7H5V2Z",
    "M3 0H5V7H7V9H1V7H3V3H1V1H3Z",
    "M1 0H6V1H7V5H6V6H2V7H7V9H0V5H1V4H5V2H0V1H1Z",
    "M0 0H6V1H7V4H6V5H7V8H6V9H0V7H5V5H2V3H5V2H0Z",
    "M0 0H2V4H5V0H7V9H5V6H0Z",
    "M0 0H7V2H2V3H6V4H7V8H6V9H0V7H5V5H0Z",
    "M1 0H6V2H2V3H6V4H7V8H6V9H1V8H0V1H1ZM2 5V7H5V5Z",
    "M0 0H7V4H6V5H5V6H4V9H2V5H3V4H4V3H5V2H0Z",
    "M1 0H6V1H7V4H6V5H7V8H6V9H1V8H0V5H1V4H0V1H1ZM2 2V3.5H5V2ZM2 5.5V7H5V5.5Z",
    "M1 0H6V1H7V8H6V9H1V7H5V6H1V5H0V1H1ZM2 2V4H5V2Z",
];

function Clock({ seconds }: { seconds: number }) {
    const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
    const time = minutes + ":" + String(seconds % 60).padStart(2, "0");
    const width = minutes.length * 9 + 20;
    return (
        <div role="timer" className="clock" aria-label="Time remaining">
            <span className="sr-only">{time}</span>
            <svg aria-hidden="true" width={width * 4} height="36" viewBox={`0 0 ${width} 9`}
                fill="currentColor" fillRule="evenodd" shapeRendering="crispEdges">
                {Array.from(time, (char, i) => char === ":" ? (
                    <path key={i} transform={`translate(${i * 9})`} d="M0 2h2v2H0ZM0 5h2v2H0Z" />
                ) : (
                    <path key={i} transform={`translate(${i * 9 - (i > minutes.length ? 5 : 0)})`}
                        d={digits[Number(char)]} />
                ))}
            </svg>
        </div>
    );
}

export function TimerDisplay() {
    const seconds = useAppStore((s) => s.secondsLeft);
    const duration = useAppStore((s) => s.sessionDuration);
    const running = useAppStore((s) => s.isRunning);
    const mode = useAppStore((s) => s.mode);
    const cycle = useAppStore((s) => s.cycle);
    const total = useAppStore((s) => s.settings.timer.cyclesBeforeLongBreak);
    const toggle = useAppStore((s) => s.startPause);
    const reset = useAppStore((s) => s.resetSession);
    const skip = useAppStore((s) => s.skipSession);
    const paused = !running && seconds < duration;
    const action = running ? "Pause" : paused ? "Resume" : mode === "focus" ? "Start focus" : "Start break";
    const next = mode !== "focus" ? "focus" : cycle >= total ? "long break" : "short break";

    return (
        <section className="timer" aria-label="Pomodoro">
            <div className="session-info" role="status" aria-atomic="true">
                <strong>{modes[mode]}</strong>
                <span className="sr-only">{running ? "Running" : paused ? "Paused" : "Ready"}</span>
                <span>Cycle {cycle}/{total}</span>
            </div>
            <Clock seconds={seconds} />
            <div className="progress" aria-hidden="true">
                <div style={{ width: `${100 * (1 - seconds / duration)}%` }} />
            </div>
            <div className="timer-actions">
                <button onClick={reset} aria-label="Reset session" title="Reset session">
                    <RotateCcw />
                </button>
                <button className="primary" onClick={toggle}>
                    {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                    {action}
                </button>
                <button onClick={skip} aria-label={`Skip to ${next}`} title={`Skip to ${next}`}>
                    <SkipForward />
                </button>
            </div>
        </section>
    );
}
