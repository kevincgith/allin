// What a big play brings with it, drawn for this game. Each crosses or lands
// on the table in its own way: see `.effect` in app.css.
const W = { fill: "none", stroke: "#fff", strokeLinecap: "round" } as const;
const ART = {
  bomb: (
    <svg viewBox="0 0 120 120">
      <path d="M74 32q8-20 26-16" fill="none" stroke="#c9994f" strokeWidth="6" strokeLinecap="round" />
      <path d="M102 2l4 9 10-2-6 8 7 7-10-1-4 9-3-10-10-1 8-6z" fill="#ffd04a" /><circle cx="102" cy="16" r="4" fill="#fff" />
      <circle cx="54" cy="70" r="40" fill="#1c1e26" /><path d="M54 110a40 40 0 0 0 34-61q3 44-50 57 7 4 16 4z" fill="#000" opacity="0.5" />
      <path d="M62 27l20 9-6 13-20-9z" fill="#4a505c" />
      <path d="M26 64q4-16 18-20" {...W} strokeWidth="7" opacity="0.75" />
    </svg>
  ),
  rocket: (
    <svg viewBox="0 0 120 190">
      <g className="flame"><path d="M42 128q-8 30 18 60 26-30 18-60z" fill="#ff7a2e" /><path d="M49 128q-4 20 11 42 15-22 11-42z" fill="#ffe08a" /></g>
      <path d="M34 82L12 118v20l26-14zM86 82l22 36v20l-26-14z" fill="#8f1420" />
      <path d="M60 2q30 34 28 84l-8 44H40l-8-44Q30 36 60 2z" fill="#f7f3e8" /><path d="M60 2q30 34 28 84l-8 44H66q12-60-6-128z" fill="#cfc7b4" />
      <path d="M60 2q17 19 24 46H36Q43 21 60 2z" fill="#d3222f" /><path d="M60 2q17 19 24 46H69Q67 22 60 2z" fill="#a3141f" />
      <circle cx="60" cy="74" r="14" fill="#c9994f" /><circle cx="60" cy="74" r="10" fill="#2f79ad" /><path d="M54 71q3-5 8-4" {...W} strokeWidth="3" opacity="0.8" />
      <path d="M38 118h44l-2 12H40z" fill="#d3222f" />
    </svg>
  ),
  plane: (
    <svg viewBox="0 0 220 110">
      <path d="M4 62h44M-6 78h40M10 46h30" {...W} strokeWidth="5" opacity="0.55" />
      <path d="M60 50L44 12h20l26 34z" fill="#a3141f" />
      <path d="M52 50q50-16 112-10 34 4 42 18-10 14-48 16-70 4-100-8-10-6-6-16z" fill="#f7f3e8" /><path d="M54 62q60 10 152-4-10 14-48 16-70 4-100-8z" fill="#cfc7b4" />
      <path d="M164 40q22 3 32 10l-26 1z" fill="#2f79ad" />
      <path d="M112 58L82 104h22l48-44z" fill="#d3222f" /><path d="M118 42L98 14h16l34 26z" fill="#a3141f" />
      <g fill="#2f79ad"><circle cx="92" cy="52" r="4" /><circle cx="108" cy="51" r="4" /><circle cx="124" cy="50" r="4" /><circle cx="140" cy="50" r="4" /></g>
    </svg>
  ),
  tractor: (
    <svg viewBox="0 0 190 130">
      <g fill="#fff" className="puff"><circle cx="128" cy="14" r="8" opacity="0.6" /><circle cx="114" cy="6" r="6" opacity="0.4" /></g>
      <path d="M128 26h8v30h-8z" fill="#4a505c" />
      <path d="M46 24h54l8 40H46z" fill="#9fd0e6" /><path d="M40 16h66v9H40zM46 24h6v42h-6zM94 24h6l8 42h-7z" fill="#a3141f" />
      <path d="M36 62h124q12 2 12 16v18H36z" fill="#d3222f" /><path d="M36 82h136v14H36z" fill="#a3141f" />
      <path d="M158 68h12v8h-12z" fill="#ffd04a" />
      <g className="wheel big"><circle cx="54" cy="92" r="35" fill="#1c1e26" /><circle cx="54" cy="92" r="18" fill="#ffd04a" /><path d="M54 76v32M38 92h32" stroke="#9a7a22" strokeWidth="5" /></g>
      <g className="wheel"><circle cx="146" cy="106" r="21" fill="#1c1e26" /><circle cx="146" cy="106" r="10" fill="#ffd04a" /><path d="M146 97v18M137 106h18" stroke="#9a7a22" strokeWidth="4" /></g>
    </svg>
  ),
};
export type EffectName = keyof typeof ART;
export const Effect = ({ name }: { name: EffectName }) => <div className={`effect of-${name}`} aria-hidden="true">{ART[name]}</div>;
