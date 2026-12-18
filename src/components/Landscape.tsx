function Pine({ x, y, small }: { x: number; y: number; small?: boolean }) {
    return (
        <path transform={`translate(${x} ${y})`} d={small
            ? "M0 0h1v2h1v2h1v1H2v1h1v1h1v2H1v2H0V9h-3V7h1V6h1V5h-1V4h1V2h1Z"
            : "M0 0h1v2h1v2h1v2h1v1H2v1h1v1h1v2h1v1H3v1h1v1h1v1h1v2H2v2h-3v-2h-4v-2h1v-1h1v-1h1v-1h-2v-1h1V9h1V8h1V7h-2V6h1V4h1V2h1Z"}
        />
    );
}

export function Landscape({ resting, tall }: { resting: boolean; tall: boolean }) {
    return (
        <svg className="landscape" viewBox={tall ? "0 -62 116 96" : "0 0 116 34"}
            preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
            {tall && (
                <path fill="var(--horizon)" d="M0 -5h10v2h8v2h7v3h8v2h42V1h9v-4h7v-3h6v-3h7v3h5v2h7v32H0Z" />
            )}
            <g transform={tall ? "translate(0 -42)" : undefined}>
                <g fill="var(--starlight)" opacity=".78">
                    {resting ? (
                        <>
                            <path d="M22 3h4v1h-2v1h-1v4h1v1h4V9h1v2h-1v1h-2v1h-4v-1h-2v-2h-1V6h1V4h2Z" />
                            <path opacity=".7" d="M9 6h1v1H9zm28-2h1v1h-1zm55 2h1v1h-1zm12-3h1v1h-1z" />
                            {tall && <path opacity=".65" d="M15 -14h1v1h-1zm41 6h1v1h-1zm25-7h1v1h-1zm-13 31h1v1h-1z" />}
                        </>
                    ) : (
                        <path d="M20 6h5v1h2v2h1v5H17V9h1V7h2Z" />
                    )}
                </g>
                <path fill="var(--cloud)" d="M85 8h5V7h6v1h3v1H85zM23 12h6v-1h4v1h4v1H23z" />
            </g>
            {!tall && <path fill="var(--horizon)" d="M0 14h34v1h48v-2h34v17H0Z" />}
            <path fill="var(--ridge)" d="M0 12h9v2h7v2h10v-2h6v-2h5v2h5v2h5v3h23v-2h7v-2h6v-2h5v-2h7v2h8v2h13v17H0Z" />
            <g fill="var(--woods)">
                <Pine small x={18} y={15} />
                <Pine small x={99} y={14} />
                <path d="M0 19h15v2h11v2h10v1h45v-1h10v-2h12v-2h13v14H0Z" />
            </g>
            <g fill="var(--surface)">
                <Pine x={7} y={10} />
                <Pine small x={14} y={18} />
                <Pine x={109} y={8} />
                <path d="M0 23h11v2h12v1h12v1h46v-1h13v-1h11v-2h11v11H0Z" />
            </g>
        </svg>
    );
}
