// Lightweight SVG marigold. Server-rendered so it paints instantly as the hero poster,
// and reused as the 2D fallback. Its bloom is driven by the CSS variable --bloom (0 → 1).

const LAYERS = [
  { count: 22, len: 1.0, color: "#FFDDB2" },
  { count: 20, len: 0.86, color: "#FFD3A0" },
  { count: 17, len: 0.72, color: "#FCC488" },
  { count: 14, len: 0.58, color: "#F8B672" },
  { count: 11, len: 0.44, color: "#F3A85F" },
  { count: 8, len: 0.3, color: "#EE9C52" },
];

export default function MarigoldSVG({ className = "" }: { className?: string }) {
  return (
    <svg className={`marigold ${className}`} viewBox="-110 -110 220 220" aria-hidden="true">
      <defs>
        <radialGradient id="mg-glow">
          <stop offset="0%" stopColor="#FFE2B8" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFE2B8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="marigold__glow" r="105" fill="url(#mg-glow)" />
      <g className="marigold__stem">
        <path d="M0 18 C 3 50, -4 80, 0 108" stroke="#8FB39C" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M0 70 C 14 60, 26 62, 32 54 C 20 52, 8 58, 0 70 Z" fill="#A9C9B4" />
      </g>
      <g className="marigold__calyx">
        <path d="M-16 6 C -14 22, 14 22, 16 6 C 8 12, -8 12, -16 6 Z" fill="#8FB39C" />
      </g>
      {LAYERS.map((layer, li) => (
        <g key={li}>
          {Array.from({ length: layer.count }, (_, i) => {
            const a = (i / layer.count) * 360 - 180 + li * 7;
            return (
              <path
                key={i}
                className="marigold__petal"
                style={{ "--a": `${a}deg`, "--len": layer.len, "--li": li } as React.CSSProperties}
                d="M0 0 C 11 -10, 14 -34, 4 -52 Q 0 -57 -4 -52 C -14 -34, -11 -10, 0 0 Z"
                fill={layer.color}
                stroke="#E9B47E"
                strokeWidth="0.6"
              />
            );
          })}
        </g>
      ))}
      <circle className="marigold__heart" r="9" fill="#E8964A" />
    </svg>
  );
}

/** Gold line-art mandap, used in the 2D fallback. */
export function MandapLineArt({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 200" fill="none" stroke="#C9A85E" strokeWidth="1.6" aria-hidden="true">
      <path d="M40 70 L100 30 L160 70 Z" fill="#F4C2C2" fillOpacity="0.55" />
      <path d="M100 30 V18 M96 22 h8" />
      <path d="M45 70 V170 M155 70 V170 M70 70 V170 M130 70 V170" />
      <path d="M45 76 Q100 118 155 76" stroke="#F0A75A" strokeWidth="5" strokeLinecap="round" strokeDasharray="0.1 7" />
      <path d="M45 76 Q100 100 155 76" stroke="#F7BE7C" strokeWidth="4" strokeLinecap="round" strokeDasharray="0.1 6" />
      <path d="M30 170 H170 M24 178 H176" />
      {[50, 70, 90, 110, 130, 150].map((x) => (
        <g key={x}>
          <path d={`M${x - 5} 165 q5 6 10 0`} />
          <path d={`M${x} 163 q-2 -4 0 -8 q2 4 0 8`} fill="#FFB547" stroke="none" />
        </g>
      ))}
    </svg>
  );
}

/** Gold line-art eucalyptus arch, used in the 2D fallback. */
export function ArchLineArt({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 200" fill="none" stroke="#C9A85E" strokeWidth="1.6" aria-hidden="true">
      <path d="M45 178 V100 A55 55 0 0 1 155 100 V178" />
      {Array.from({ length: 16 }, (_, i) => {
        const t = Math.PI * (0.55 + (i / 15) * 0.48);
        const x = 100 + 55 * Math.cos(t);
        const y = 100 - 55 * Math.sin(t);
        return <ellipse key={i} cx={x} cy={y} rx="7" ry="3.2" transform={`rotate(${i * 23} ${x} ${y})`} fill="#CDE5D7" stroke="#9FC2AE" strokeWidth="0.8" />;
      })}
      {[
        [62, 62, "#F4C2C2"],
        [74, 52, "#D9CCEB"],
        [56, 78, "#FFD8A8"],
        [150, 128, "#F4C2C2"],
        [158, 142, "#E8C25A"],
      ].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r="5" fill={c as string} stroke="none" />
      ))}
      <path d="M20 182 C 60 176, 140 176, 180 182" stroke="#E8D3A3" />
    </svg>
  );
}

/** Small mandala / rangoli ornament in champagne gold. */
export function Mandala({ className = "", size = 64 }: { className?: string; size?: number }) {
  return (
    <svg className={className} width={size} height={size} viewBox="-50 -50 100 100" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true">
      <circle r="6" />
      <circle r="14" strokeDasharray="1 3" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} transform={`rotate(${i * 30})`} d="M0 -16 C 6 -24, 6 -34, 0 -44 C -6 -34, -6 -24, 0 -16 Z" />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={`d${i}`} transform={`rotate(${i * 30 + 15})`} cx="0" cy="-30" r="1.6" fill="currentColor" />
      ))}
      <circle r="47" strokeDasharray="0.5 4" />
    </svg>
  );
}
