import { useMemo } from 'react';

interface GreetingPixelArtProps {
  hour?: number;
  className?: string;
}

const PALETTE: Record<string, string> = {
  // Outline / dark ink
  K: '#261C1A',
  // Cream cat fur & mug
  W: '#FFF5E8',
  C: '#F2DFCA',
  S: '#DFC0A0', // warm tabby patches / shading
  // Blush pink (ears, cheeks, mug heart)
  P: '#F29CA8',
  // Crimson scarf (TimeLarp brand red)
  R: '#E52D40',
  D: '#A81728',
  // Coffee inside mug
  B: '#5B3424',
  // Hourglass wood & glass & golden sand
  N: '#A86B3B',
  G: '#8ADDD6',
  Y: '#F5B841',
  L: '#FFE48C',
};

// 36 x 19 pixel diorama: steaming mug + cute scarfed cat + mini TimeLarp hourglass
const SCENE_ROWS = [
  '....................................',
  '....................................',
  '....................................',
  '....................................',
  '....................................',
  '.............KK....KK...............',
  '............KPPK..KPPK..............',
  '............KWWKKKKWWK.....NNNNNNN..',
  '...........KWSSWWWWSSWK.....KLYYK...',
  '...........KWWWWWWWWWWK.....KYYYK...',
  '..KKKKKK...KWKWWPPWWKWK......KYK....',
  '.KKBBBBKKK.KWPWWWWWWPWK.......K.....',
  '.KWWWWWKWK..KRRRRRRRRK.......KYK....',
  '.KWWPPWKWK..KDRDDDDDDK......KGGGK...',
  '.KWWPPWKK...KWWDRWWWWK......KLYYK...',
  '.KWWWWWKK..KWWSWWDWWWWK....KYYYYYK..',
  '.KCCCCCWK..KWWWWWWWWWKK....NNNNNNN..',
  '..KKKKKK...KKKKKKKKKKKK.............',
  '....................................',
];

function renderSprite(rows: string[]) {
  const rects: JSX.Element[] = [];
  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || !PALETTE[ch]) {
        x += 1;
        continue;
      }
      // Merge horizontal runs of identical color for ultra-light SVG DOM
      let runEnd = x + 1;
      while (runEnd < row.length && row[runEnd] === ch) {
        runEnd += 1;
      }
      rects.push(
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={runEnd - x}
          height={1}
          fill={PALETTE[ch]}
        />,
      );
      x = runEnd;
    }
  }
  return rects;
}

export function GreetingPixelArt({ hour = new Date().getHours(), className }: GreetingPixelArtProps) {
  const isNight = hour >= 17 || hour < 5;
  const spriteRects = useMemo(() => renderSprite(SCENE_ROWS), []);

  return (
    <svg
      viewBox="0 0 36 19"
      shapeRendering="crispEdges"
      aria-hidden
      className={className}
      style={{ width: 144, height: 76 }}
    >
      {/* Subtle grounded pixel desk shadow */}
      <rect x={1} y={18} width={33} height={1} fill="currentColor" opacity={0.14} />

      {/* Time-of-day sky pixels */}
      {isNight ? (
        <>
          {/* Cute golden pixel crescent moon */}
          <rect x={28} y={1} width={2} height={1} fill="#FFE48C" />
          <rect x={27} y={2} width={2} height={1} fill="#F5B841" />
          <rect x={27} y={3} width={2} height={1} fill="#F5B841" />
          <rect x={28} y={4} width={2} height={1} fill="#FFE48C" />
          <rect x={29} y={2} width={1} height={2} fill="#F5B841" opacity={0.4} />
          {/* Twinkling pixel stars */}
          <rect x={33} y={2} width={1} height={1} fill="#FFF5E8" className="pixel-twinkle" />
          <rect x={23} y={2} width={1} height={1} fill="#FFE48C" className="pixel-twinkle-delay" />
          <rect x={10} y={2} width={1} height={1} fill="#FFF5E8" className="pixel-twinkle-delay" />
        </>
      ) : (
        <>
          {/* Cozy warm pixel sun */}
          <rect x={28} y={2} width={3} height={3} fill="#F5B841" />
          <rect x={29} y={1} width={1} height={1} fill="#FFE48C" />
          <rect x={29} y={5} width={1} height={1} fill="#FFE48C" />
          <rect x={27} y={3} width={1} height={1} fill="#FFE48C" />
          <rect x={31} y={3} width={1} height={1} fill="#FFE48C" />
          <rect x={23} y={2} width={1} height={1} fill="#FFE48C" className="pixel-twinkle" />
        </>
      )}

      {/* Drifting pixel steam wisps above coffee mug */}
      <g className="pixel-steam">
        <rect x={3} y={7} width={1} height={1} fill="currentColor" opacity={0.45} />
        <rect x={4} y={6} width={1} height={1} fill="currentColor" opacity={0.3} />
        <rect x={6} y={8} width={1} height={1} fill="currentColor" opacity={0.5} />
        <rect x={7} y={7} width={1} height={1} fill="currentColor" opacity={0.32} />
      </g>

      {/* Main mug + cute scarfed cat + mini hourglass sprite */}
      {spriteRects}

      {/* Cute little falling sand pixel in hourglass */}
      <rect x={29} y={11} width={1} height={1} fill="#FFE48C" className="pixel-sand" />
    </svg>
  );
}
