export function Ast({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
    </svg>
  );
}

export function Bars({ items }: { items: { label: string; value: number; color: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="flex items-end justify-around gap-2">
      {items.map((i, n) => (
        <div key={n} className="flex flex-col items-center gap-2">
          <div className="flex h-40 items-end">
            <div className="w-8 rounded-full" style={{ height: Math.max(10, (i.value / max) * 100) + "%", background: i.color }} />
          </div>
          <span className="text-xs">{i.label}</span>
          <span className="text-xs text-neutral-500">{i.value}</span>
        </div>
      ))}
    </div>
  );
}

export function Line({ labels, values }: { labels: string[]; values: number[] }) {
  const w = 320;
  const h = 110;
  const pad = 14;
  const max = Math.max(2, ...values);
  const step = (w - pad * 2) / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => [pad + i * step, h - pad - (v / max) * (h - pad * 2)]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  return (
    <svg viewBox={"0 0 " + w + " " + (h + 22)} className="w-full">
      <line x1={pad} x2={w - pad} y1={pad} y2={pad} stroke="#fff" strokeWidth="1.5" strokeDasharray="4 4" />
      <line x1={pad} x2={w - pad} y1={h / 2} y2={h / 2} stroke="#fff" strokeWidth="1.5" strokeDasharray="4 4" />
      {pts.map((p, i) => (
        <line key={"v" + i} x1={p[0]} x2={p[0]} y1={pad / 2} y2={h - pad / 2} stroke="#fff" strokeWidth="2" />
      ))}
      <path d={d} fill="none" stroke="#6a73de" strokeWidth="2.5" strokeLinejoin="round" />
      {pts.map((p, i) => (
        <circle key={"c" + i} cx={p[0]} cy={p[1]} r="4" fill="#6a73de" />
      ))}
      {labels.map((l, i) => (
        <text key={"t" + i} x={pts[i][0]} y={h + 14} textAnchor="middle" fontSize="10" fill="#555">{l}</text>
      ))}
    </svg>
  );
}
