import type {
  AvatarAccessory,
  AvatarConfig,
  AvatarFace,
  AvatarGlasses,
  AvatarHairStyle,
  AvatarHat,
  AvatarOutfitStyle,
} from '../types';

export const AVATAR_SKIN_TONES = [
  { value: '#F6D2B8', label: 'Porcelain' },
  { value: '#EAB896', label: 'Peach' },
  { value: '#D99B74', label: 'Honey' },
  { value: '#B87550', label: 'Caramel' },
  { value: '#8C5638', label: 'Chestnut' },
  { value: '#5F3A26', label: 'Espresso' },
];

export const AVATAR_HAIR_COLORS = [
  { value: '#181412', label: 'Ink' },
  { value: '#3B2418', label: 'Espresso' },
  { value: '#6B3E26', label: 'Chestnut' },
  { value: '#A8622C', label: 'Copper' },
  { value: '#D4A24C', label: 'Honey blonde' },
  { value: '#E8D5B5', label: 'Platinum' },
  { value: '#D9381E', label: 'Vermilion' },
  { value: '#0F766E', label: 'Teal' },
  { value: '#6B527E', label: 'Plum' },
];

export const AVATAR_OUTFIT_COLORS = [
  { value: '#181412', label: 'Ink' },
  { value: '#D9381E', label: 'Vermilion' },
  { value: '#0F766E', label: 'Teal' },
  { value: '#E0A12A', label: 'Amber' },
  { value: '#5B403B', label: 'Cocoa' },
  { value: '#4A7C8C', label: 'Slate blue' },
  { value: '#8B5A73', label: 'Plum' },
  { value: '#F6ECE8', label: 'Cream' },
];

export const AVATAR_BACKGROUNDS = [
  { value: '#FADFD7', label: 'Peach' },
  { value: '#D2F2EE', label: 'Teal mist' },
  { value: '#FAEDD2', label: 'Butter' },
  { value: '#F1E2EA', label: 'Lilac' },
  { value: '#F6ECE8', label: 'Oat' },
  { value: '#181412', label: 'Obsidian' },
  { value: '#D9381E', label: 'Vermilion' },
  { value: '#0F766E', label: 'Deep teal' },
];

export const AVATAR_FACES: Array<{ value: AvatarFace; label: string }> = [
  { value: 'round', label: 'Round' },
  { value: 'oval', label: 'Oval' },
  { value: 'soft', label: 'Soft square' },
];

export const AVATAR_HAIR_STYLES: Array<{ value: AvatarHairStyle; label: string }> = [
  { value: 'short', label: 'Short crop' },
  { value: 'bob', label: 'Bob' },
  { value: 'long', label: 'Long' },
  { value: 'wavy', label: 'Wavy' },
  { value: 'curly', label: 'Curly' },
  { value: 'bun', label: 'Top bun' },
  { value: 'puffs', label: 'Space puffs' },
  { value: 'buzz', label: 'Buzz cut' },
];

export const AVATAR_OUTFIT_STYLES: Array<{ value: AvatarOutfitStyle; label: string }> = [
  { value: 'hoodie', label: 'Hoodie' },
  { value: 'crewneck', label: 'Crewneck' },
  { value: 'shirt', label: 'Collared shirt' },
  { value: 'turtleneck', label: 'Turtleneck' },
  { value: 'jacket', label: 'Jacket' },
  { value: 'overalls', label: 'Overalls' },
  { value: 'blazer', label: 'Blazer' },
];

export const AVATAR_HATS: Array<{ value: AvatarHat; label: string }> = [
  { value: 'none', label: 'No hat' },
  { value: 'beanie', label: 'Beanie' },
  { value: 'cap', label: 'Cap' },
  { value: 'grad', label: 'Grad cap' },
];

export const AVATAR_GLASSES: Array<{ value: AvatarGlasses; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'round', label: 'Round' },
  { value: 'square', label: 'Square' },
  { value: 'shades', label: 'Shades' },
];

export const AVATAR_ACCESSORIES: Array<{ value: AvatarAccessory; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'book', label: 'Book' },
  { value: 'laptop', label: 'Laptop' },
  { value: 'coffee', label: 'Coffee' },
  { value: 'pencil', label: 'Pencil' },
  { value: 'headphones', label: 'Headphones' },
];

function fnv1a(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pick<T>(list: T[], hash: number, salt: number): T {
  const mixed = Math.imul(hash ^ (salt * 0x9e3779b1), 2654435761) >>> 0;
  return list[mixed % list.length];
}

/** Deterministic starter avatar assembled from the named elements. */
export function makeAvatarConfig(seed: string, index = 0): AvatarConfig {
  const hash = fnv1a(`${seed}:${index}`);
  const hat = pick<AvatarHat>(['none', 'none', 'none', 'beanie', 'cap', 'grad'], hash, 1);
  const glasses = pick<AvatarGlasses>(['none', 'none', 'none', 'round', 'square', 'shades'], hash, 2);
  const accessory = pick<AvatarAccessory>(
    ['none', 'none', 'none', 'book', 'laptop', 'coffee', 'pencil', 'headphones'],
    hash,
    3,
  );
  return {
    face: pick(AVATAR_FACES, hash, 4).value,
    skinTone: pick(AVATAR_SKIN_TONES, hash, 5).value,
    hairStyle: pick(AVATAR_HAIR_STYLES, hash, 6).value,
    hairColor: pick(AVATAR_HAIR_COLORS.slice(0, 6), hash, 7).value,
    outfitStyle: pick(AVATAR_OUTFIT_STYLES, hash, 8).value,
    outfitColor: pick(AVATAR_OUTFIT_COLORS, hash, 9).value,
    hat,
    glasses,
    accessory,
    background: pick(AVATAR_BACKGROUNDS.slice(0, 5), hash, 10).value,
  };
}

/** A random-but-tasteful shuffle for the "Surprise me" button. */
export function randomAvatarConfig(previous?: AvatarConfig): AvatarConfig {
  const seed = `${Date.now()}-${Math.random()}-${previous?.skinTone ?? ''}-${previous?.hairColor ?? ''}`;
  const config = makeAvatarConfig(seed, Math.floor(Math.random() * 1000));
  // Keep headwear / eyewear / accessories often clean so most results look intentional.
  return {
    ...config,
    hat: Math.random() < 0.35 ? config.hat : 'none',
    glasses: Math.random() < 0.35 ? config.glasses : 'none',
    accessory: Math.random() < 0.6 ? config.accessory : 'none',
  };
}

function darken(hex: string, amount = 0.16): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return '#181412';
  const num = parseInt(hex.slice(1), 16);
  const r = Math.round(((num >> 16) & 255) * (1 - amount));
  const g = Math.round(((num >> 8) & 255) * (1 - amount));
  const b = Math.round((num & 255) * (1 - amount));
  return `#${[r, g, b].map((v) => Math.max(0, v).toString(16).padStart(2, '0')).join('')}`;
}

function lighten(hex: string, amount = 0.35): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return '#FFFBF5';
  const num = parseInt(hex.slice(1), 16);
  const r = Math.round(((num >> 16) & 255) + (255 - ((num >> 16) & 255)) * amount);
  const g = Math.round(((num >> 8) & 255) + (255 - ((num >> 8) & 255)) * amount);
  const b = Math.round((num & 255) + (255 - (num & 255)) * amount);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function isDark(hex: string): boolean {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return false;
  const num = parseInt(hex.slice(1), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.48;
}

function hairBack(style: AvatarHairStyle, color: string): string {
  const shade = darken(color, 0.14);
  switch (style) {
    case 'long':
      return `<path d="M44 70 C40 46 56 32 80 32 C104 32 120 46 116 70 L122 126 C112 132 102 128 98 120 L96 86 L64 86 L62 120 C58 128 48 132 38 126 Z" fill="${color}"/>`;
    case 'wavy':
      return `<path d="M43 72 C38 46 56 32 80 32 C104 32 122 46 117 72 C124 88 118 106 124 122 C112 128 104 118 102 108 C98 118 88 118 86 106 L96 82 L64 82 L74 106 C72 118 62 118 58 108 C56 118 48 128 36 122 C42 106 36 88 43 72 Z" fill="${color}"/>`;
    case 'bob':
      return `<path d="M44 72 C40 46 56 32 80 32 C104 32 120 46 116 72 L118 102 C108 108 100 104 98 96 L98 82 L62 82 L62 96 C60 104 52 108 42 102 Z" fill="${color}"/>`;
    case 'puffs':
      return `<circle cx="46" cy="44" r="19" fill="${color}"/><circle cx="114" cy="44" r="19" fill="${color}"/><circle cx="46" cy="44" r="12" fill="${shade}" opacity="0.35"/><circle cx="114" cy="44" r="12" fill="${shade}" opacity="0.35"/>`;
    case 'bun':
      return `<circle cx="80" cy="30" r="16" fill="${color}"/><circle cx="80" cy="30" r="9" fill="${shade}" opacity="0.3"/>`;
    case 'curly':
      return `<circle cx="54" cy="52" r="16" fill="${color}"/><circle cx="80" cy="39" r="20" fill="${color}"/><circle cx="106" cy="52" r="16" fill="${color}"/><circle cx="45" cy="70" r="11" fill="${color}"/><circle cx="115" cy="70" r="11" fill="${color}"/>`;
    default:
      return '';
  }
}

function hairFront(style: AvatarHairStyle, color: string): string {
  const shine = lighten(color, 0.28);
  const opacity = style === 'buzz' ? 0.92 : 1;
  switch (style) {
    case 'buzz':
      return `<path d="M54 63 C55 45 67 38 80 38 C93 38 105 45 106 63 C99 54 91 50 80 50 C69 50 61 54 54 63 Z" fill="${color}" opacity="${opacity}"/>`;
    case 'short':
      return `<path d="M52 66 C50 44 66 35 82 36 C98 36 110 46 108 66 C102 54 94 50 84 52 C76 46 66 50 60 58 Z" fill="${color}"/>`;
    case 'bob':
      return `<path d="M52 68 C50 44 64 34 80 34 C96 34 110 44 108 68 C104 58 98 55 92 56 C88 62 82 64 76 62 C68 64 60 60 56 62 Z" fill="${color}"/>`;
    case 'long':
      return `<path d="M51 68 C50 44 64 34 80 34 C98 34 111 46 108 68 C104 58 98 54 92 52 C84 58 72 60 60 56 C56 58 53 62 51 68 Z" fill="${color}"/>`;
    case 'wavy':
      return `<path d="M51 68 C50 43 65 34 82 34 C100 34 111 48 108 68 C104 58 99 55 94 54 C90 60 82 62 75 60 C67 57 59 59 51 68 Z" fill="${color}"/>`;
    case 'curly':
      return `<circle cx="66" cy="53" r="10" fill="${color}"/><circle cx="80" cy="48" r="11" fill="${color}"/><circle cx="94" cy="53" r="10" fill="${color}"/><path d="M60 54 C64 62 72 62 78 58 C82 64 90 64 94 58" fill="none" stroke="${shine}" stroke-width="2" stroke-linecap="round" opacity="0.45"/>`;
    case 'bun':
      return `<path d="M52 68 C50 44 64 35 80 35 C96 35 110 44 108 68 C102 56 92 52 80 52 C68 52 58 56 52 68 Z" fill="${color}"/>`;
    case 'puffs':
      return `<path d="M54 67 C53 48 65 40 80 40 C95 40 107 48 106 67 C99 57 90 55 80 55 C70 55 61 57 54 67 Z" fill="${color}"/>`;
    default:
      return '';
  }
}

function outfitDetails(style: AvatarOutfitStyle, color: string, dark: boolean): string {
  const shade = darken(color, 0.18);
  const light = lighten(color, 0.5);
  const line = dark ? '#FFFFFF' : '#181412';
  switch (style) {
    case 'hoodie':
      return `<path d="M52 122 C58 112 102 112 108 122 L104 134 C94 126 66 126 56 134 Z" fill="${shade}"/>
        <path d="M74 134 C74 146 70 152 68 160 M86 134 C86 146 90 152 92 160" stroke="${light}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
        <path d="M56 148 C68 142 92 142 104 148" stroke="${shade}" stroke-width="2" fill="none"/>`;
    case 'crewneck':
      return `<path d="M66 120 C72 128 88 128 94 120" fill="none" stroke="${shade}" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M56 145 C68 141 92 141 104 145" stroke="${shade}" stroke-width="1.6" opacity="0.5" fill="none"/>`;
    case 'shirt':
      return `<path d="M66 118 L80 132 L94 118 L88 137 L72 137 Z" fill="${light}"/>
        <path d="M80 132 V160" stroke="${shade}" stroke-width="1.6"/>
        <circle cx="80" cy="142" r="1.6" fill="${shade}"/><circle cx="80" cy="152" r="1.6" fill="${shade}"/>`;
    case 'turtleneck':
      return `<rect x="67" y="103" width="26" height="24" rx="9" fill="${shade}"/>
        <path d="M68 112 H92 M68 119 H92" stroke="${light}" stroke-width="1.2" opacity="0.35"/>`;
    case 'jacket':
      return `<path d="M80 122 V160" stroke="${shade}" stroke-width="2.2"/>
        <path d="M64 118 L80 130 L72 140 Z M96 118 L80 130 L88 140 Z" fill="${shade}"/>
        <path d="M62 142 H70 M90 142 H98" stroke="${light}" stroke-width="2" stroke-linecap="round" opacity="0.6"/>`;
    case 'overalls':
      return `<path d="M62 124 V160 M98 124 V160" stroke="${shade}" stroke-width="5" opacity="0.85"/>
        <rect x="58" y="134" width="44" height="26" rx="6" fill="${shade}"/>
        <circle cx="67" cy="142" r="2" fill="${light}"/><circle cx="93" cy="142" r="2" fill="${light}"/>
        <path d="M58 144 H102" stroke="${light}" stroke-width="1" opacity="0.3"/>`;
    case 'blazer':
      return `<path d="M64 118 L80 142 L72 158 Z M96 118 L80 142 L88 158 Z" fill="${shade}"/>
        <path d="M80 136 L75 147 L80 154 L85 147 Z" fill="${line}" opacity="0.18"/>
        <circle cx="80" cy="149" r="1.5" fill="${light}"/>`;
    default:
      return '';
  }
}

function glassesSvg(style: AvatarGlasses): string {
  const frame = '#181412';
  if (style === 'round') {
    return `<g fill="none" stroke="${frame}" stroke-width="2.6">
      <circle cx="69" cy="74" r="9.5"/><circle cx="91" cy="74" r="9.5"/>
      <path d="M78.5 74 C79.5 72 80.5 72 81.5 74 M59.5 73 L53 71 M100.5 73 L107 71"/>
    </g>`;
  }
  if (style === 'square') {
    return `<g fill="none" stroke="${frame}" stroke-width="2.6" stroke-linejoin="round">
      <rect x="59" y="66" width="18" height="15" rx="4"/><rect x="83" y="66" width="18" height="15" rx="4"/>
      <path d="M77 73 H83 M59 72 L53 70 M101 72 L107 70"/>
    </g>`;
  }
  if (style === 'shades') {
    return `<g fill="${frame}">
      <path d="M58 67 H77 V78 C77 82 74 84 69 84 C62 84 59 80 58 74 Z"/>
      <path d="M83 67 H102 L102 74 C101 80 98 84 91 84 C86 84 83 82 83 78 Z"/>
      <path d="M77 70 H83" stroke="${frame}" stroke-width="3"/>
      <path d="M58 69 L52 67 M102 69 L108 67" stroke="${frame}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M62 70 H72" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M87 70 H97" stroke="#FFFFFF" stroke-opacity="0.35" stroke-width="1.6" stroke-linecap="round"/>
    </g>`;
  }
  return '';
}

function hatSvg(hat: AvatarHat): string {
  if (hat === 'none') return '';
  if (hat === 'beanie') {
    return `<path d="M49 56 C49 34 64 24 80 24 C96 24 111 34 111 56 Z" fill="#D9381E"/>
      <rect x="47" y="50" width="66" height="13" rx="6.5" fill="#B51D04"/>
      <path d="M56 50 V61 M64 50 V61 M72 50 V61 M80 50 V61 M88 50 V61 M96 50 V61 M104 50 V61" stroke="#FADFD7" stroke-opacity="0.3" stroke-width="2"/>
      <circle cx="80" cy="22" r="7" fill="#FADFD7"/>`;
  }
  if (hat === 'cap') {
    return `<path d="M50 58 C50 36 64 27 82 27 C99 27 110 40 110 58 Z" fill="#0F766E"/>
      <path d="M50 56 C68 50 92 50 114 57 L124 61 C112 66 88 63 66 62 Z" fill="#0B5C56"/>
      <circle cx="82" cy="26" r="3" fill="#FADFD7"/>
      <path d="M80 34 V54" stroke="#D2F2EE" stroke-opacity="0.3" stroke-width="1.6"/>`;
  }
  if (hat === 'grad') {
    return `<path d="M46 47 L80 34 L114 47 L80 60 Z" fill="#181412"/>
      <path d="M62 56 V66 C68 72 92 72 98 66 V56 L80 63 Z" fill="#2C221E"/>
      <path d="M112 46 L118 66" stroke="#E0A12A" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="118" cy="67" r="3" fill="#E0A12A"/>`;
  }
  return '';
}

function accessorySvg(accessory: AvatarAccessory): string {
  switch (accessory) {
    case 'book':
      return `<g transform="translate(44 128) rotate(-7)">
        <rect x="0" y="0" width="40" height="28" rx="4" fill="#D9381E"/>
        <rect x="4" y="0" width="36" height="28" rx="4" fill="#FFFBF5"/>
        <path d="M22 2 V26" stroke="#181412" stroke-opacity="0.22" stroke-width="1.6"/>
        <path d="M9 7 H18 M9 12 H18 M9 17 H16 M26 7 H35 M26 12 H35 M26 17 H32" stroke="#181412" stroke-opacity="0.4" stroke-width="1.4" stroke-linecap="round"/>
      </g>`;
    case 'laptop':
      return `<g>
        <rect x="47" y="130" width="66" height="32" rx="5" fill="#3A322E" stroke="#FFFBF5" stroke-opacity="0.25" stroke-width="1.5"/>
        <rect x="52" y="134" width="56" height="24" rx="2.5" fill="#0F766E"/>
        <path d="M58 141 H72 M58 146 H80 M58 151 H68" stroke="#D2F2EE" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
        <circle cx="98" cy="148" r="3" fill="#D9381E"/>
      </g>`;
    case 'coffee':
      return `<g>
        <path d="M103 128 H137 L132 158 H108 Z" fill="#FFFBF5"/>
        <rect x="100" y="124" width="40" height="8" rx="4" fill="#D9381E"/>
        <path d="M137 136 C148 136 148 150 135 150" fill="none" stroke="#FFFBF5" stroke-width="4" stroke-linecap="round"/>
        <path d="M114 132 V152 M120 132 V154 M126 132 V152" stroke="#E0A12A" stroke-opacity="0.55" stroke-width="2"/>
        <path d="M116 118 C114 114 119 112 117 108 M127 118 C125 114 130 112 128 108" stroke="#FFFBF5" stroke-opacity="0.7" stroke-width="2" stroke-linecap="round" fill="none"/>
      </g>`;
    case 'pencil':
      return `<g transform="translate(110 122) rotate(24)">
        <rect x="0" y="0" width="9" height="38" rx="2" fill="#E0A12A"/>
        <path d="M0 0 L4.5 -9 L9 0 Z" fill="#F6D2B8"/><path d="M2.4 -5 L4.5 -9 L6.6 -5 Z" fill="#181412"/>
        <rect x="0" y="0" width="9" height="5" fill="#D9381E"/>
      </g>`;
    case 'headphones':
      return `<g>
        <path d="M48 74 C48 38 64 24 80 24 C96 24 112 38 112 74" fill="none" stroke="#181412" stroke-width="7" stroke-linecap="round"/>
        <path d="M48 74 C48 38 64 24 80 24" fill="none" stroke="#5B403B" stroke-width="2" stroke-linecap="round" opacity="0.6"/>
        <rect x="39" y="64" width="16" height="28" rx="8" fill="#D9381E"/>
        <rect x="105" y="64" width="16" height="28" rx="8" fill="#D9381E"/>
        <rect x="43" y="70" width="5" height="16" rx="2.5" fill="#FADFD7" opacity="0.6"/>
        <rect x="112" y="70" width="5" height="16" rx="2.5" fill="#FADFD7" opacity="0.6"/>
      </g>`;
    default:
      return '';
  }
}

/** Build the complete layered SVG markup for an avatar config. */
export function avatarSvgString(config: AvatarConfig): string {
  const bgDark = isDark(config.background);
  const skinShade = darken(config.skinTone, 0.12);
  const ink = '#181412';
  const blush = '#D9381E';

  const faceShape =
    config.face === 'oval'
      ? { cx: 80, cy: 72, rx: 23, ry: 29 }
      : config.face === 'soft'
        ? { cx: 80, cy: 73, rx: 27, ry: 26 }
        : { cx: 80, cy: 73, rx: 26, ry: 27 };

  const eyeY = config.face === 'oval' ? 73 : 74;
  const decoration = bgDark
    ? `<circle cx="124" cy="34" r="20" fill="#FFFBF5" opacity="0.08"/>
       <circle cx="28" cy="122" r="26" fill="#FFFBF5" opacity="0.06"/>
       <path d="M24 34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" fill="#FFFBF5" opacity="0.45"/>`
    : `<circle cx="126" cy="32" r="22" fill="#FFFFFF" opacity="0.34"/>
       <circle cx="26" cy="126" r="28" fill="#181412" opacity="0.05"/>
       <path d="M24 32 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" fill="#FFFFFF" opacity="0.7"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" role="img">
    <defs>
      <clipPath id="tl-avatar-clip"><circle cx="80" cy="80" r="80"/></clipPath>
    </defs>
    <g clip-path="url(#tl-avatar-clip)">
      <rect width="160" height="160" fill="${config.background}"/>
      ${decoration}
      ${hairBack(config.hairStyle, config.hairColor)}
      <!-- shoulders / outfit -->
      <path d="M18 166 C18 130 42 116 80 116 C118 116 142 130 142 166 Z" fill="${config.outfitColor}"/>
      ${outfitDetails(config.outfitStyle, config.outfitColor, bgDark)}
      <!-- neck + head -->
      <path d="M70 98 H90 V116 C90 122 86 126 80 126 C74 126 70 122 70 116 Z" fill="${skinShade}"/>
      <circle cx="${faceShape.cx - faceShape.rx}" cy="76" r="5.5" fill="${config.skinTone}"/>
      <circle cx="${faceShape.cx + faceShape.rx}" cy="76" r="5.5" fill="${config.skinTone}"/>
      <ellipse cx="${faceShape.cx}" cy="${faceShape.cy}" rx="${faceShape.rx}" ry="${faceShape.ry}" fill="${config.skinTone}"/>
      ${hairFront(config.hairStyle, config.hairColor)}
      <!-- face -->
      <path d="M64 ${eyeY - 9} C67 ${eyeY - 11} 71 ${eyeY - 11} 74 ${eyeY - 9}" fill="none" stroke="${darken(config.hairColor, 0.05)}" stroke-width="1.8" stroke-linecap="round" opacity="0.75"/>
      <path d="M86 ${eyeY - 9} C89 ${eyeY - 11} 93 ${eyeY - 11} 96 ${eyeY - 9}" fill="none" stroke="${darken(config.hairColor, 0.05)}" stroke-width="1.8" stroke-linecap="round" opacity="0.75"/>
      <ellipse cx="${config.face === 'oval' ? 70 : 70}" cy="${eyeY}" rx="2.5" ry="3" fill="${ink}"/>
      <ellipse cx="90" cy="${eyeY}" rx="2.5" ry="3" fill="${ink}"/>
      <circle cx="70.8" cy="${eyeY - 1}" r="0.8" fill="#FFFFFF" opacity="0.85"/>
      <circle cx="90.8" cy="${eyeY - 1}" r="0.8" fill="#FFFFFF" opacity="0.85"/>
      <ellipse cx="61" cy="${eyeY + 8}" rx="5" ry="3" fill="${blush}" opacity="0.2"/>
      <ellipse cx="99" cy="${eyeY + 8}" rx="5" ry="3" fill="${blush}" opacity="0.2"/>
      <path d="M78 ${eyeY + 6} C78 ${eyeY + 9} 82 ${eyeY + 9} 82 ${eyeY + 6}" fill="none" stroke="${skinShade}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M73 ${eyeY + 15} C76 ${eyeY + 19} 84 ${eyeY + 19} 87 ${eyeY + 15}" fill="none" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>
      ${glassesSvg(config.glasses)}
      ${hatSvg(config.hat)}
      ${accessorySvg(config.accessory)}
    </g>
    <circle cx="80" cy="80" r="79" fill="none" stroke="${bgDark ? 'rgba(255,251,245,0.16)' : 'rgba(24,20,18,0.08)'}" stroke-width="2"/>
  </svg>`;
}

export function avatarConfigToDataUrl(config: AvatarConfig): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(avatarSvgString(config))}`;
}
