export function TitleEmblem() {
  return (
    <svg
      viewBox="0 0 560 156"
      className="w-[min(520px,88vw)] h-auto select-none drop-shadow-[0_6px_0_rgba(51,56,71,0.28)]"
      role="img"
      aria-label="Toybox Roller"
    >
      {/* Decorative wooden toy blocks flanking the emblem */}
      <g transform="translate(26, 36) rotate(-10)">
        <rect x="0" y="0" width="44" height="44" rx="9" fill="#FFD93D" stroke="#333847" strokeWidth="4" />
        <rect x="8" y="8" width="28" height="28" rx="4" fill="#FFF6DC" stroke="#333847" strokeWidth="2.5" />
        <polygon points="22,13 29,29 15,29" fill="#FF6B6B" />
      </g>
      <g transform="translate(490, 28) rotate(12)">
        <circle cx="22" cy="22" r="22" fill="#4DA8E0" stroke="#333847" strokeWidth="4" />
        <path d="M4,22 Q22,10 40,22" fill="none" stroke="#FFD93D" strokeWidth="6" strokeLinecap="round" />
        <path d="M22,4 Q30,22 22,40" fill="none" stroke="#6BCB77" strokeWidth="5" strokeLinecap="round" />
      </g>

      {/* Main stacked emblem ribbon */}
      <rect x="82" y="14" width="396" height="122" rx="28" fill="#FDF5E3" stroke="#333847" strokeWidth="5" />
      <rect x="92" y="24" width="376" height="102" rx="20" fill="none" stroke="#F0CFA0" strokeWidth="3" strokeDasharray="10 7" />

      {/* Wordmark */}
      <text
        x="280"
        y="74"
        textAnchor="middle"
        fill="#FF6B6B"
        stroke="#333847"
        strokeWidth="7"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'Lilita One', system-ui, sans-serif",
          fontSize: '58px',
          letterSpacing: '2px',
        }}
      >
        TOYBOX
      </text>
      <text
        x="280"
        y="114"
        textAnchor="middle"
        fill="#4DA8E0"
        stroke="#333847"
        strokeWidth="5.5"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'Lilita One', system-ui, sans-serif",
          fontSize: '40px',
          letterSpacing: '5px',
        }}
      >
        ROLLER
      </text>

      {/* Corner star accents */}
      <polygon
        points="116,42 120,51 130,52 123,59 125,68 116,63 107,68 109,59 102,52 112,51"
        fill="#FFD129"
        stroke="#333847"
        strokeWidth="2.5"
      />
      <polygon
        points="444,42 448,51 458,52 451,59 453,68 444,63 435,68 437,59 430,52 440,51"
        fill="#6BCB77"
        stroke="#333847"
        strokeWidth="2.5"
      />
    </svg>
  );
}
