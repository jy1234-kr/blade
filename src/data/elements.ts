import type {BeybladeData} from '../types/game';

export type ElementType =
  | 'FIRE'
  | 'ELECTRIC'
  | 'WATER'
  | 'WIND'
  | 'ICE'
  | 'LIGHT'
  | 'DARK'
  | 'DRAGON'
  | 'NATURE';

export interface ElementMeta {
  id: ElementType;
  label: string;
  primary: string;
  secondary: string;
  glow: string;
  crackColor: string;
  shieldLabel: string;
  attackLabel: string;
  specialWord: string;
  burstLabel: string;
}

export const ELEMENT_META: Record<ElementType, ElementMeta> = {
  FIRE: {
    id: 'FIRE',
    label: '불꽃',
    primary: '#EF4444',
    secondary: '#F97316',
    glow: '#FDE047',
    crackColor: '#F97316',
    shieldLabel: '화염 방패!',
    attackLabel: '화염 폭발!',
    specialWord: '화염 폭발!!',
    burstLabel: '불꽃 파도!',
  },
  ELECTRIC: {
    id: 'ELECTRIC',
    label: '전기',
    primary: '#38BDF8',
    secondary: '#0EA5E9',
    glow: '#E0F2FE',
    crackColor: '#38BDF8',
    shieldLabel: '전기 방어막!',
    attackLabel: '번개 낙하!',
    specialWord: '천둥 낙하!!',
    burstLabel: '전기 폭발!',
  },
  WATER: {
    id: 'WATER',
    label: '물',
    primary: '#0284C7',
    secondary: '#22D3EE',
    glow: '#CFFAFE',
    crackColor: '#06B6D4',
    shieldLabel: '물의 방패!',
    attackLabel: '파도 충격파!',
    specialWord: '해일 격돌!!',
    burstLabel: '물기둥!',
  },
  WIND: {
    id: 'WIND',
    label: '바람',
    primary: '#14B8A6',
    secondary: '#5EEAD4',
    glow: '#CCFBF1',
    crackColor: '#2DD4BF',
    shieldLabel: '바람 방패!',
    attackLabel: '공기 칼날!',
    specialWord: '토네이도!!',
    burstLabel: '진공 충격파!',
  },
  ICE: {
    id: 'ICE',
    label: '얼음',
    primary: '#67E8F9',
    secondary: '#A5F3FC',
    glow: '#FFFFFF',
    crackColor: '#67E8F9',
    shieldLabel: '얼음 방패!',
    attackLabel: '얼음 가시!',
    specialWord: '눈보라!!',
    burstLabel: '빙결 폭발!',
  },
  LIGHT: {
    id: 'LIGHT',
    label: '빛',
    primary: '#FACC15',
    secondary: '#FEF08A',
    glow: '#FFFFFF',
    crackColor: '#FACC15',
    shieldLabel: '신성한 방패!',
    attackLabel: '광선 발사!',
    specialWord: '빛의 폭발!!',
    burstLabel: '광휘!',
  },
  DARK: {
    id: 'DARK',
    label: '어둠',
    primary: '#9333EA',
    secondary: '#C084FC',
    glow: '#F3E8FF',
    crackColor: '#A855F7',
    shieldLabel: '암흑 보호막!',
    attackLabel: '검은 번개!',
    specialWord: '어둠의 폭발!!',
    burstLabel: '암흑 구체!',
  },
  DRAGON: {
    id: 'DRAGON',
    label: '드래곤',
    primary: '#3B82F6',
    secondary: '#60A5FA',
    glow: '#DBEAFE',
    crackColor: '#3B82F6',
    shieldLabel: '드래곤 방패!',
    attackLabel: '용의 발톱!',
    specialWord: '드래곤 브레스!!',
    burstLabel: '용의 회오리!',
  },
  NATURE: {
    id: 'NATURE',
    label: '자연',
    primary: '#22C55E',
    secondary: '#86EFAC',
    glow: '#DCFCE7',
    crackColor: '#84CC16',
    shieldLabel: '자연 에너지 방패!',
    attackLabel: '바위 폭발!',
    specialWord: '대지 균열!!',
    burstLabel: '모래 폭풍!',
  },
};

export type ArenaTheme =
  | 'NORMAL'
  | 'VOLCANO'
  | 'STORM'
  | 'ICE'
  | 'WATER'
  | 'COSMOS'
  | 'DIMENSION';

export const ELEMENT_ARENA_THEME: Record<ElementType, ArenaTheme> = {
  FIRE: 'VOLCANO',
  ELECTRIC: 'STORM',
  WATER: 'WATER',
  WIND: 'STORM',
  ICE: 'ICE',
  LIGHT: 'COSMOS',
  DARK: 'DIMENSION',
  DRAGON: 'COSMOS',
  NATURE: 'NORMAL',
};

export const ELEMENT_AWAKEN_LABEL: Record<ElementType, string> = {
  FIRE: '붉은빛 각성!!',
  ELECTRIC: '푸른빛 각성!!',
  WATER: '푸른빛 각성!!',
  WIND: '질풍 각성!!',
  ICE: '빙결 각성!!',
  LIGHT: '황금빛 각성!!',
  DARK: '검은빛 각성!!',
  DRAGON: '최종 용의 각성!!',
  NATURE: '대지 각성!!',
};

const ADVANTAGE_MAP: Record<ElementType, ElementType[]> = {
  FIRE: ['ICE', 'NATURE'],
  ICE: ['WIND', 'DRAGON'],
  WIND: ['NATURE', 'WATER'],
  NATURE: ['ELECTRIC', 'WATER'],
  ELECTRIC: ['WATER', 'WIND'],
  WATER: ['FIRE', 'NATURE'],
  LIGHT: ['DARK'],
  DARK: ['LIGHT'],
  DRAGON: ['FIRE', 'ELECTRIC', 'WIND'],
};

export function getElementAdvantage(
  attacker: ElementType,
  defender: ElementType
): {mult: number; label: string | null} {
  if (attacker === defender) return {mult: 1.0, label: null};
  if (
    (attacker === 'LIGHT' && defender === 'DARK') ||
    (attacker === 'DARK' && defender === 'LIGHT')
  ) {
    return {mult: 1.18, label: '숙명의 격돌'};
  }
  if (ADVANTAGE_MAP[attacker]?.includes(defender)) {
    return {mult: 1.16, label: '상성 우세'};
  }
  if (ADVANTAGE_MAP[defender]?.includes(attacker)) {
    return {mult: 0.9, label: '상성 불리'};
  }
  return {mult: 1.0, label: null};
}

export function getBeyElement(bey: BeybladeData): ElementType {
  const n = `${bey.name} ${bey.enName ?? ''} ${bey.specialMove}`.toLowerCase();

  // Explicit name-based signature elemental mapping for all 4 generations
  if (
    n.includes('엘 드라고') ||
    n.includes('롱기누스') ||
    n.includes('데스사이저') ||
    n.includes('디아볼로스') ||
    n.includes('데스') ||
    n.includes('블랙') ||
    n.includes('다크') ||
    n.includes('하데스') ||
    n.includes('어둠')
  ) {
    return 'DARK';
  }
  if (
    n.includes('드래곤') ||
    n.includes('dragoon') ||
    n.includes('파브닐') ||
    n.includes('드레이크') ||
    n.includes('드란 ') ||
    n.includes('dran') ||
    n.includes('룡')
  ) {
    return 'DRAGON';
  }
  if (
    n.includes('드랜저') ||
    n.includes('dranzer') ||
    n.includes('피닉스') ||
    n.includes('헬즈') ||
    n.includes('파이어') ||
    n.includes('플레임') ||
    n.includes('블레이즈') ||
    n.includes('아킬레스')
  ) {
    return 'FIRE';
  }
  if (
    n.includes('라이트닝') ||
    n.includes('위자드') ||
    n.includes('볼트') ||
    n.includes('발키리') ||
    n.includes('썬더')
  ) {
    return 'ELECTRIC';
  }
  if (
    n.includes('샤크') ||
    n.includes('바이퍼') ||
    n.includes('리바이어던') ||
    n.includes('시') ||
    n.includes('포세이돈') ||
    n.includes('스핑크스')
  ) {
    return 'WATER';
  }
  if (
    n.includes('아이스') ||
    n.includes('스프리건') ||
    n.includes('울보그') ||
    n.includes('크리스탈') ||
    n.includes('글래시어') ||
    n.includes('프로스트')
  ) {
    return 'ICE';
  }
  if (
    n.includes('페가시스') ||
    n.includes('우라누스') ||
    n.includes('라그나로크') ||
    n.includes('스트라이커') ||
    n.includes('선') ||
    n.includes('라이트') ||
    n.includes('세인트')
  ) {
    return 'LIGHT';
  }
  if (
    n.includes('드라시엘') ||
    n.includes('드라이거') ||
    n.includes('레오네') ||
    n.includes('라이노') ||
    n.includes('레온') ||
    n.includes('나이트') ||
    n.includes('실드') ||
    n.includes('옵시디언')
  ) {
    return 'NATURE';
  }
  if (
    n.includes('이글') ||
    n.includes('윈드') ||
    n.includes('엑스칼리버') ||
    n.includes('퀘찰') ||
    n.includes('사지타리오') ||
    n.includes('사무라이')
  ) {
    return 'WIND';
  }

  // Fallback by blade shape
  switch (bey.bladeShape) {
    case 'DRAGON':
    case 'FAFNIR':
      return 'DRAGON';
    case 'PHOENIX':
    case 'BLAZE':
      return 'FIRE';
    case 'PEGASUS':
    case 'URANUS':
      return 'LIGHT';
    case 'SHARK':
      return 'WATER';
    case 'EAGLE':
    case 'SWORD':
      return 'WIND';
    case 'LION':
    case 'SHIELD':
    case 'BULL':
      return 'NATURE';
    default:
      return bey.type === 'ATTACK'
        ? 'ELECTRIC'
        : bey.type === 'DEFENSE'
          ? 'ICE'
          : bey.type === 'STAMINA'
            ? 'WIND'
            : 'LIGHT';
  }
}
