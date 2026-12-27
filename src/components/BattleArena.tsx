import {
  Camera,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {GENERATION_META, TYPE_META} from '../data/abilities';
import {ELEMENT_META, getBeyElement, getElementAdvantage} from '../data/elements';
import {BattleEngine3D, type CameraMode} from '../engine/battleEngine3D';
import type {
  ActiveSpin,
  BattleHudSnapshot,
  BattleMode,
  BeybladeData,
  CpuDifficulty,
  FinishType,
  LauncherData,
  MatchFormat,
  RoundResult,
} from '../types/game';
import {createBitBeastTexture} from '../utils/animeVfx';
import {soundEngine} from '../utils/audio';
import {BeyPreview} from './BeyPreview';

interface BattleArenaProps {
  p1Bey: BeybladeData;
  p2Bey: BeybladeData;
  p1Launcher: LauncherData;
  p2Launcher: LauncherData;
  battleMode: BattleMode;
  difficulty: CpuDifficulty;
  matchFormat: MatchFormat;
  muted: boolean;
  onToggleMute: () => void;
  onMatchEnd: (
    winnerSide: 0 | 1,
    p1Score: number,
    p2Score: number,
    finishes: FinishType[]
  ) => void;
  onOpenBeys: () => void;
}

const FINISH_LABELS: Record<FinishType, {label: string; color: string; desc: string}> = {
  SPIN: {label: '스핀 피니시', color: '#EAB308', desc: '상대의 회전이 먼저 멈췄습니다'},
  OVER: {label: '오버 피니시', color: '#FB7185', desc: '상대를 경기장 포켓 밖으로 날려보냈습니다'},
  BURST: {label: '버스트 피니시', color: '#EF4444', desc: '상대 팽이를 공중 분해시켰습니다'},
  XTREME: {label: '익스트림 피니시', color: '#38BDF8', desc: 'X 대시 충격으로 익스트림 존에 꽂아넣었습니다'},
  DRAW: {label: '무승부', color: '#94A3B8', desc: '두 팽이가 동시에 멈췄습니다'},
};

const CAM_MODES: Array<{id: CameraMode; label: string; key: string}> = [
  {id: 'DYNAMIC', label: '다이내믹', key: '1'},
  {id: 'ACTION', label: '액션', key: '2'},
  {id: 'TOPDOWN', label: '탑뷰', key: '3'},
  {id: 'FREE', label: '자유', key: '4'},
];

function CompactCornerHud({
  side,
  bey,
  hud,
}: {
  side: 0 | 1;
  bey: BeybladeData;
  hud: BattleHudSnapshot['p1'];
}) {
  const accent = side === 0 ? '#38BDF8' : '#F43F5E';
  const rpmPct = Math.max(0, Math.min(100, (hud.rpm / Math.max(1, hud.maxRpm)) * 100));
  const isRight = side === 1;

  return (
    <div
      className="w-[168px] rounded-xl border border-slate-700/80 px-3 py-2.5 sm:w-[228px]"
      style={{backgroundColor: 'rgba(11, 17, 32, 0.84)'}}
    >
      <div className={`flex items-center gap-2.5 ${isRight ? 'flex-row-reverse text-right' : ''}`}>
        <BeyPreview
          bey={bey}
          size={36}
          spin={!hud.isBurst && !hud.isOut && hud.rpm > 0}
          spinDir={hud.activeSpin}
          highlightColor={accent}
          className="hidden sm:block"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold" style={{color: accent}}>
            {side === 0 ? 'P1' : 'CPU / P2'} · {hud.activeSpin === 'LEFT' ? '좌' : '우'} ·{' '}
            <span style={{color: ELEMENT_META[getBeyElement(bey)].glow}}>
              {ELEMENT_META[getBeyElement(bey)].label}
            </span>
          </p>
          <p className="truncate text-xs font-extrabold text-slate-50 sm:text-sm">
            {bey.name}
          </p>
          <p className="hidden truncate text-[10px] text-slate-400 sm:block">
            {GENERATION_META[bey.generation].shortLabel} · {TYPE_META[bey.type].label}
          </p>
        </div>
      </div>

      {/* RPM Bar */}
      <div className="mt-2">
        <div className="mb-0.5 flex justify-between text-[10px] tabular-nums">
          <span className="text-slate-400">RPM</span>
          <span className="font-mono font-bold text-slate-100">
            {hud.rpm.toLocaleString()}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-sm bg-slate-800">
          <div
            className="h-full transition-all duration-100"
            style={{
              width: `${rpmPct}%`,
              backgroundColor: rpmPct < 25 ? '#EF4444' : accent,
            }}
          />
        </div>
      </div>

      {/* Burst & Special mini bars */}
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        <div>
          <div className="mb-0.5 flex justify-between text-[9px] tabular-nums">
            <span className="text-slate-400">버스트</span>
            <span className={hud.burst >= 70 ? 'font-bold text-rose-400' : 'text-slate-300'}>
              {hud.burst}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-sm bg-slate-800">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${hud.burst}%`,
                backgroundColor: hud.burst >= 70 ? '#EF4444' : '#F59E0B',
              }}
            />
          </div>
        </div>

        <div>
          <div className="mb-0.5 flex justify-between text-[9px] tabular-nums">
            <span className="text-slate-400">필살기</span>
            <span className={hud.special >= 100 ? 'font-bold text-amber-400' : 'text-slate-300'}>
              {hud.special}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-sm bg-slate-800">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${hud.special}%`,
                backgroundColor: hud.special >= 100 ? '#F59E0B' : '#A855F7',
              }}
            />
          </div>
        </div>
      </div>

      {/* Awakening Gauge (`각성 게이지`) */}
      <div className="mt-1.5">
        <div className="mb-0.5 flex justify-between text-[9px] tabular-nums">
          <span className={hud.isAwakened ? 'font-bold text-amber-300' : 'text-slate-400'}>
            {hud.isAwakened ? '각성 해방!' : '각성'}
          </span>
          <span className={hud.isAwakened ? 'font-bold text-amber-300' : 'text-slate-300'}>
            {hud.awakening ?? 0}%
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-sm bg-slate-800">
          <div
            className="h-full transition-all duration-100"
            style={{
              width: `${hud.awakening ?? 0}%`,
              backgroundColor: hud.isAwakened ? '#FDE047' : '#2DD4BF',
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function BattleArena({
  p1Bey,
  p2Bey,
  p1Launcher,
  p2Launcher,
  battleMode,
  difficulty,
  matchFormat,
  muted,
  onToggleMute,
  onMatchEnd,
  onOpenBeys,
}: BattleArenaProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattleEngine3D | null>(null);

  const targetScore =
    matchFormat === 'SINGLE' ? 1 : matchFormat === 'FIRST_TO_7' ? 7 : 4;

  const [hud, setHud] = useState<BattleHudSnapshot>({
    phase: 'SETUP',
    round: 1,
    p1Score: 0,
    p2Score: 0,
    targetScore,
    elapsedSec: 0,
    countdownLabel: '',
    p1: {
      rpm: 9000,
      maxRpm: 9000,
      burst: 0,
      special: 0,
      activeSpin: p1Bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT',
      mode: 'NORMAL',
      engineGearReady: p1Bey.abilities.includes('ENGINE_GEAR'),
      engineGearActive: false,
      xDashActive: false,
      isBurst: false,
      isOut: false,
    },
    p2: {
      rpm: 9000,
      maxRpm: 9000,
      burst: 0,
      special: 0,
      activeSpin: p2Bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT',
      mode: 'NORMAL',
      engineGearReady: p2Bey.abilities.includes('ENGINE_GEAR'),
      engineGearActive: false,
      xDashActive: false,
      isBurst: false,
      isOut: false,
    },
    lastResult: null,
    cutIn: null,
    matchWinner: null,
  });

  const [cameraMode, setCameraMode] = useState<CameraMode>('DYNAMIC');
  const [dockOpen, setDockOpen] = useState(true);
  const [callout, setCallout] = useState<{id: number; text: string; color: string} | null>(null);
  const calloutTimerRef = useRef<number>(0);

  const [combo, setCombo] = useState(0);
  const [comicPops, setComicPops] = useState<
    Array<{id: number; text: string; xPct: number; yPct: number; color: string; scale: number}>
  >([]);
  const speedLinesRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const chromaRef = useRef<HTMLDivElement | null>(null);
  const blackoutRef = useRef<HTMLDivElement | null>(null);
  const [cutInArtUrl, setCutInArtUrl] = useState<string>('');
  const [cutInOppArtUrl, setCutInOppArtUrl] = useState<string>('');

  const [launchAngle, setLaunchAngle] = useState<number>(180);
  const [p1SpinChoice, setP1SpinChoice] = useState<ActiveSpin>(
    p1Bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT'
  );
  const [powerCursor, setPowerCursor] = useState<number>(0.5);
  const powerCursorRef = useRef<number>(0.5);
  const powerDirRef = useRef<number>(1);

  const onMatchEndRef = useRef(onMatchEnd);
  onMatchEndRef.current = onMatchEnd;

  useEffect(() => {
    soundEngine.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    setP1SpinChoice(p1Bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT');
  }, [p1Bey]);

  // Mount Three.js 3D Engine ONCE in isolated ref container
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new BattleEngine3D(
      el,
      p1Bey,
      p2Bey,
      p1Launcher,
      p2Launcher,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onRoundEnd: () => {},
        onMatchEnd: (w, s1, s2, fins) => onMatchEndRef.current(w, s1, s2, fins),
        onCallout: (text, color) => {
          setCallout({id: Date.now() + Math.random(), text, color});
          window.clearTimeout(calloutTimerRef.current);
          calloutTimerRef.current = window.setTimeout(() => setCallout(null), 1000);
        },
        onComicPop: (text, xPct, yPct, color, scale = 1) => {
          const id = Date.now() + Math.random();
          setComicPops((prev) => [...prev.slice(-4), {id, text, xPct, yPct, color, scale}]);
          window.setTimeout(() => {
            setComicPops((prev) => prev.filter((p) => p.id !== id));
          }, 700);
        },
        onScreenFx: (flash, speedLines, color, chroma, blackout) => {
          if (speedLinesRef.current) {
            speedLinesRef.current.style.opacity = String(Math.min(0.84, speedLines * 0.8));
          }
          if (flashRef.current) {
            flashRef.current.style.opacity = String(Math.min(0.3, flash * 0.32));
            flashRef.current.style.background = `radial-gradient(circle at center, #FFFFFF 0%, ${color} 68%, transparent 100%)`;
          }
          if (chromaRef.current) {
            chromaRef.current.style.opacity = String(Math.min(0.45, chroma));
          }
          if (blackoutRef.current) {
            blackoutRef.current.style.opacity = String(Math.min(0.65, blackout));
          }
        },
        onCombo: (c) => setCombo(c),
      }
    );
    engine.updateConfig({
      p1Bey,
      p2Bey,
      p1Launcher,
      p2Launcher,
      mode: battleMode,
      difficulty,
      targetScore,
      p1SpinChoice: p1Bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT',
    });
    engine.start();
    engineRef.current = engine;

    return () => {
      window.clearTimeout(calloutTimerRef.current);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Update engine configuration cleanly without tearing down WebGL context
  useEffect(() => {
    engineRef.current?.updateConfig({
      p1Bey,
      p2Bey,
      p1Launcher,
      p2Launcher,
      mode: battleMode,
      difficulty,
      targetScore,
      p1SpinChoice,
    });
  }, [p1Bey, p2Bey, p1Launcher, p2Launcher, battleMode, difficulty, targetScore, p1SpinChoice]);

  useEffect(() => {
    engineRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    if (!hud.cutIn) {
      setCutInArtUrl('');
      setCutInOppArtUrl('');
      return;
    }
    const bey = hud.cutIn.side === 0 ? p1Bey : p2Bey;
    const opp = hud.cutIn.side === 0 ? p2Bey : p1Bey;
    setCutInArtUrl(createBitBeastTexture(bey).toDataURL());
    setCutInOppArtUrl(createBitBeastTexture(opp).toDataURL());
  }, [hud.cutIn?.timestamp, p1Bey, p2Bey]);

  // Oscillate launch power gauge during SETUP
  useEffect(() => {
    if (hud.phase !== 'SETUP') return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      let next = powerCursorRef.current + powerDirRef.current * dt * 1.15;
      if (next >= 1) {
        next = 1;
        powerDirRef.current = -1;
      } else if (next <= 0) {
        next = 0;
        powerDirRef.current = 1;
      }
      powerCursorRef.current = next;
      setPowerCursor(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [hud.phase]);

  useEffect(() => {
    if (engineRef.current && hud.phase === 'SETUP') {
      engineRef.current.setP1Launch({
        angleDeg: launchAngle,
        power: 0.9,
        spinChoice: p1SpinChoice,
      });
    }
  }, [launchAngle, p1SpinChoice, hud.phase]);

  const handleLaunch = () => {
    if (!engineRef.current || hud.phase !== 'SETUP') return;
    const cursor = powerCursorRef.current;
    const dist = Math.abs(cursor - 0.86);
    const power = dist <= 0.09 ? 1.12 : dist <= 0.2 ? 0.96 : 0.72 + cursor * 0.22;
    engineRef.current.launchRound({
      angleDeg: launchAngle,
      power,
      spinChoice: p1SpinChoice,
    });
  };

  const handleCycleCamera = () => {
    setCameraMode((curr) => {
      const idx = CAM_MODES.findIndex((m) => m.id === curr);
      return CAM_MODES[(idx + 1) % CAM_MODES.length].id;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (document.activeElement?.tagName !== 'INPUT') {
          e.preventDefault();
        }
      }
      engineRef.current?.setKey(e.code, true);
      if (e.repeat) return;

      if (e.code === 'Space') {
        if (hud.phase === 'SETUP') handleLaunch();
        else if (hud.phase === 'FIGHTING') engineRef.current?.triggerSpecial(0);
        else if (hud.phase === 'ROUND_END') engineRef.current?.prepareNextRound(p1SpinChoice);
      } else if (e.code === 'KeyM') {
        engineRef.current?.triggerModeChange(0);
      } else if (e.code === 'KeyE') {
        engineRef.current?.triggerEngineGear(0);
      } else if (e.code === 'KeyQ') {
        engineRef.current?.triggerSummon(0);
      } else if (e.code === 'KeyR') {
        engineRef.current?.triggerUltimate(0);
      } else if (e.code === 'KeyC') {
        handleCycleCamera();
      } else if (e.code === 'KeyH') {
        setDockOpen((o) => !o);
      } else if (e.code === 'Digit1') {
        setCameraMode('DYNAMIC');
      } else if (e.code === 'Digit2') {
        setCameraMode('ACTION');
      } else if (e.code === 'Digit3') {
        setCameraMode('TOPDOWN');
      } else if (e.code === 'Digit4') {
        setCameraMode('FREE');
      } else if (battleMode === 'LOCAL_2P' && e.code === 'Enter') {
        engineRef.current?.triggerSpecial(1);
      } else if (battleMode === 'LOCAL_2P' && e.code === 'KeyN') {
        engineRef.current?.triggerModeChange(1);
      } else if (battleMode === 'LOCAL_2P' && e.code === 'KeyO') {
        engineRef.current?.triggerEngineGear(1);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => engineRef.current?.setKey(e.code, false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [hud.phase, launchAngle, p1SpinChoice, battleMode]);

  const handleRematch = () => {
    engineRef.current?.resetMatch(
      p1Bey,
      p2Bey,
      p1Launcher,
      p2Launcher,
      p1SpinChoice,
      p2Bey.spin === 'LEFT' ? 'LEFT' : 'RIGHT'
    );
  };

  const handleNextRound = () => {
    engineRef.current?.prepareNextRound(p1SpinChoice);
  };

  const lastRes: RoundResult | null = hud.lastResult;
  const finishMeta = lastRes ? FINISH_LABELS[lastRes.finishType] : null;
  const isSweetSpot = Math.abs(powerCursor - 0.86) <= 0.09;
  const canModeChange =
    p1Bey.abilities.includes('MODE_CHANGE') || p1Bey.abilities.includes('DUAL_SPIN');

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#090F1D]">
      {/* Dedicated Full-Viewport 3D WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Manga Radial Speed Lines Overlay (60fps ref-driven, zero React lag) */}
      <div
        ref={speedLinesRef}
        className="anime-speed-lines pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-75"
      />

      {/* Anime Impact Flash Frame Overlay */}
      <div
        ref={flashRef}
        className="pointer-events-none absolute inset-0 z-10 opacity-0"
      />

      {/* Chromatic Aberration Edge Pulse (`색수차`/`화면 왜곡`) */}
      <div
        ref={chromaRef}
        className="chroma-pulse pointer-events-none absolute inset-0 z-10 opacity-0"
      />

      {/* Blackout Dramatic Transition Overlay (`검은 화면 전환`) */}
      <div
        ref={blackoutRef}
        className="pointer-events-none absolute inset-0 z-10 bg-black opacity-0"
      />

      {/* 3D-to-2D Projected Comic Onomatopoeia Popups */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {comicPops.map((p) => (
          <div
            key={p.id}
            className="animate-comic-pop absolute whitespace-nowrap font-display font-extrabold tracking-tight comic-text-stroke"
            style={{
              left: `${p.xPct}%`,
              top: `${p.yPct}%`,
              color: p.color,
              fontSize: `${Math.round(30 * p.scale)}px`,
            }}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* Clash Combo Counter Badge */}
      {combo >= 2 && hud.phase === 'FIGHTING' && (
        <div
          key={combo}
          className="animate-finish-pop pointer-events-none absolute right-4 top-[30%] z-20 text-right sm:right-7"
        >
          <p className="font-display text-4xl font-extrabold italic leading-none text-amber-400 comic-text-stroke sm:text-5xl">
            {combo} HIT
          </p>
          <p className="text-xs font-bold tracking-wider text-slate-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
            연속 격돌
          </p>
        </div>
      )}

      {/* Top Floating Corner HUD (No backdrop-blur over WebGL, zero sidebars!) */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex items-start justify-between gap-2 px-3 sm:px-5">
        <CompactCornerHud side={0} bey={p1Bey} hud={hud.p1} />

        {/* Center Minimal Score Pill */}
        <div
          className="pointer-events-auto flex flex-col items-center rounded-xl border border-slate-700/80 px-3.5 py-2 sm:px-5"
          style={{backgroundColor: 'rgba(11, 17, 32, 0.84)'}}
        >
          <div className="flex items-center gap-3 font-display leading-none">
            <span className="text-2xl font-extrabold text-sky-400 tabular-nums sm:text-3xl">
              {hud.p1Score}
            </span>
            <span className="text-xs font-sans font-bold text-slate-400">
              R{hud.round}
            </span>
            <span className="text-2xl font-extrabold text-rose-400 tabular-nums sm:text-3xl">
              {hud.p2Score}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400 tabular-nums">
            <span>{targetScore}점 선취</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{hud.elapsedSec.toFixed(1)}s</span>
            {getElementAdvantage(getBeyElement(p1Bey), getBeyElement(p2Bey)).label && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold">
                  {getElementAdvantage(getBeyElement(p1Bey), getBeyElement(p2Bey)).label}
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? '소리 켜기' : '소리 끄기'}
              className="ml-1 text-slate-300 hover:text-amber-400 cursor-pointer"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleRematch}
              aria-label="경기 초기화"
              className="text-slate-300 hover:text-amber-400 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        <CompactCornerHud side={1} bey={p2Bey} hud={hud.p2} />
      </div>

      {/* Countdown Dramatic Pop */}
      {hud.phase === 'COUNTDOWN' && hud.countdownLabel && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <span
            key={hud.countdownLabel}
            className="animate-countdown-pop font-display text-8xl font-extrabold tracking-tight text-amber-400 drop-shadow-[0_8px_32px_rgba(0,0,0,0.95)] sm:text-9xl"
          >
            {hud.countdownLabel}
          </span>
        </div>
      )}

      {/* Action Callout Toast */}
      {callout && (
        <div
          key={callout.id}
          className="pointer-events-none absolute left-1/2 top-[22%] z-20 -translate-x-1/2"
        >
          <p
            className="animate-finish-pop font-display text-2xl font-extrabold tracking-tight comic-text-stroke sm:text-3xl"
            style={{color: callout.color}}
          >
            {callout.text}
          </p>
        </div>
      )}

      {/* Enhanced Anime Special / Split-Screen Cut-In Banner */}
      {hud.cutIn && (
        <div
          key={hud.cutIn.timestamp}
          className="pointer-events-none absolute inset-x-0 top-1/2 z-30 -translate-y-1/2 overflow-hidden"
        >
          <div
            className="animate-cut-in relative mx-auto flex w-[94%] max-w-3xl items-center justify-center gap-4 border-y-4 px-6 py-4 shadow-2xl"
            style={{
              backgroundColor: 'rgba(8, 12, 24, 0.95)',
              borderColor: hud.cutIn.color,
            }}
          >
            {cutInArtUrl && (
              <img
                src={cutInArtUrl}
                alt=""
                className="h-20 w-20 shrink-0 object-contain drop-shadow-[0_0_24px_rgba(255,255,255,0.85)] sm:h-24 sm:w-24"
              />
            )}
            <div className="text-center">
              <p className="text-xs font-bold tracking-wider text-slate-300">
                {hud.cutIn.subtitle}
              </p>
              <p
                className="mt-0.5 font-display text-3xl font-extrabold italic tracking-tight comic-text-stroke sm:text-5xl"
                style={{color: hud.cutIn.color}}
              >
                {hud.cutIn.title}
              </p>
            </div>
            {hud.cutIn.mode === 'SPLIT' && cutInOppArtUrl && (
              <img
                src={cutInOppArtUrl}
                alt=""
                className="h-20 w-20 shrink-0 object-contain opacity-85 drop-shadow-[0_0_20px_rgba(244,63,94,0.8)] sm:h-24 sm:w-24"
              />
            )}
          </div>
        </div>
      )}

      {/* Round / Match Result Modal */}
      {(hud.phase === 'ROUND_END' || hud.phase === 'MATCH_END') &&
        lastRes &&
        finishMeta && (
          <div
            className="absolute inset-0 z-30 flex items-center justify-center p-4"
            style={{backgroundColor: 'rgba(6, 10, 20, 0.6)'}}
          >
            <div
              className="animate-finish-pop w-full max-w-xs rounded-xl border border-slate-700 p-5 text-center shadow-2xl"
              style={{backgroundColor: 'rgba(17, 25, 43, 0.96)'}}
            >
              <p
                className="text-xs font-bold tracking-wider"
                style={{color: finishMeta.color}}
              >
                {finishMeta.label}
                {lastRes.pointsAwarded > 0 ? ` · +${lastRes.pointsAwarded}점` : ''}
              </p>
              <h3 className="mt-1.5 text-xl font-extrabold text-slate-50">
                {hud.phase === 'MATCH_END'
                  ? hud.matchWinner === 0
                    ? `${p1Bey.name} 최종 승리`
                    : `${p2Bey.name} 최종 승리`
                  : lastRes.winnerSide === 0
                    ? `${p1Bey.name} 승리`
                    : lastRes.winnerSide === 1
                      ? `${p2Bey.name} 승리`
                      : '무승부'}
              </h3>
              <p className="mt-1 text-xs text-slate-400">{finishMeta.desc}</p>

              <div className="mt-3 flex justify-center gap-5 border-y border-slate-800 py-2.5 text-xs tabular-nums">
                <div>
                  <p className="text-[10px] text-slate-500">P1</p>
                  <p className="font-mono font-bold text-sky-400">
                    {lastRes.p1Rpm.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">시간</p>
                  <p className="font-mono font-bold text-slate-200">
                    {lastRes.durationSec}초
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500">상대</p>
                  <p className="font-mono font-bold text-rose-400">
                    {lastRes.p2Rpm.toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2">
                {hud.phase === 'ROUND_END' ? (
                  <button
                    type="button"
                    onClick={handleNextRound}
                    className="h-10 w-full rounded-md bg-amber-500 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
                  >
                    다음 라운드 (Space)
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleRematch}
                      className="h-10 w-full rounded-md bg-amber-500 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      다시 대결하기
                    </button>
                    <button
                      type="button"
                      onClick={onOpenBeys}
                      className="h-9 w-full rounded-md border border-slate-700 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
                    >
                      다른 팽이 선택
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className={`absolute bottom-3 left-1/2 z-20 w-[min(920px,95vw)] -translate-x-1/2 transition-transform duration-200 ${
          dockOpen ? 'translate-y-0' : 'translate-y-[calc(100%-26px)]'
        }`}
      >
        {/* Collapse Toggle Tab */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockOpen((o) => !o)}
            className="inline-flex h-[26px] items-center gap-1 rounded-t-lg border border-b-0 border-slate-700/80 px-3 text-[11px] font-medium text-slate-300 hover:text-amber-400 cursor-pointer"
            style={{backgroundColor: 'rgba(11, 17, 32, 0.88)'}}
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> 컨트롤 숨기기 (H)
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> 컨트롤 열기 (H)
              </>
            )}
          </button>
        </div>

        <div
          className="flex flex-col gap-2 rounded-xl border border-slate-700/80 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
          style={{backgroundColor: 'rgba(11, 17, 32, 0.90)'}}
        >
          {/* Left: Camera Mode Switcher */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Camera className="h-3.5 w-3.5 text-slate-400 hidden sm:block" />
            <div className="flex items-center gap-0.5 rounded-md bg-slate-900/90 p-0.5">
              {CAM_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCameraMode(m.id)}
                  className={`h-7 rounded px-2 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    cameraMode === m.id
                      ? 'bg-slate-700 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Center / Right: Phase-Specific Action Controls */}
          {hud.phase === 'SETUP' ? (
            <div className="flex flex-1 flex-wrap items-center justify-end gap-2.5">
              <div className="flex min-w-[140px] flex-1 items-center gap-2 max-w-[200px]">
                <span className="text-[10px] text-slate-400 shrink-0">파워</span>
                <div className="relative h-4 flex-1 overflow-hidden rounded border border-slate-700 bg-slate-950">
                  <div
                    className="absolute inset-y-0 border-x border-amber-400 bg-amber-500/35"
                    style={{left: '77%', width: '18%'}}
                  />
                  <div
                    className="absolute inset-y-0 w-1.5 -translate-x-1/2"
                    style={{
                      left: `${powerCursor * 100}%`,
                      backgroundColor: isSweetSpot ? '#FACC15' : '#38BDF8',
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400">각도</span>
                <input
                  type="range"
                  min={0}
                  max={359}
                  value={launchAngle}
                  onChange={(e) => setLaunchAngle(Number(e.target.value))}
                  className="h-1.5 w-20 cursor-pointer accent-amber-500"
                />
              </div>

              {p1Bey.spin === 'DUAL' && (
                <button
                  type="button"
                  onClick={() =>
                    setP1SpinChoice((s) => (s === 'RIGHT' ? 'LEFT' : 'RIGHT'))
                  }
                  className="h-8 rounded border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-semibold text-sky-300 cursor-pointer whitespace-nowrap"
                >
                  {p1SpinChoice === 'LEFT' ? '좌회전' : '우회전'}
                </button>
              )}

              <button
                type="button"
                onClick={handleLaunch}
                className="h-9 rounded-md bg-amber-500 px-5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
              >
                고 슛! (Space)
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <span className="hidden text-[11px] text-slate-400 xl:inline">
                {cameraMode === 'FREE'
                  ? '드래그 회전 · 휠 줌'
                  : 'WASD·방향키 이동 · C 카메라 전환'}
              </span>

              {battleMode !== 'AUTO' && (
                <>
                  {canModeChange && (
                    <button
                      type="button"
                      disabled={hud.phase !== 'FIGHTING'}
                      onClick={() => engineRef.current?.triggerModeChange(0)}
                      className={`h-8 rounded border px-2.5 text-[11px] font-semibold whitespace-nowrap ${
                        hud.phase === 'FIGHTING'
                          ? 'border-teal-500/60 bg-teal-500/15 text-teal-300 hover:bg-teal-500/25 cursor-pointer'
                          : 'border-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      모드 (M)
                    </button>
                  )}

                  {p1Bey.abilities.includes('ENGINE_GEAR') && (
                    <button
                      type="button"
                      disabled={hud.phase !== 'FIGHTING' || !hud.p1.engineGearReady}
                      onClick={() => engineRef.current?.triggerEngineGear(0)}
                      className={`h-8 rounded border px-2.5 text-[11px] font-semibold whitespace-nowrap ${
                        hud.phase === 'FIGHTING' && hud.p1.engineGearReady
                          ? 'border-amber-500/60 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 cursor-pointer'
                          : 'border-slate-800 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      기어 (E)
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={hud.phase !== 'FIGHTING'}
                    onClick={() => engineRef.current?.triggerSummon(0)}
                    className={`h-8 rounded border px-2.5 text-[11px] font-semibold whitespace-nowrap ${
                      hud.phase === 'FIGHTING'
                        ? 'border-sky-500/60 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 cursor-pointer'
                        : 'border-slate-800 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    소환 (Q)
                  </button>

                  {hud.p1.isAwakened && hud.p1.special >= 100 && (
                    <button
                      type="button"
                      disabled={hud.phase !== 'FIGHTING'}
                      onClick={() => engineRef.current?.triggerUltimate(0)}
                      className="h-8 rounded bg-rose-500 px-3 text-xs font-extrabold text-white hover:bg-rose-400 whitespace-nowrap cursor-pointer"
                    >
                      궁극기 (R)
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={hud.phase !== 'FIGHTING' || hud.p1.special < 100}
                    onClick={() => engineRef.current?.triggerSpecial(0)}
                    className={`inline-flex h-8 items-center gap-1 rounded px-3.5 text-xs font-extrabold whitespace-nowrap ${
                      hud.phase === 'FIGHTING' && hud.p1.special >= 100
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    필살기 {hud.p1.special >= 100 ? '(Space)' : `${hud.p1.special}%`}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
