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
