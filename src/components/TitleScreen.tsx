import {Check, Copy, LogOut, Shuffle, Swords, Users, Wifi} from 'lucide-react';
import {useState} from 'react';
import {GENERATION_META, SPIN_LABEL, TYPE_META} from '../data/abilities';
import {BEYBLADES} from '../data/beyblades';
import type {
  BattleMode,
  BeybladeData,
  CpuDifficulty,
  LauncherData,
  MatchFormat,
} from '../types/game';
import {p2pClient, type P2PLobbyState} from '../utils/p2pClient';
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
  p2pState: P2PLobbyState;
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
  {id: 'ONLINE_P2P', label: '온라인 P2P'},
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
  p2pState,
  onChangeMode,
  onChangeDifficulty,
  onChangeFormat,
  onRandomizeMatchup,
  onStartBattle,
  onOpenBeys,
  onOpenLaunchers,
}: TitleScreenProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const copyRoomCode = () => {
    if (!p2pState.roomCode) return;
    const text = p2pState.roomCode;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore clipboard fallback failure
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const isOnline = battleMode === 'ONLINE_P2P';
  const opponentLabel = isOnline
    ? p2pState.peerConnected
      ? p2pState.role === 'host'
        ? '상대 게스트'
        : '방장 (호스트)'
      : '상대 대기 중'
    : battleMode === 'LOCAL_2P'
      ? '플레이어 2'
      : '상대 CPU';

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0B1120]">
      {/* Full-bleed stadium background image */}
      <img
        src={HERO_IMAGE}
        alt="금속 스타디움에서 격돌하는 두 팽이"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
        }}
      />
      <div className="anime-halftone pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0B1120]/85 via-[#0B1120]/60 to-[#0B1120]/95" />

      {/* Centered Zero-Scroll Game Cabinet Layout */}
      <div className="relative z-10 mx-auto flex h-full max-w-[1280px] flex-col items-center justify-between px-4 py-3 sm:px-6 sm:py-5">
        {/* Top Title */}
        <div className="text-center">
          <p className="inline-block bg-amber-400 px-3 py-0.5 text-[11px] font-extrabold tracking-wider text-[#050811] anime-panel">
            폭전슛 · 메탈 파이트 · 버스트 · 베이블레이드 X
          </p>
          <h1 className="mt-2 text-balance font-display text-3xl font-extrabold italic tracking-tight text-slate-50 comic-text-stroke sm:text-5xl lg:text-6xl">
            베이블레이드 배틀 아레나
          </h1>
          <p className="mt-1 text-xs font-bold text-slate-300 tabular-nums sm:text-sm">
            팽이 {BEYBLADES.length}종 · 발사기 23종 · 특수 능력 12종 · 전적 {wins}승 {losses}패
          </p>
        </div>

        {/* Center Live Matchup Face-Off */}
        <div className="flex w-full max-w-4xl flex-1 flex-col items-center justify-center min-h-0 py-2">
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-8">
            {/* P1 / Own Bey */}
            <button
              type="button"
              onClick={onOpenBeys}
              className="anime-panel group flex flex-col items-center rounded-xl bg-[#0D1527]/92 px-3 py-3 text-center transition-colors hover:bg-[#13203A] sm:px-6 sm:py-4 cursor-pointer"
            >
              <span className="rounded bg-sky-500 px-2 py-0.5 text-[10px] font-extrabold text-[#050811]">
                {isOnline ? '내 팽이' : '플레이어 1'}
              </span>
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
              <p className="mt-0.5 text-[11px] font-medium text-slate-300 sm:text-xs">
                {GENERATION_META[p1Bey.generation].shortLabel} · {TYPE_META[p1Bey.type].label} · {SPIN_LABEL[p1Bey.spin]}
              </p>
              <p className="mt-0.5 hidden truncate text-[11px] text-slate-400 sm:block">
                {p1Launcher.name}
              </p>
            </button>

            <div className="flex flex-col items-center gap-2">
              <span className="font-display text-3xl font-extrabold italic text-amber-400 comic-text-stroke sm:text-5xl">
                VS
              </span>
              {!isOnline && (
                <button
                  type="button"
                  onClick={onRandomizeMatchup}
                  title="무작위 매치"
                  className="anime-btn inline-flex h-8 items-center gap-1 rounded-md bg-slate-800 px-2.5 text-[11px] font-bold text-slate-100 hover:bg-amber-400 hover:text-[#050811] whitespace-nowrap cursor-pointer"
                >
                  <Shuffle className="h-3 w-3" />
                  랜덤
                </button>
              )}
            </div>

            {/* P2 / CPU / Peer */}
            <button
              type="button"
              onClick={onOpenBeys}
              className="anime-panel group flex flex-col items-center rounded-xl bg-[#0D1527]/92 px-3 py-3 text-center transition-colors hover:bg-[#1C142B] sm:px-6 sm:py-4 cursor-pointer"
            >
              <span className="rounded bg-rose-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
                {opponentLabel}
              </span>
              <BeyPreview
                bey={p2Bey}
                size={96}
                spin={!isOnline || p2pState.peerConnected}
                highlightColor="#F43F5E"
                className="my-2 hidden sm:block"
              />
              <BeyPreview
                bey={p2Bey}
                size={68}
                spin={!isOnline || p2pState.peerConnected}
                highlightColor="#F43F5E"
                className="my-1.5 sm:hidden"
              />
              <p className="max-w-full truncate text-sm font-extrabold text-slate-50 sm:text-lg">
                {isOnline && !p2pState.peerConnected ? '참가 대기 중...' : p2Bey.name}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-300 sm:text-xs">
                {isOnline && !p2pState.peerConnected
                  ? '방 코드를 공유해 주세요'
                  : `${GENERATION_META[p2Bey.generation].shortLabel} · ${TYPE_META[p2Bey.type].label} · ${SPIN_LABEL[p2Bey.spin]}`}
              </p>
              <p className="mt-0.5 hidden truncate text-[11px] text-slate-400 sm:block">
                {isOnline && !p2pState.peerConnected ? '-' : p2Launcher.name}
              </p>
            </button>
          </div>
        </div>

        {/* Bottom Compact Mode Bar & P2P Lobby */}
        <div className="anime-panel w-full max-w-4xl rounded-xl bg-[#0D1527]/95 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <div className="flex items-center gap-1 rounded-md border-2 border-[#050811] bg-[#0B1120] p-1">
              {MODE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeMode(opt.id)}
                  className={`h-8 rounded px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                    battleMode === opt.id
                      ? 'bg-amber-400 text-[#050811]'
                      : 'text-slate-300 hover:text-amber-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {battleMode === 'CPU' && (
              <div className="flex items-center gap-1 rounded-md border-2 border-[#050811] bg-[#0B1120] p-1">
                {DIFF_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeDifficulty(opt.id)}
                    className={`h-8 rounded px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                      difficulty === opt.id
                        ? 'bg-sky-400 text-[#050811]'
                        : 'text-slate-300 hover:text-sky-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 rounded-md border-2 border-[#050811] bg-[#0B1120] p-1">
              {FORMAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isOnline && p2pState.role === 'guest'}
                  onClick={() => onChangeFormat(opt.id)}
                  className={`h-8 rounded px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                    matchFormat === opt.id
                      ? 'bg-rose-500 text-white'
                      : 'text-slate-300 hover:text-rose-300'
                  } ${isOnline && p2pState.role === 'guest' ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {isOnline ? (
            <div className="mt-3 rounded-lg border-2 border-[#050811] bg-[#080E1B] px-3 py-2.5">
              {!p2pState.roomCode ? (
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => p2pClient.createRoom(p1Bey.id, p1Launcher.id, matchFormat)}
                    className="anime-btn inline-flex h-10 items-center gap-1.5 rounded-md bg-sky-400 px-5 text-xs font-extrabold text-[#050811] hover:bg-sky-300 whitespace-nowrap cursor-pointer"
                  >
                    <Wifi className="h-3.5 w-3.5" />
                    방 만들기
                  </button>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (joinCode.trim().length < 4) return;
                      p2pClient.joinRoom(joinCode, p1Bey.id, p1Launcher.id);
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      maxLength={4}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="방 코드 4자리"
                      aria-label="방 코드 입력"
                      className="h-10 w-32 rounded-md border-2 border-[#050811] bg-slate-900 px-3 text-center font-mono text-sm font-extrabold tracking-widest text-amber-300 placeholder:text-xs placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={joinCode.trim().length < 4}
                      className={`anime-btn h-10 rounded-md px-4 text-xs font-extrabold whitespace-nowrap ${
                        joinCode.trim().length >= 4
                          ? 'bg-amber-400 text-[#050811] hover:bg-amber-300 cursor-pointer'
                          : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      코드 참가
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={onOpenBeys}
                    className="anime-btn h-10 rounded-md bg-slate-800 px-3.5 text-xs font-bold text-slate-100 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                  >
                    팽이 변경
                  </button>
                  <button
                    type="button"
                    onClick={onOpenLaunchers}
                    className="anime-btn h-10 rounded-md bg-slate-800 px-3.5 text-xs font-bold text-slate-100 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
                  >
                    발사기
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <div className="flex items-center gap-2 rounded-md border-2 border-[#050811] bg-slate-900 px-3 py-1.5">
                    <span className="text-[11px] font-bold text-slate-400">방 코드</span>
                    <span className="font-mono text-lg font-extrabold tracking-widest text-amber-400">
                      {p2pState.roomCode}
                    </span>
                    <button
                      type="button"
                      onClick={copyRoomCode}
                      aria-label="방 코드 복사"
                      className="inline-flex h-7 items-center gap-1 rounded bg-slate-800 px-2 text-[11px] font-bold text-slate-200 hover:bg-amber-400 hover:text-[#050811] cursor-pointer"
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? '복사됨' : '복사'}
                    </button>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <Users className={`h-3.5 w-3.5 ${p2pState.peerConnected ? 'text-emerald-400' : 'text-amber-400'}`} />
                    {p2pState.peerConnected ? '상대 연결 완료!' : '상대 입장 대기 중...'}
                  </span>

                  {p2pState.role === 'host' ? (
                    <button
                      type="button"
                      disabled={!p2pState.peerConnected}
                      onClick={onStartBattle}
                      className={`anime-btn inline-flex h-10 items-center gap-1.5 rounded-md px-5 text-xs font-extrabold whitespace-nowrap ${
                        p2pState.peerConnected
                          ? 'bg-amber-400 text-[#050811] hover:bg-amber-300 cursor-pointer'
                          : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Swords className="h-4 w-4" />
                      배틀 시작
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-sky-300">
                      방장이 배틀을 시작하면 자동 입장합니다
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => p2pClient.leaveRoom()}
                    className="anime-btn inline-flex h-10 items-center gap-1 rounded-md bg-rose-600 px-3 text-xs font-extrabold text-white hover:bg-rose-500 whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    나가기
                  </button>
                </div>
              )}
              {p2pState.error && (
                <p className="mt-2 text-center text-xs font-bold text-rose-400">
                  {p2pState.error}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onStartBattle}
                className="anime-btn inline-flex h-11 min-w-[200px] items-center justify-center gap-2 rounded-md bg-amber-400 px-8 text-sm font-extrabold text-[#050811] hover:bg-amber-300 whitespace-nowrap cursor-pointer"
              >
                <Swords className="h-4 w-4" />
                바로 배틀 시작
              </button>
              <button
                type="button"
                onClick={onOpenBeys}
                className="anime-btn h-11 rounded-md bg-slate-800 px-4 text-xs font-extrabold text-slate-100 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
              >
                팽이 변경
              </button>
              <button
                type="button"
                onClick={onOpenLaunchers}
                className="anime-btn h-11 rounded-md bg-slate-800 px-4 text-xs font-extrabold text-slate-100 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
              >
                발사기 변경
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
