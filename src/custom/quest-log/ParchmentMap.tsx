/**
 * The drawn map behind the timed quests: the coast from Jupiter Inlet to West
 * Palm Beach, as a fantasy game would draw it. The shoreline follows the real
 * one (x is longitude 80.27 to 80.00 west, y is latitude), stretched a little
 * to the side; the landmarks on it are not to scale.
 */
type Spot = [x: number, y: number, scale: number];

const PALMS: Spot[] = [
  [560, 325, 1], [520, 345, 0.8], [600, 380, 0.8], [585, 560, 1], [550, 590, 0.8], [420, 480, 0.9],
  [872, 505, 0.6], [874, 660, 0.6], [868, 810, 0.6], [785, 505, 0.8], [440, 800, 1], [780, 890, 0.9], [745, 915, 0.7],
];
const PINES: Spot[] = [
  [330, 90, 1], [365, 110, 1.2], [400, 85, 1], [300, 125, 0.9], [440, 120, 0.9], [225, 210, 1], [260, 230, 1.1], [195, 235, 0.9],
  [330, 700, 1], [365, 720, 1.1], [295, 725, 0.9], [150, 800, 1], [185, 820, 1.1], [240, 900, 0.9],
];
const REEDS: Spot[] = [
  [90, 420, 1], [140, 455, 1.2], [205, 410, 1], [265, 450, 1.1], [110, 530, 1.1], [180, 560, 1], [250, 535, 1.2], [310, 575, 0.9], [60, 610, 1], [225, 625, 1],
];
const WAVES: Spot[] = [
  [850, 90, 1], [930, 150, 1.1], [830, 230, 0.9], [955, 300, 1], [905, 480, 0.9], [925, 640, 0.8], [915, 880, 1],
];
const TOWNS: Array<{ lines: string[]; y: number }> = [
  { lines: ['Jupiter'], y: 272 }, { lines: ['Palm Beach', 'Gardens'], y: 425 }, { lines: ['West Palm', 'Beach'], y: 690 },
];

/** The same drawing at each spot. */
function Each({ at, d, fill = 'none' }: { at: Spot[]; d: string; fill?: string }) {
  return <>{at.map(([x, y, s]) => <path key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} d={d} fill={fill} />)}</>;
}

const COAST = 'M690 0C700 60 708 120 716 176L748 196C770 250 786 300 800 345S828 410 830 450C822 500 832 545 828 580S808 660 815 706 828 790 822 850 812 950 816 1000';
const RIVER = 'M738 184C715 176 680 186 645 178 610 168 612 120 622 70L628 0M645 178C590 176 560 130 520 118S470 60 462 0M640 182C600 200 570 215 540 250';

function Lighthouse() {
  return (
    <g transform="translate(668 135) scale(0.8)">
      <path d="M-13 34-8-28H8l5 62Z" fill="#a8372a" />
      <path d="M-11-28h22v-5h-22zM-7-33v-13H7v13M-9-46 0-57l9 11Z" fill="#33200f" fillOpacity="0.75" />
      <path d="M-34-52-14-42M-34-30-14-38M34-52 14-42M34-30 14-38" stroke="#b8860b" strokeWidth="3" />
      <path d="M-22 34h44" />
    </g>
  );
}

/** The gardens: a gate in a round hedge, with flowers. */
function Gardens() {
  return (
    <g transform="translate(700 350)">
      <path d="M-50 26C-58-8-28-36 0-36S58-8 50 26Z" fill="#7f9a52" fillOpacity="0.55" />
      <path d="M-15 26V0a15 15 0 0 1 30 0v26M-15 6h30M-5 26V-14M5 26V-14" fill="#e9d6a6" />
      {[[-34, 10], [-28, -12], [30, -14], [36, 8], [0, -26]].map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r="5" fill="#b0413a" strokeWidth="1.5" />
      ))}
    </g>
  );
}

/** The city, as a keep on the lagoon with a bridge to the island. */
function Keep() {
  return (
    <g>
      <g transform="translate(690 610)" fill="#c9a56b">
        <path d="M-54 36V-14h9v7h8v-7h9v7h8v-7h9v50ZM54 36V-14h-9v7h-8v-7h-9v7h-8v-7h-9v50Z" />
        <path d="M-17 36v-88h34v88ZM-22-52h44L0-82Z" />
        <path d="M-8 36V20a8 8 0 0 1 16 0v16ZM-4-34h8v14h-8z" fill="#33200f" fillOpacity="0.7" />
        <path d="M0-82v-20l22 7-22 7" fill="#a8372a" />
      </g>
      <path d="M812 740h58M820 740v10M835 740v10M850 740v10" strokeWidth="4" />
    </g>
  );
}

function Creatures() {
  return (
    <g>
      {/* An alligator in the slough */}
      <g transform="translate(175 495)" fill="#6f8248" fillOpacity="0.8">
        <path d="M-70 8C-45-4-30-12 0-12L14-18 24-12 66-6 68 2 26 6 14 12H-10C-35 12-50 10-70 8Z" />
        <path d="M-30-9l5-7 5 6 5-7 5 6M28 0h36M-12 12l-6 9M12 12l6 9" />
        <circle cx="16" cy="-12" r="2.5" fill="#33200f" />
      </g>
      {/* A sea turtle off the beach */}
      <g transform="translate(900 392) rotate(-25)" fill="#6f8248" fillOpacity="0.75">
        <path d="M-14-14C-24-30-34-28-36-24M-14 14C-24 30-34 28-36 24M16-12C26-22 34-22 36-18M16 12C26 22 34 22 36 18" strokeWidth="5" />
        <ellipse rx="26" ry="19" /><circle cx="34" r="8" />
        <path d="M-12-14 0 0-12 14M12-14 0 0l12 14M0 0h24M0 0h-24" fill="none" />
      </g>
      {/* A ship at sea */}
      <g transform="translate(900 215)">
        <path d="M-32 14H32L22 30H-22Z" fill="#8a5a2c" />
        <path d="M0 14V-40M-3-34C-26-22-28-4-26 6H-3ZM4-30C24-18 26-4 24 6H4Z" fill="#f3e4bd" />
      </g>
    </g>
  );
}

function Names() {
  return (
    <g fill="#4a1f0c" stroke="#ead7a8" strokeWidth="6" paintOrder="stroke" className="font-bold">
      {TOWNS.map(({ lines, y }) => (
        <text key={y} y={y} fontSize="30" textAnchor="end">
          {lines.map((line, i) => <tspan key={line} x={y < 300 ? 750 : 802} dy={i * 31}>{line}</tspan>)}
        </text>
      ))}
      <text x="190" y="370" fontSize="24" textAnchor="middle" fontStyle="italic">Loxahatchee Slough</text>
      <text transform="translate(968 640) rotate(-90)" fontSize="28" textAnchor="middle" fontStyle="italic" fill="#24505a" stroke="none" letterSpacing="4">Atlantic Ocean</text>
    </g>
  );
}

export function ParchmentMap() {
  return (
    // Kept to the right, so a narrow screen loses the swamp and not the towns.
    <svg
      viewBox="0 0 1000 940"
      preserveAspectRatio="xMaxYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
      fill="none"
      stroke="#6b4a22"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-map="local"
    >
      <path d={`${COAST}H1000V0Z`} fill="#8fb3a6" fillOpacity="0.75" stroke="none" />
      <path d={COAST} strokeWidth="4" />
      <path d={RIVER} strokeWidth="21" /><path d={RIVER} stroke="#9fbaa4" strokeWidth="16" /><path d="M735 184L762 190" stroke="#9fbaa4" strokeWidth="16" />
      {/* The barrier islands, with the two inlets between them */}
      <path d="M712 0C724 60 734 120 742 172L728 168C720 120 710 60 700 0ZM842 452C850 440 846 425 838 408 858 450 880 520 888 572L870 574C864 530 852 490 842 452ZM870 594 890 592C892 660 886 720 882 780S878 920 876 1000H852C850 920 856 850 860 780S866 660 870 594Z" fill="#e4cc93" strokeWidth="3" />
      <path d="M770 200C800 270 830 340 862 410S906 540 908 640 900 860 898 1000" strokeWidth="1.5" opacity="0.6" />
      {/* Peanut Island, and the city's lakes */}
      <circle cx="848" cy="584" r="7" fill="#e4cc93" />
      <path d="M775 590c18-8 24 20 14 40s-20 4-20-14 0-22 6-26ZM742 760c14 0 14 24 4 30s-18-28-4-30Z" fill="#9fbaa4" />
      {/* The road south */}
      <path d="M500 0C490 120 505 230 515 330S520 470 515 560 540 760 555 1000" strokeDasharray="10 12" strokeWidth="4" opacity="0.8" />
      <path d="M40 440c60-40 210-60 290-10s50 150-20 195-220 40-270-20-50-130 0-165Z" fill="#9fae7a" fillOpacity="0.45" strokeDasharray="4 8" />
      <Each at={REEDS} d="M-8 10V-8M0 10V-16M8 10V-6M-14 10h28" />
      <Each at={PINES} d="M0 16V6M-11 6 0-20 11 6Z" fill="#8c9c5c" />
      <Each at={WAVES} d="M-24 0q6-9 12 0t12 0 12 0 12 0" />
      <Each at={PALMS} d="M-2 24C0 8 2-4 0-14M0-14C-8-26-20-24-24-14-16-18-8-18 0-14ZM0-14C8-26 20-24 24-14 16-18 8-18 0-14ZM0-14C-12-14-18-4-17 4-12-4-6-10 0-14ZM0-14C12-14 18-4 17 4 12-4 6-10 0-14Z" fill="#7f9a52" />
      <Lighthouse />
      <Gardens />
      <Keep />
      <Creatures />
      <Names />
      <g transform="translate(90 170)">
        <circle r="38" /><circle r="29" opacity="0.6" />
        <path d="M0-50 9 0 0 50-9 0ZM-50 0 0-9 50 0 0 9Z" fill="#c9a56b" />
        <path d="M-7-58V-74L7-58V-74" />
      </g>
    </svg>
  );
}
