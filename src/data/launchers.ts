import type {BeybladeData, LauncherData} from '../types/game';

export const LAUNCHERS: LauncherData[] = [
  // [1세대 - 폭전슛]
  {
    id: 'bk_bey_launcher',
    name: '베이 런처',
    generation: 'BAKUTEN',
    spinSupport: 'DUAL',
    powerBonus: 10,
    controlBonus: 12,
    staminaBonus: 6,
    specialTag: '표준형',
    description: '1세대 기본 런처. 안정적인 밸런스로 모든 팽이와 호환됩니다.',
    accentColor: '#38BDF8',
  },
  {
    id: 'bk_launcher_grip',
    name: '베이 런처 그립',
    generation: 'BAKUTEN',
    spinSupport: 'DUAL',
    powerBonus: 13,
    controlBonus: 22,
    staminaBonus: 8,
    specialTag: '안정 제어',
    description: '전용 그립으로 발사 흔들림을 줄이고 조준 정밀도를 높입니다.',
    accentColor: '#0EA5E9',
  },
  {
    id: 'bk_grip_attacker',
    name: '그립 어태커',
    generation: 'BAKUTEN',
    spinSupport: 'DUAL',
    powerBonus: 18,
    controlBonus: 18,
    staminaBonus: 6,
    specialTag: '공격 특화',
    description: '강한 그립감으로 초반 돌진력을 끌어올리는 공격형 런처입니다.',
    accentColor: '#0284C7',
  },
  {
    id: 'bk_engine_gear_launcher',
    name: '엔진 기어 런처',
    generation: 'BAKUTEN',
    spinSupport: 'DUAL',
    powerBonus: 20,
    controlBonus: 14,
    staminaBonus: 12,
    specialTag: '엔진 기어 대응',
    description: '엔진 기어 탑재 베이에 최대 회전 충전과 추가 가속을 부여합니다.',
    accentColor: '#F59E0B',
    requiresEngineGear: true,
  },
  {
    id: 'bk_hms_launcher',
    name: 'HMS 전용 런처',
    generation: 'BAKUTEN',
    spinSupport: 'DUAL',
    powerBonus: 24,
    controlBonus: 16,
    staminaBonus: 10,
    specialTag: '헤비 메탈',
    description: '고속 메탈 시스템 전용으로 설계된 강력한 하이토크 런처입니다.',
    accentColor: '#60A5FA',
  },

  // [2세대 - 메탈 파이트]
  {
    id: 'mf_light_launcher',
    name: '라이트 런처',
    generation: 'METAL',
    spinSupport: 'RIGHT',
    powerBonus: 9,
    controlBonus: 14,
    staminaBonus: 8,
    specialTag: '경량 발사',
    description: '가벼운 당김으로 안정적으로 발사할 수 있는 입문용 런처입니다.',
    accentColor: '#FBBF24',
  },
  {
    id: 'mf_light_launcher_2',
    name: '라이트 런처 2',
    generation: 'METAL',
    spinSupport: 'RIGHT',
    powerBonus: 14,
    controlBonus: 16,
    staminaBonus: 9,
    specialTag: '개량형',
    description: '기어비를 개선해 기존 라이트 런처보다 더 높은 회전수를 냅니다.',
    accentColor: '#F59E0B',
  },
  {
    id: 'mf_bey_launcher',
    name: '베이 런처',
    generation: 'METAL',
    spinSupport: 'RIGHT',
    powerBonus: 18,
    controlBonus: 14,
    staminaBonus: 12,
    specialTag: '메탈 표준',
    description: '메탈 파이트 표준 스트링 구조로 강력한 초기 RPM을 제공합니다.',
    accentColor: '#D97706',
  },
  {
    id: 'mf_launcher_grip',
    name: '베이 런처 그립',
    generation: 'METAL',
    spinSupport: 'RIGHT',
    powerBonus: 20,
    controlBonus: 24,
    staminaBonus: 11,
    specialTag: '정밀 조준',
    description: '단단한 고정력으로 발사 타이밍 스위트 스팟이 넓어집니다.',
    accentColor: '#F59E0B',
  },
  {
    id: 'mf_power_launcher',
    name: '파워 런처',
    generation: 'METAL',
    spinSupport: 'RIGHT',
    powerBonus: 27,
    controlBonus: 10,
    staminaBonus: 8,
    specialTag: '초고출력',
    description: '압도적인 발사 출력으로 초반 충돌 데미지를 크게 높입니다.',
    accentColor: '#EF4444',
  },
  {
    id: 'mf_bey_launcher_lr',
    name: '베이 런처 LR',
    generation: 'METAL',
    spinSupport: 'DUAL',
    powerBonus: 22,
    controlBonus: 18,
    staminaBonus: 14,
    specialTag: '좌·우 양방향',
    description: '엘 드라고와 페가시스를 모두 완벽하게 지원하는 양방향 런처입니다.',
    accentColor: '#FB923C',
  },

  // [3세대 - 버스트]
  {
    id: 'bs_bey_launcher',
    name: '베이 런처',
    generation: 'BURST',
    spinSupport: 'RIGHT',
    powerBonus: 16,
    controlBonus: 15,
    staminaBonus: 10,
    specialTag: '버스트 표준',
    description: '버스트 시리즈의 균형 잡힌 표준 발사기입니다.',
    accentColor: '#F43F5E',
  },
  {
    id: 'bs_bey_launcher_lr',
    name: '베이 런처 LR',
    generation: 'BURST',
    spinSupport: 'DUAL',
    powerBonus: 22,
    controlBonus: 19,
    staminaBonus: 14,
    specialTag: '좌·우 양방향',
    description: '스프리건·롱기누스·파프니르 등 모든 회전 방향을 지원합니다.',
    accentColor: '#FB7185',
  },
  {
    id: 'bs_longinus_left',
    name: '롱기누스 전용 좌회전 런처',
    generation: 'BURST',
    spinSupport: 'LEFT',
    powerBonus: 26,
    controlBonus: 16,
    staminaBonus: 12,
    specialTag: '좌회전 특화',
    description: '좌회전 베이의 역회전 충격력과 회전 흡수 효율을 극대화합니다.',
    accentColor: '#A855F7',
  },
  {
    id: 'bs_sword_launcher',
    name: '소드 런처',
    generation: 'BURST',
    spinSupport: 'RIGHT',
    powerBonus: 25,
    controlBonus: 13,
    staminaBonus: 9,
    specialTag: '파워 와인더',
    description: '긴 칼날형 와인더로 강력한 직선형 슈팅을 만들어냅니다.',
    accentColor: '#E11D48',
  },
  {
    id: 'bs_digital_sword',
    name: '디지털 소드 런처',
    generation: 'BURST',
    spinSupport: 'RIGHT',
    powerBonus: 29,
    controlBonus: 17,
    staminaBonus: 10,
    specialTag: '디지털 측정',
    description: '정밀 회전수 계측과 폭발적 와인딩으로 최상위 출력을 냅니다.',
    accentColor: '#EF4444',
  },
  {
    id: 'bs_string_launcher',
    name: '스트링 런처',
    generation: 'BURST',
    spinSupport: 'DUAL',
    powerBonus: 19,
    controlBonus: 22,
    staminaBonus: 15,
    specialTag: '부드러운 인장',
    description: '매끄러운 끈 복원력으로 지구력 유지와 컨트롤이 뛰어납니다.',
    accentColor: '#EC4899',
  },
  {
    id: 'bs_winder_launcher',
    name: '와인더 런처',
    generation: 'BURST',
    spinSupport: 'RIGHT',
    powerBonus: 21,
    controlBonus: 14,
    staminaBonus: 11,
    specialTag: '빠른 가속',
    description: '강력한 톱니 기어로 빠른 초기 스피드를 확보합니다.',
    accentColor: '#F43F5E',
  },

  // [4세대 - 베이블레이드 X]
  {
    id: 'bx_winder_launcher',
    name: '와인더 런처',
    generation: 'X',
    spinSupport: 'RIGHT',
    powerBonus: 23,
    controlBonus: 15,
    staminaBonus: 11,
    specialTag: 'X 고속 슈팅',
    description: '베이블레이드 X의 익스트림 레일 진입을 노린 고토크 와인더입니다.',
    accentColor: '#10B981',
  },
  {
    id: 'bx_string_launcher',
    name: '스트링 런처',
    generation: 'X',
    spinSupport: 'RIGHT',
    powerBonus: 20,
    controlBonus: 25,
    staminaBonus: 16,
    specialTag: '초정밀 슈팅',
    description: '세밀한 궤도 조절로 안정적인 X 대시와 지구력을 발휘합니다.',
    accentColor: '#34D399',
  },
  {
    id: 'bx_winder_launcher_lr',
    name: '와인더 런처 LR',
    generation: 'X',
    spinSupport: 'DUAL',
    powerBonus: 26,
    controlBonus: 18,
    staminaBonus: 12,
    specialTag: '양방향 X 가속',
    description: '좌우 어떤 팽이든 폭발적인 X 대시 속도로 사출합니다.',
    accentColor: '#14B8A6',
  },
  {
    id: 'bx_string_launcher_lr',
    name: '스트링 런처 LR',
    generation: 'X',
    spinSupport: 'DUAL',
    powerBonus: 24,
    controlBonus: 26,
    staminaBonus: 17,
    specialTag: '최상급 밸런스',
    description: '모든 세대의 팽이와 뛰어난 시너지를 내는 올라운드 최상위 런처입니다.',
    accentColor: '#2DD4BF',
  },
  {
    id: 'bx_bey_launcher',
    name: '베이 런처',
    generation: 'X',
    spinSupport: 'DUAL',
    powerBonus: 19,
    controlBonus: 19,
    staminaBonus: 14,
    specialTag: 'X 표준형',
    description: '밸런스가 우수해 초보자부터 숙련자까지 안정적으로 사용할 수 있습니다.',
    accentColor: '#059669',
  },
];

export function getLauncherById(id: string): LauncherData {
  return LAUNCHERS.find((l) => l.id === id) ?? LAUNCHERS[0];
}

export interface LauncherSynergy {
  compatible: boolean;
  powerMult: number;
  staminaBonus: number;
  controlBonus: number;
  notes: string[];
}

export function evaluateLauncherSynergy(
  bey: BeybladeData,
  launcher: LauncherData
): LauncherSynergy {
  const notes: string[] = [];
  let powerMult = 1 + launcher.powerBonus / 100;
  let staminaBonus = launcher.staminaBonus;
  let controlBonus = launcher.controlBonus;

  // Spin compatibility check (game allows fallback auto-adapter with slight penalty so player is never stuck)
  let compatible = true;
  if (
    launcher.spinSupport !== 'DUAL' &&
    bey.spin !== 'DUAL' &&
    launcher.spinSupport !== bey.spin
  ) {
    compatible = false;
    powerMult *= 0.92;
    notes.push('회전 방향 불일치 (어댑터 보정 -8%)');
  } else if (launcher.spinSupport === 'DUAL' && bey.spin === 'DUAL') {
    powerMult += 0.04;
    notes.push('양방향 회전 완벽 시너지 (+4%)');
  } else if (launcher.spinSupport === 'LEFT' && bey.spin === 'LEFT') {
    powerMult += 0.08;
    notes.push('좌회전 전용 보너스 (+8%)');
  }

  // Generation matching synergy
  if (launcher.generation === bey.generation) {
    staminaBonus += 5;
    controlBonus += 4;
    notes.push('동일 세대 호환 보너스 (+스태미너)');
  }

  // Engine gear synergy
  if (bey.abilities.includes('ENGINE_GEAR') && launcher.requiresEngineGear) {
    powerMult += 0.09;
    staminaBonus += 8;
    notes.push('엔진 기어 최적 출력 (+9%)');
  }

  // X-Dash synergy
  if (bey.abilities.includes('X_DASH') && launcher.generation === 'X') {
    powerMult += 0.06;
    notes.push('X 레일 진입 속도 보너스 (+6%)');
  }

  return {
    compatible,
    powerMult,
    staminaBonus,
    controlBonus,
    notes,
  };
}
