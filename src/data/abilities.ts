import type {AbilityId, BeyType, Generation, SpinDirection} from '../types/game';

export interface AbilityMeta {
  id: AbilityId;
  name: string;
  shortDesc: string;
  color: string;
}

export const ABILITIES: Record<AbilityId, AbilityMeta> = {
  SPIN_STEAL: {
    id: 'SPIN_STEAL',
    name: '회전 흡수',
    shortDesc: '상대 팽이의 회전 에너지를 흡수',
    color: '#A855F7',
  },
  COUNTER_SPIN: {
    id: 'COUNTER_SPIN',
    name: '역회전',
    shortDesc: '상대와 반대 방향으로 회전하며 튕겨냄',
    color: '#8B5CF6',
  },
  DUAL_SPIN: {
    id: 'DUAL_SPIN',
    name: '양방향 회전',
    shortDesc: '좌회전과 우회전을 자유롭게 전환',
    color: '#06B6D4',
  },
  MODE_CHANGE: {
    id: 'MODE_CHANGE',
    name: '회전 모드 변경',
    shortDesc: '전투 중 공격·방어·스태미너 모드 전환',
    color: '#14B8A6',
  },
  AUTO_ACCEL: {
    id: 'AUTO_ACCEL',
    name: '자동 가속',
    shortDesc: '내부 기어로 일정 주기마다 가속',
    color: '#3B82F6',
  },
  MAGNET: {
    id: 'MAGNET',
    name: '자석 시스템',
    shortDesc: '자기장으로 상대를 끌어당기거나 밀어냄',
    color: '#EC4899',
  },
  ENGINE_GEAR: {
    id: 'ENGINE_GEAR',
    name: '엔진 기어',
    shortDesc: '내부 기어로 폭발적 추가 회전력 발생',
    color: '#F59E0B',
  },
  METAL_ATTACK: {
    id: 'METAL_ATTACK',
    name: '금속 공격',
    shortDesc: '금속 날개로 묵직한 충돌 충격 가함',
    color: '#94A3B8',
  },
  BURST: {
    id: 'BURST',
    name: '버스트',
    shortDesc: '상대 팽이 분해 게이지 대폭 누적',
    color: '#EF4444',
  },
  X_DASH: {
    id: 'X_DASH',
    name: 'X 대시',
    shortDesc: '경기장 외곽 기어 레일 초고속 돌진',
    color: '#38BDF8',
  },
  COUNTER: {
    id: 'COUNTER',
    name: '반격',
    shortDesc: '상대 공격을 받아낸 뒤 충격파 반사',
    color: '#22C55E',
  },
  STAMINA: {
    id: 'STAMINA',
    name: '스태미너',
    shortDesc: '낮은 마찰력으로 회전력 장시간 유지',
    color: '#EAB308',
  },
};

export const GENERATION_META: Record<
  Generation,
  {label: string; shortLabel: string; era: string; color: string}
> = {
  BAKUTEN: {
    label: '폭전슛 베이블레이드',
    shortLabel: '폭전슛',
    era: '1세대',
    color: '#38BDF8',
  },
  METAL: {
    label: '메탈 파이트 베이블레이드',
    shortLabel: '메탈 파이트',
    era: '2세대',
    color: '#F59E0B',
  },
  BURST: {
    label: '베이블레이드 버스트',
    shortLabel: '버스트',
    era: '3세대',
    color: '#F43F5E',
  },
  X: {
    label: '베이블레이드 X',
    shortLabel: '베이블레이드 X',
    era: '4세대',
    color: '#10B981',
  },
};

export const TYPE_META: Record<
  BeyType,
  {label: string; color: string; desc: string}
> = {
  ATTACK: {
    label: '공격형',
    color: '#F43F5E',
    desc: '고속 기동과 폭발적 충돌력',
  },
  DEFENSE: {
    label: '방어형',
    color: '#22C55E',
    desc: '충격 흡수와 안정적인 반격',
  },
  STAMINA: {
    label: '스태미너형',
    color: '#EAB308',
    desc: '지속 회전과 지구력 승부',
  },
  BALANCE: {
    label: '밸런스형',
    color: '#38BDF8',
    desc: '공격·방어·회전의 조화',
  },
};

export const SPIN_LABEL: Record<SpinDirection, string> = {
  RIGHT: '우회전',
  LEFT: '좌회전',
  DUAL: '양방향',
};
