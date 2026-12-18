import { useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { resolveAnimation } from "@/lib/sprites";
import { useSpriteAnimation } from "@/hooks/useSpriteAnimation";
import { getSlimeFilter } from "@/lib/theme";
import { Landscape } from "./Landscape";
import type { SlimeState } from "@/types";

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

export function SlimeStage() {
    const isRunning = useAppStore((s) => s.isRunning);
    const tall = useAppStore((s) => !s.settings.showTimer);
    const resting = useAppStore((s) => s.mode !== "focus");
    const event = useAppStore((s) => s.lastEvent);
    const clearEvent = useAppStore((s) => s.clearLastEvent);
    const themeId = useAppStore((s) => s.settings.themeId);
    const [reduced, setReduced] = useState(motion.matches);
    const canvas = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const update = () => setReduced(motion.matches);
        motion.addEventListener("change", update);
        return () => motion.removeEventListener("change", update);
    }, []);

    const base: SlimeState = !isRunning ? "idle" : resting ? "sleep" : "walk";
    const active = reduced ? base : event?.kind ?? base;
    const config = useMemo(() => resolveAnimation(active), [active]);
    const { frameIndex } = useSpriteAnimation(config, clearEvent, reduced);
    const image = useMemo(() => {
        const sheet = new Image();
        sheet.src = config.src;
        return sheet;
    }, [config.src]);

    useEffect(() => {
        if (event && reduced) {
            const timeout = window.setTimeout(clearEvent, 900);
            return () => window.clearTimeout(timeout);
        }
    }, [event, reduced, clearEvent]);

    useEffect(() => {
        const ctx = canvas.current?.getContext("2d");
        if (!ctx) return;
        const size = config.frameSize;
        const draw = () => {
            ctx.clearRect(0, 0, size, size);
            ctx.drawImage(image, (frameIndex % config.frameCount) * size, 0, size, size, 0, 0, size, size);
        };
        if (image.complete && image.naturalWidth) draw();
        else image.addEventListener("load", draw);
        return () => image.removeEventListener("load", draw);
    }, [image, frameIndex, config]);

    return (
        <div className="stage" data-resting={resting}>
            <Landscape resting={resting} tall={tall} />
            <canvas ref={canvas} width={config.frameSize} height={config.frameSize}
                style={{ filter: `${getSlimeFilter(themeId)} var(--rim-light)` }}
                role="img" aria-label={`Slime companion, ${active}`} />
            {active === "sleep" && <span className="slime-note" aria-hidden="true">zZ</span>}
            {reduced && event && (
                <span className="slime-note" aria-hidden="true">{event.kind === "jump" ? "♥" : "↺"}</span>
            )}
        </div>
    );
}
