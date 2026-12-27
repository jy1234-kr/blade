import type {MatchRecord, PlayerProgress} from '../types/game';

const STORAGE_KEY = 'beyblade_arena_progress_v1';

export const DEFAULT_PROGRESS: PlayerProgress = {
  wins: 0,
  losses: 0,
  draws: 0,
  currentStreak: 0,
  bestStreak: 0,
  finishCounts: {
    SPIN: 0,
    OVER: 0,
    BURST: 0,
    XTREME: 0,
  },
  favorites: ['bx_dran_sword', 'mf_storm_pegasis', 'bk_dragoon_storm', 'bs_spriggan_requiem'],
  beyWins: {},
  history: [],
  selectedP1BeyId: 'bx_dran_sword',
  selectedP2BeyId: 'mf_lightning_ldrago',
  selectedP1LauncherId: 'bx_string_launcher_lr',
  selectedP2LauncherId: 'mf_bey_launcher_lr',
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {...DEFAULT_PROGRESS};
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      finishCounts: {
        ...DEFAULT_PROGRESS.finishCounts,
        ...(parsed.finishCounts ?? {}),
      },
      favorites: Array.isArray(parsed.favorites)
        ? parsed.favorites
        : DEFAULT_PROGRESS.favorites,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
      beyWins: parsed.beyWins ?? {},
    };
  } catch {
    return {...DEFAULT_PROGRESS};
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function recordMatch(
  prev: PlayerProgress,
  record: MatchRecord
): PlayerProgress {
  const next: PlayerProgress = {
    ...prev,
    finishCounts: {...prev.finishCounts},
    beyWins: {...prev.beyWins},
    history: [record, ...prev.history].slice(0, 40),
  };

  for (const finish of record.finishes) {
    if (finish !== 'DRAW') {
      next.finishCounts[finish] = (next.finishCounts[finish] ?? 0) + 1;
    }
  }

  if (record.mode !== 'AUTO') {
    if (record.winnerSide === 0) {
      next.wins += 1;
      next.currentStreak += 1;
      next.bestStreak = Math.max(next.bestStreak, next.currentStreak);
      next.beyWins[record.p1BeyId] = (next.beyWins[record.p1BeyId] ?? 0) + 1;
    } else if (record.winnerSide === 1) {
      next.losses += 1;
      next.currentStreak = 0;
      if (record.mode === 'LOCAL_2P') {
        next.beyWins[record.p2BeyId] = (next.beyWins[record.p2BeyId] ?? 0) + 1;
      }
    } else {
      next.draws += 1;
    }
  }

  saveProgress(next);
  return next;
}
