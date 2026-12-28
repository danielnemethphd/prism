/** The drawn map behind the timed quests: hills, woods, a road and a coast, all faint. */
const HILLS: Array<[number, number, number]> = [
  [90, 120, 1.2], [150, 100, 1.5], [215, 128, 1.1], [270, 96, 1.4], [330, 122, 1],
  [610, 300, 1.2], [670, 276, 1.5], [735, 306, 1.2], [560, 330, 0.9], [800, 280, 1],
  [120, 420, 1], [175, 398, 1.3], [235, 428, 1.1],
];
const TREES: Array<[number, number]> = [
  [420, 200], [445, 215], [468, 196], [492, 218], [410, 232], [300, 470], [325, 486], [350, 466], [376, 488],
  [700, 440], [726, 452], [752, 436], [778, 456], [690, 470],
];

export function ParchmentMap() {
  return (
    <svg
      viewBox="0 0 1000 600"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full text-[#6b4a22] opacity-30"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M860 0c-24 60 32 90 4 150s-44 70-14 130 46 80 12 140-30 90 10 180" strokeWidth="3" />
      <path d="M880 0c-24 60 32 90 4 150s-44 70-14 130 46 80 12 140-30 90 10 180M900 0c-24 60 32 90 4 150s-44 70-14 130 46 80 12 140-30 90 10 180" opacity="0.5" />
      <path d="M40 560c120-60 150-160 280-170s150-90 240-130 160-40 210-120 60-90 70-140" strokeDasharray="10 12" strokeWidth="4" />
      {HILLS.map(([x, y, s]) => (
        <path key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} d="M-26 16 0-20l26 36M0-20l6 14-5 8 7 12M8-6l10 16" />
      ))}
      {TREES.map(([x, y]) => (
        <path key={`${x}-${y}`} transform={`translate(${x} ${y})`} d="M0 14V6M-9 6 0-14 9 6Z" />
      ))}
      <path d="M520 420h44v30h-44zM514 420l28-20 28 20M536 450v-14h12v14M580 432h30v18h-30zM576 432l19-14 19 14" />
      <g transform="translate(940 520)">
        <circle r="34" /><circle r="26" opacity="0.6" />
        <path d="M0-44 8 0 0 44-8 0ZM-44 0 0-8 44 0 0 8Z" />
      </g>
    </svg>
  );
}
