import {useCallback, useEffect, useState} from 'react';
import {BattleArena} from './components/BattleArena';
import {BeySelector} from './components/BeySelector';
import {Header} from './components/Header';
import {LauncherSelector} from './components/LauncherSelector';
import {RecordsView} from './components/RecordsView';
import {TitleScreen} from './components/TitleScreen';
import {BEYBLADES, getBeyById} from './data/beyblades';
import {getLauncherById, LAUNCHERS} from './data/launchers';
import type {
  BattleMode,
  CpuDifficulty,
  FinishType,
  GameView,
  MatchFormat,
  PlayerProgress,
} from './types/game';
import {DEFAULT_PROGRESS, loadProgress, recordMatch, saveProgress} from './utils/storage';

export default function App() {
  const [view, setView] = useState<GameView>('HOME');
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [battleMode, setBattleMode] = useState<BattleMode>('CPU');
  const [difficulty, setDifficulty] = useState<CpuDifficulty>('NORMAL');
  const [matchFormat, setMatchFormat] = useState<MatchFormat>('FIRST_TO_4');
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const p1Bey = getBeyById(progress.selectedP1BeyId);
  const p2Bey = getBeyById(progress.selectedP2BeyId);
  const p1Launcher = getLauncherById(progress.selectedP1LauncherId);
  const p2Launcher = getLauncherById(progress.selectedP2LauncherId);

  const handleSelectP1Bey = (id: string) => {
    setProgress((prev) => ({...prev, selectedP1BeyId: id}));
  };

  const handleSelectP2Bey = (id: string) => {
    setProgress((prev) => ({...prev, selectedP2BeyId: id}));
  };

  const handleSelectP1Launcher = (id: string) => {
    setProgress((prev) => ({...prev, selectedP1LauncherId: id}));
  };

  const handleSelectP2Launcher = (id: string) => {
    setProgress((prev) => ({...prev, selectedP2LauncherId: id}));
  };

  const handleToggleFavorite = (id: string) => {
    setProgress((prev) => {
      const exists = prev.favorites.includes(id);
      return {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((x) => x !== id)
          : [...prev.favorites, id],
      };
    });
  };

  const handleRandomizeMatchup = () => {
    const idx1 = Math.floor(Math.random() * BEYBLADES.length);
    let idx2 = Math.floor(Math.random() * BEYBLADES.length);
    if (idx2 === idx1) idx2 = (idx2 + 1) % BEYBLADES.length;
    const b1 = BEYBLADES[idx1];
    const b2 = BEYBLADES[idx2];

    const compatibleL1 = LAUNCHERS.filter(
      (l) => l.generation === b1.generation || l.spinSupport === 'DUAL'
    );
    const compatibleL2 = LAUNCHERS.filter(
      (l) => l.generation === b2.generation || l.spinSupport === 'DUAL'
    );
    const l1 = compatibleL1[Math.floor(Math.random() * compatibleL1.length)] ?? LAUNCHERS[0];
    const l2 = compatibleL2[Math.floor(Math.random() * compatibleL2.length)] ?? LAUNCHERS[0];

    setProgress((prev) => ({
      ...prev,
      selectedP1BeyId: b1.id,
      selectedP2BeyId: b2.id,
      selectedP1LauncherId: l1.id,
      selectedP2LauncherId: l2.id,
    }));
  };

  const handleMatchEnd = useCallback(
    (
      winnerSide: 0 | 1,
      p1Score: number,
      p2Score: number,
      finishes: FinishType[]
    ) => {
      setProgress((prev) =>
        recordMatch(prev, {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
          p1BeyId: prev.selectedP1BeyId,
          p1BeyName: getBeyById(prev.selectedP1BeyId).name,
          p2BeyId: prev.selectedP2BeyId,
          p2BeyName: getBeyById(prev.selectedP2BeyId).name,
          p1Score,
          p2Score,
          winnerSide,
          mode: battleMode,
          difficulty,
          finishes,
        })
      );
    },
    [battleMode, difficulty]
  );

  const handleResetRecords = () => {
    setProgress((prev) => ({
      ...DEFAULT_PROGRESS,
      favorites: prev.favorites,
      selectedP1BeyId: prev.selectedP1BeyId,
      selectedP2BeyId: prev.selectedP2BeyId,
      selectedP1LauncherId: prev.selectedP1LauncherId,
      selectedP2LauncherId: prev.selectedP2LauncherId,
    }));
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#0B1120] text-[#F1F5F9]">
      <Header
        activeView={view}
        onNavigate={setView}
        onStartBattle={() => setView('ARENA')}
      />

      <div className="flex-1 min-h-0 overflow-hidden">
        {view === 'HOME' && (
          <TitleScreen
            p1Bey={p1Bey}
            p2Bey={p2Bey}
            p1Launcher={p1Launcher}
            p2Launcher={p2Launcher}
            battleMode={battleMode}
            difficulty={difficulty}
            matchFormat={matchFormat}
            wins={progress.wins}
            losses={progress.losses}
            onChangeMode={setBattleMode}
            onChangeDifficulty={setDifficulty}
            onChangeFormat={setMatchFormat}
            onRandomizeMatchup={handleRandomizeMatchup}
            onStartBattle={() => setView('ARENA')}
            onOpenBeys={() => setView('BEYS')}
            onOpenLaunchers={() => setView('LAUNCHERS')}
          />
        )}

        {view === 'BEYS' && (
          <BeySelector
            p1BeyId={progress.selectedP1BeyId}
            p2BeyId={progress.selectedP2BeyId}
            favorites={progress.favorites}
            beyWins={progress.beyWins}
            onSelectP1={handleSelectP1Bey}
            onSelectP2={handleSelectP2Bey}
            onToggleFavorite={handleToggleFavorite}
            onStartBattle={() => setView('ARENA')}
          />
        )}

        {view === 'LAUNCHERS' && (
          <LauncherSelector
            p1Bey={p1Bey}
            p2Bey={p2Bey}
            p1LauncherId={progress.selectedP1LauncherId}
            p2LauncherId={progress.selectedP2LauncherId}
            onSelectP1Launcher={handleSelectP1Launcher}
            onSelectP2Launcher={handleSelectP2Launcher}
            onStartBattle={() => setView('ARENA')}
          />
        )}

        {view === 'ARENA' && (
          <BattleArena
            p1Bey={p1Bey}
            p2Bey={p2Bey}
            p1Launcher={p1Launcher}
            p2Launcher={p2Launcher}
            battleMode={battleMode}
            difficulty={difficulty}
            matchFormat={matchFormat}
            muted={muted}
            onToggleMute={() => setMuted((m) => !m)}
            onMatchEnd={handleMatchEnd}
            onOpenBeys={() => setView('BEYS')}
          />
        )}

        {view === 'RECORDS' && (
          <RecordsView
            progress={progress}
            onResetRecords={handleResetRecords}
          />
        )}
      </div>

      {/* Compact mobile-only navigation bar */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="z-30 flex h-11 shrink-0 items-center justify-around border-t border-slate-800 bg-[#0B1120] px-2 md:hidden"
      >
        {(
          [
            {id: 'HOME', label: '홈'},
            {id: 'BEYS', label: '팽이 도감'},
            {id: 'LAUNCHERS', label: '발사기'},
            {id: 'RECORDS', label: '전적'},
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={`h-9 px-3 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              view === item.id ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
