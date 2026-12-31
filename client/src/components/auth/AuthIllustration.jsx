export default function AuthIllustration({ icon: Icon }) {
  const bars = [40, 70, 55, 100, 85, 130];
  const points = [
    [123, 230], [167, 205], [211, 215], [255, 175], [299, 190], [343, 150],
  ];

  return (
    <div className="relative mx-auto aspect-[6/5] w-full max-w-md">
      <svg viewBox="0 0 480 400" className="h-full w-full" role="img" aria-label="Rising spending chart with coins">
        <defs>
          <linearGradient id="ai-coin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#00f2fe" />
            <stop offset="1" stopColor="#7b5cff" />
          </linearGradient>
          <linearGradient id="ai-bar" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#00f2fe" stopOpacity="0.12" />
            <stop offset="1" stopColor="#00f2fe" stopOpacity="0.9" />
          </linearGradient>
          <radialGradient id="ai-glow">
            <stop offset="0" stopColor="#00f2fe" stopOpacity="0.32" />
            <stop offset="1" stopColor="#00f2fe" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="240" cy="200" r="190" fill="url(#ai-glow)" />
        <circle cx="240" cy="200" r="150" fill="none" stroke="#00f2fe" strokeOpacity="0.2" strokeDasharray="4 8" />
        <circle cx="240" cy="200" r="112" fill="none" stroke="#ff6b81" strokeOpacity="0.25" />

        <rect x="70" y="110" width="340" height="200" rx="24" fill="#ffffff" fillOpacity="0.06" stroke="#ffffff" strokeOpacity="0.16" />

        {bars.map((h, i) => (
          <rect key={i} x={110 + i * 44} y={290 - h} width="26" height={h} rx="6" fill="url(#ai-bar)" />
        ))}

        <polyline
          points={points.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke="#ff6b81"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="5" fill="#1a102f" stroke="#ff6b81" strokeWidth="2.5" />
        ))}

        <g className="float-slow">
          <circle cx="410" cy="96" r="28" fill="url(#ai-coin)" />
          <text x="410" y="107" textAnchor="middle" fontSize="30" fontWeight="700" fill="#1a102f">$</text>
        </g>
        <g className="float-slower">
          <circle cx="66" cy="318" r="22" fill="#ff6b81" />
          <text x="66" y="327" textAnchor="middle" fontSize="24" fontWeight="700" fill="#1a102f">€</text>
        </g>
        <g className="float-slow">
          <circle cx="430" cy="300" r="18" fill="none" stroke="#00f2fe" strokeWidth="2" />
          <text x="430" y="307" textAnchor="middle" fontSize="19" fontWeight="700" fill="#00f2fe">₹</text>
        </g>
      </svg>

      {Icon && (
        <div className="absolute left-1/2 top-[27.5%] flex h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl border border-neon/40 bg-amethyst/80 shadow-[0_0_40px_rgba(0,242,254,0.45)] backdrop-blur-md">
          <Icon size={34} className="text-neon" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
