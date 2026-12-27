import {Shuffle, Swords} from 'lucide-react';
import {GENERATION_META, SPIN_LABEL, TYPE_META} from '../data/abilities';
import type {
  BattleMode,
  BeybladeData,
  CpuDifficulty,
  LauncherData,
  MatchFormat,
} from '../types/game';
import {BeyPreview} from './BeyPreview';

interface TitleScreenProps {
  p1Bey: BeybladeData;
  p2Bey: BeybladeData;
  p1Launcher: LauncherData;
  p2Launcher: LauncherData;
  battleMode: BattleMode;
  difficulty: CpuDifficulty;
  matchFormat: MatchFormat;
  wins: number;
  losses: number;
  onChangeMode: (mode: BattleMode) => void;
  onChangeDifficulty: (diff: CpuDifficulty) => void;
  onChangeFormat: (fmt: MatchFormat) => void;
  onRandomizeMatchup: () => void;
  onStartBattle: () => void;
  onOpenBeys: () => void;
  onOpenLaunchers: () => void;
}

const HERO_IMAGE = '/src/assets/images/stadium_arena_hero_1798387081399.jpg';

const MODE_OPTIONS: Array<{id: BattleMode; label: string}> = [
  {id: 'CPU', label: 'CPU 대전'},
  {id: 'LOCAL_2P', label: '2인 대전'},
  {id: 'AUTO', label: '자동 관전'},
];

const DIFF_OPTIONS: Array<{id: CpuDifficulty; label: string}> = [
  {id: 'EASY', label: '초급'},
  {id: 'NORMAL', label: '중급'},
  {id: 'HARD', label: '고수'},
  {id: 'MASTER', label: '마스터'},
];

const FORMAT_OPTIONS: Array<{id: MatchFormat; label: string}> = [
  {id: 'SINGLE', label: '단판'},
  {id: 'FIRST_TO_4', label: '4점 선취'},
  {id: 'FIRST_TO_7', label: '7점 선취'},
];

export function TitleScreen({
  p1Bey,
  p2Bey,
  p1Launcher,
  p2Launcher,
  battleMode,
  difficulty,
  matchFormat,
  wins,
  losses,
  onChangeMode,
  onChangeDifficulty,
  onChangeFormat,
  onRandomizeMatchup,
  onStartBattle,
  onOpenBeys,
  onOpenLaunchers,
}: TitleScreenProps) {
  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0B1120]">
      {/* Full-bleed stadium background image */}
      <img
        src={HERO_IMAGE}
        alt="금속 스타디움에서 격돌하는 두 팽이"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B1120]/85 via-[#0B1120]/65 to-[#0B1120]/95" />

      {/* Centered Zero-Scroll Game Cabinet Layout */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1280px] flex-col items-center justify-between px-4 py-4 sm:px-6 sm:py-6">
        {/* Top Title */}
        <div className="text-center">
          <p className="text-xs font-medium tracking-wider text-amber-400">
            폭전슛 · 메탈 파이트 · 버스트 · 베이블레이드 X
          </p>
          <h1 className="mt-1.5 text-balance text-2xl font-extrabold tracking-tight text-slate-50 sm:text-4xl lg:text-5xl">
            베이블레이드 배틀 아레나
          </h1>
          <p className="mt-1 text-xs text-slate-400 tabular-nums sm:text-sm">
            팽이 67종 · 발사기 23종 · 특수 능력 12종 · 전적 {wins}승 {losses}패
          </p>
        </div>

        {/* Center Live Matchup Face-Off */}
        <div className="flex w-full max-w-4xl flex-1 flex-col items-center justify-center min-h-0 py-2">
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-8">
            {/* P1 */}
            <button
              type="button"
              onClick={onOpenBeys}
              className="group flex flex-col items-center rounded-xl border border-slate-700/80 bg-[#0D1527]/80 px-3 py-3 text-center backdrop-blur-sm transition-colors hover:border-sky-400 sm:px-6 sm:py-5 cursor-pointer"
            >
              <span className="text-xs font-bold text-sky-400">플레이어 1</span>
              <BeyPreview
                bey={p1Bey}
                size={96}
                spin
                highlightColor="#38BDF8"
                className="my-2 hidden sm:block"
              />
              <BeyPreview
                bey={p1Bey}
                size={68}
                spin
                highlightColor="#38BDF8"
                className="my-1.5 sm:hidden"
              />
              <p className="max-w-full truncate text-sm font-extrabold text-slate-50 sm:text-lg">
                {p1Bey.name}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
                {GENERATION_META[p1Bey.generation].shortLabel} · {TYPE_META[p1Bey.type].label} · {SPIN_LABEL[p1Bey.spin]}
              </p>
              <p className="mt-0.5 hidden truncate text-[11px] text-slate-500 sm:block">
                {p1Launcher.name}
              </p>
            </button>

            <div className="flex flex-col items-center gap-2">
              <span className="font-display text-2xl font-extrabold text-amber-400 sm:text-4xl">
                VS
              </span>
              <button
                type="button"
                onClick={onRandomizeMatchup}
                title="무작위 매치"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-700 bg-[#0B1120]/90 px-2.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-amber-500 hover:text-amber-400 whitespace-nowrap cursor-pointer"
              >
                <Shuffle className="h-3 w-3" />
                랜덤
              </button>
            </div>

            {/* P2 / CPU */}
            <button
              type="button"
              onClick={onOpenBeys}
              className="group flex flex-col items-center rounded-xl border border-slate-700/80 bg-[#0D1527]/80 px-3 py-3 text-center backdrop-blur-sm transition-colors hover:border-rose-400 sm:px-6 sm:py-5 cursor-pointer"
            >
              <span className="text-xs font-bold text-rose-400">
                {battleMode === 'LOCAL_2P' ? '플레이어 2' : '상대 CPU'}
              </span>
              <BeyPreview
                bey={p2Bey}
                size={96}
                spin
                highlightColor="#F43F5E"
                className="my-2 hidden sm:block"
              />
              <BeyPreview
                bey={p2Bey}
                size={68}
                spin
                highlightColor="#F43F5E"
                className="my-1.5 sm:hidden"
              />
              <p className="max-w-full truncate text-sm font-extrabold text-slate-50 sm:text-lg">
                {p2Bey.name}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">
                {GENERATION_META[p2Bey.generation].shortLabel} · {TYPE_META[p2Bey.type].label} · {SPIN_LABEL[p2Bey.spin]}
              </p>
              <p className="mt-0.5 hidden truncate text-[11px] text-slate-500 sm:block">
                {p2Launcher.name}
              </p>
            </button>
          </div>
        </div>

        {/* Bottom Compact Mode Bar & Big Play Button */}
        <div className="w-full max-w-4xl rounded-xl border border-slate-800 bg-[#0D1527]/90 p-3 backdrop-blur-md sm:p-4">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="flex items-center gap-1 rounded-md bg-[#0B1120] p-1">
              {MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeMode(opt.id)}
                  className={`h-8 rounded px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    battleMode === opt.id
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-md bg-[#0B1120] p-1">
              {DIFF_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeDifficulty(opt.id)}
                  className={`h-8 rounded px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    difficulty === opt.id
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-md bg-[#0B1120] p-1">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFormat(opt.id)}
                  className={`h-8 rounded px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    matchFormat === opt.id
                      ? 'bg-slate-800 text-amber-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartBattle}
              className="inline-flex h-11 min-w-[200px] items-center justify-center gap-2 rounded-md bg-amber-500 px-8 text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
            >
              <Swords className="h-4 w-4" />
              바로 배틀 시작
            </button>
            <button
              type="button"
              onClick={onOpenBeys}
              className="h-11 rounded-md border border-slate-700 bg-slate-900/70 px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap cursor-pointer"
            >
              팽이 변경
            </button>
            <button
              type="button"
              onClick={onOpenLaunchers}
              className="h-11 rounded-md border border-slate-700 bg-slate-900/70 px-4 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap cursor-pointer"
            >
              발사기 변경
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
