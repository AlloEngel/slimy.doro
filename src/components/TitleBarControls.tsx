import { type RefObject } from "react";
import { Minus, Pin, PinOff, Settings, X } from "lucide-react";
import { closeApp, minimizeApp } from "@/lib/tauri";

interface Props {
    pinned: boolean;
    onTogglePin: () => void;
    onOpenSettings: () => void;
    settingsButton: RefObject<HTMLButtonElement>;
}

export const UNPIN = /Mac/i.test(navigator.platform) ? "Cmd+Shift+U" : "Ctrl+Shift+U";

export function TitleBarControls({ pinned, onTogglePin, onOpenSettings, settingsButton }: Props) {
    return (
        <header className="titlebar">
            <button
                aria-label="Pin window (click-through)"
                aria-pressed={pinned}
                title={pinned ? `Unpin (${UNPIN})` : `Pin and pass clicks through · ${UNPIN} to unlock`}
                onClick={onTogglePin}
            >
                {pinned ? <PinOff /> : <Pin />}
            </button>
            {pinned ? (
                <h1><span className="sr-only">slimy.doro</span>Unlock with <kbd>{UNPIN}</kbd></h1>
            ) : (
                <>
                    <h1>slimy<span>.</span>doro</h1>
                    <button ref={settingsButton} aria-label="Settings" title="Settings" onClick={onOpenSettings}>
                        <Settings />
                    </button>
                    <button aria-label="Minimize" title="Minimize" onClick={minimizeApp}>
                        <Minus />
                    </button>
                    <button aria-label="Close" title="Close" onClick={closeApp}>
                        <X />
                    </button>
                </>
            )}
        </header>
    );
}
