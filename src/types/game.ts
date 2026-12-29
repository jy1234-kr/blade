export type Generation = 'BAKUTEN' | 'METAL' | 'BURST' | 'X';

export type BeyType = 'ATTACK' | 'DEFENSE' | 'STAMINA' | 'BALANCE';

export type SpinDirection = 'RIGHT' | 'LEFT' | 'DUAL';

export type ActiveSpin = 'RIGHT' | 'LEFT';

export type AbilityId =
  | 'SPIN_STEAL'
  | 'COUNTER_SPIN'
  | 'DUAL_SPIN'
  | 'MODE_CHANGE'
  | 'AUTO_ACCEL'
  | 'MAGNET'
  | 'ENGINE_GEAR'
  | 'METAL_ATTACK'
  | 'BURST'
  | 'X_DASH'
  | 'COUNTER'
  | 'STAMINA';

export type BladeShape =
  | 'DRAGON'
  | 'PHOENIX'
  | 'SHIELD'
  | 'TIGER'
  | 'PEGASUS'
  | 'LION'
  | 'SAGITTARIO'
  | 'EAGLE'
  | 'BULL'
  | 'BLAZE'
  | 'URANUS'
  | 'QUETZAL'
  | 'VALKYRIE'
  | 'SPRIGGAN'
  | 'SWORD'
  | 'WHEEL'
  | 'FAFNIR'
  | 'SHARK'
  | 'HAMMER'
  | 'CLAW';

export interface BeyStats {
  attack: number;   // 1-100
  defense: number;  // 1-100
  stamina: number;  // 1-100
  weight: number;   // 1-100
  burstRes: number; // 1-100 (higher = harder to burst)
}

export interface BeyPalette {
  primary: string;
  secondary: string;
  accent: string;
  core: string;
  metal: string;
}

export interface BeybladeData {
  id: string;
  name: string;
  enName?: string;
  jpName?: string;
  generation: Generation;
  blader?: string;
  krBlader?: string;
  avatarName?: string;
  symbol?: string;
  type: BeyType;
  spin: SpinDirection;
  feature: string;
  specialMove: string;
  moveJp?: string;
  ultimateMove?: string;
  defaultLauncherText: string;
  evolutionFrom?: string;
  evolutionTo?: string;
  canonStatus?: '공식' | '연출' | '별도판' | '미확인';
  abilities: AbilityId[];
  stats: BeyStats;
  bladeShape: BladeShape;
  bladeCount: number;
  palette: BeyPalette;
}

export interface LauncherData {
  id: string;
  name: string;
  generation: Generation;
  spinSupport: SpinDirection;
  powerBonus: number;    // 0-30 (%)
  controlBonus: number;  // 0-30
  staminaBonus: number;  // 0-20
  specialTag: string;
  description: string;
  accentColor: string;
  requiresEngineGear?: boolean;
}

export type GameView = 'HOME' | 'ARENA' | 'BEYS' | 'LAUNCHERS' | 'RECORDS';

export type BattleMode = 'CPU' | 'LOCAL_2P' | 'AUTO' | 'ONLINE_P2P';

export type CpuDifficulty = 'EASY' | 'NORMAL' | 'HARD' | 'MASTER';

export type MatchFormat = 'SINGLE' | 'FIRST_TO_4' | 'FIRST_TO_7';

export type BattlePhase =
  | 'SETUP'
  | 'COUNTDOWN'
  | 'FIGHTING'
  | 'ROUND_END'
  | 'MATCH_END';

export type FinishType = 'SPIN' | 'OVER' | 'BURST' | 'XTREME' | 'DRAW';

export interface RoundResult {
  round: number;
  winnerSide: 0 | 1 | -1; // -1 for draw
  finishType: FinishType;
  pointsAwarded: number;
  p1Rpm: number;
  p2Rpm: number;
  durationSec: number;
}

export interface MatchRecord {
  id: string;
  timestamp: number;
  p1BeyId: string;
  p1BeyName: string;
  p2BeyId: string;
  p2BeyName: string;
  p1Score: number;
  p2Score: number;
  winnerSide: 0 | 1 | -1;
  mode: BattleMode;
  difficulty: CpuDifficulty;
  finishes: FinishType[];
}

export interface PlayerProgress {
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  bestStreak: number;
  finishCounts: Record<Exclude<FinishType, 'DRAW'>, number>;
  favorites: string[];
  beyWins: Record<string, number>;
  history: MatchRecord[];
  selectedP1BeyId: string;
  selectedP2BeyId: string;
  selectedP1LauncherId: string;
  selectedP2LauncherId: string;
}

export interface CutInEvent {
  side: 0 | 1;
  title: string;
  subtitle: string;
  color: string;
  timestamp: number;
  mode?: 'SPECIAL' | 'ULTIMATE' | 'AWAKEN' | 'SUMMON' | 'SPLIT';
}

export interface BattleHudSnapshot {
  phase: BattlePhase;
  round: number;
  p1Score: number;
  p2Score: number;
  targetScore: number;
  elapsedSec: number;
  countdownLabel: string;
  arenaTheme?: string;
  p1: {
    rpm: number;
    maxRpm: number;
    burst: number; // 0-100 danger gauge
    special: number; // 0-100 charge
    awakening?: number; // 0-100 awakening gauge
    isAwakened?: boolean;
    avatarActive?: boolean;
    autoGuardActive?: boolean;
    activeSpin: ActiveSpin;
    mode: 'NORMAL' | 'ATTACK' | 'STAMINA' | 'DEFENSE';
    engineGearReady: boolean;
    engineGearActive: boolean;
    xDashActive: boolean;
    isBurst: boolean;
    isOut: boolean;
  };
  p2: {
    rpm: number;
    maxRpm: number;
    burst: number;
    special: number;
    awakening?: number;
    isAwakened?: boolean;
    avatarActive?: boolean;
    autoGuardActive?: boolean;
    activeSpin: ActiveSpin;
    mode: 'NORMAL' | 'ATTACK' | 'STAMINA' | 'DEFENSE';
    engineGearReady: boolean;
    engineGearActive: boolean;
    xDashActive: boolean;
    isBurst: boolean;
    isOut: boolean;
  };
  lastResult: RoundResult | null;
  cutIn: CutInEvent | null;
  matchWinner: 0 | 1 | null;
}
