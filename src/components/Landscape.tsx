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
        <svg className="landscape" viewBox={tall ? "0 -62 116 96" : "0 0 116 34"} preserveAspectRatio="none"
            shapeRendering="crispEdges" aria-hidden="true">
            {tall && (
                <>
                    <path fill="var(--horizon)" d="M0 0h17v-2h9v2h22v2h26v-5h15v-2h17v2h10v31H0Z" />
                    <path fill="var(--ridge)" d="M0 -8h5v2h4v2h5v2h4v3h4v3h6v3h4v3h41V6h5V4h4V1h4v-3h4v-3h4v-3h3v-3h3v-3h3v3h4v4h5v3h4v18H0Z" />
                    <path fill="var(--starlight)" d="M8 -51h1v1H8zm26 9h1v1h-1zm13-13h1v1h-1zm14 13h1v1h-1zm13 14h1v1h-1zm31-13h1v1h-1zm-99 19h1v1H6zM78 -55h2v3h3v2h-3v3h-2v-3h-3v-2h3zM13 -31h1v2h2v1h-2v2h-1v-2h-2v-1h2Z" />
                </>
            )}
            <g transform={tall ? "translate(0 -42)" : undefined}>
            <path fill="var(--sky)" opacity={tall ? 0 : 1} d="M0 9h18V8h9v1h6v1h34V9h9v1h22V8h18v26H0Z" />
            <path fill="var(--horizon)" opacity={tall ? 0 : 1} d="M0 14h20v-1h17v1h17v1h20v-2h25v-1h17v22H0Z" />
            <g fill="var(--starlight)">
                {resting
                    ? <path d="M22 3h4v1h-2v1h-1v4h1v1h4V9h1v2h-1v1h-2v1h-4v-1h-2v-2h-1V6h1V4h2Z" />
                    : <path d="M20 6h5v1h2v2h1v5H17V9h1V7h2Z" />}
                <path d="M6 3h1v1H6zm28 2h1v1h-1zm39-3h1v1h-1zm11 4h1v1h-1zm22-3h1v1h-1z" />
                <path d="M93 3h1v2h2v1h-2v2h-1V6h-2V5h2zM39 8h1v1h1v1h-1v1h-1v-1h-1V9h1z" />
            </g>
            <path fill="var(--cloud)" d="M4 10h6V8h5v1h3v2H4zm18 2h7v-1h5v1h3v1H22zm54-2h4V9h5v1h4v1H76zm22-3h4V6h6v2H98z" />
            </g>
            <path fill="var(--ridge)" d="M0 13h9v2h4v2h8v2h5v-2h3v-2h4v-2h2v2h3v2h3v2h4v2h24v-2h5v-2h6v-2h4v-2h3v-2h3v2h3v3h3v2h5v-2h8v-2h7v20H0Z" />
            <g fill="var(--woods)">
                <Pine x={2} y={8} /><Pine small x={12} y={14} /><Pine small x={19} y={16} />
                <Pine small x={32} y={18} /><Pine small x={80} y={19} /><Pine small x={88} y={16} />
                <Pine x={101} y={9} /><Pine small x={109} y={13} />
                <path d="M0 20h14v2h9v1h10v2h50v-1h9v-3h24v13H0Z" />
            </g>
            <g fill="var(--surface)">
                <Pine x={8} y={10} /><Pine small x={17} y={19} /><Pine small x={26} y={21} />
                <Pine x={111} y={7} /><Pine small x={97} y={18} />
                <path d="M0 23h7v2h7v1h6v1h12v1h8v-1h36v1h7v-1h12v-2h8v-2h13v11H0Z" />
            </g>
            <path fill="var(--accent)" d="M26 27h3v1h-3zm10 2h5v1h-5zm8-2h28v1H44zm31 2h4v1h-4zm13-3h2v1h-2z" />
            <path fill="var(--ridge)" d="M13 29h5v1h-5zm17 2h3v1h-3zm13-2h5v1h-5zm8 1h9v1h-9zm18-1h3v1h-3zm15 1h4v1h-4zm16-3h4v1h-4z" />
            <path fill="var(--starlight)" d="M22 24h1v1h-1zm2 2h1v1h-1zm9-4h1v1h-1zm50 2h1v1h-1zm10-2h1v1h-1zm-2 3h1v1h-1z" />
        </svg>
    );
}
