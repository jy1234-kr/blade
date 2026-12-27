import {Trash2} from 'lucide-react';
import {BEYBLADES} from '../data/beyblades';
import type {FinishType, PlayerProgress} from '../types/game';
import {BeyPreview} from './BeyPreview';

interface RecordsViewProps {
  progress: PlayerProgress;
  onResetRecords: () => void;
}

const FINISH_NAME: Record<Exclude<FinishType, 'DRAW'>, string> = {
  SPIN: '스핀 피니시',
  OVER: '오버 피니시',
  BURST: '버스트 피니시',
  XTREME: '익스트림 피니시',
};

export function RecordsView({progress, onResetRecords}: RecordsViewProps) {
  const totalMatches = progress.wins + progress.losses + progress.draws;
  const winRate =
    totalMatches > 0 ? Math.round((progress.wins / totalMatches) * 100) : 0;

  const topBeys = Object.entries(progress.beyWins)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([id, wins]) => ({
      bey: BEYBLADES.find((b) => b.id === id),
      wins,
    }))
    .filter((entry): entry is {bey: (typeof BEYBLADES)[number]; wins: number} =>
      Boolean(entry.bey)
    );

  return (
    <main className="mx-auto flex h-full w-full max-w-[1440px] flex-col gap-4 overflow-hidden px-4 py-4 sm:px-6">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-lg font-bold text-slate-50">전적 기록</h1>
          <span className="text-xs text-slate-400">
            브라우저 자동 저장
          </span>
        </div>

        <button
          type="button"
          onClick={onResetRecords}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-700 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/60 hover:text-rose-300 whitespace-nowrap cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          기록 초기화
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#11192B] p-4">
          <p className="text-xs text-slate-400">총 전적</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-50 tabular-nums">
            {progress.wins}승 {progress.losses}패
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#11192B] p-4">
          <p className="text-xs text-slate-400">승률</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-400 tabular-nums">
            {winRate}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#11192B] p-4">
          <p className="text-xs text-slate-400">현재 연승</p>
          <p className="mt-1 font-display text-2xl font-bold text-sky-400 tabular-nums">
            {progress.currentStreak}연승
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#11192B] p-4">
          <p className="text-xs text-slate-400">최고 연승</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-400 tabular-nums">
            {progress.bestStreak}연승
          </p>
        </div>
      </div>

      {/* Finish Breakdown + Top Beys */}
      <div className="grid shrink-0 grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-800 bg-[#11192B] p-4">
          <h2 className="border-b border-slate-800 pb-2 text-sm font-bold text-slate-100">
            피니시 유형별 달성
          </h2>
          <div className="mt-3 space-y-2">
            {(['SPIN', 'OVER', 'BURST', 'XTREME'] as const).map((key) => {
              const count = progress.finishCounts[key] ?? 0;
              const max = Math.max(
                1,
                progress.finishCounts.SPIN,
                progress.finishCounts.OVER,
                progress.finishCounts.BURST,
                progress.finishCounts.XTREME
              );
              const color =
                key === 'XTREME'
                  ? '#38BDF8'
                  : key === 'BURST'
                    ? '#EF4444'
                    : key === 'OVER'
                      ? '#FB7185'
                      : '#EAB308';
              return (
                <div key={key} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-xs text-slate-300">
                    {FINISH_NAME[key]}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-sm bg-slate-800">
                    <div
                      className="h-full"
                      style={{width: `${(count / max) * 100}%`, backgroundColor: color}}
                    />
                  </div>
                  <span className="w-9 shrink-0 text-right font-mono text-xs text-slate-200 tabular-nums">
                    {count}회
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#11192B] p-4">
          <h2 className="border-b border-slate-800 pb-2 text-sm font-bold text-slate-100">
            최다 승리 팽이
          </h2>
          {topBeys.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-500">
              아직 승리 기록이 없습니다.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {topBeys.map(({bey, wins}) => (
                <div
                  key={bey.id}
                  className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0B1120] p-2"
                >
                  <BeyPreview bey={bey} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-slate-100">{bey.name}</p>
                    <p className="font-mono text-[11px] text-amber-400 tabular-nums">{wins}승</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Match History Table (internal scroll only) */}
      <section className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#11192B] p-4">
        <h2 className="shrink-0 border-b border-slate-800 pb-2 text-sm font-bold text-slate-100">
          최근 대전 내역
        </h2>
        <div className="mt-2 flex-1 min-h-0 overflow-y-auto">
        {progress.history.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            기록된 대전 내역이 없습니다.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 font-medium">일시</th>
                  <th className="py-2.5 font-medium">플레이어 1</th>
                  <th className="py-2.5 font-medium">상대</th>
                  <th className="py-2.5 font-medium text-center">점수</th>
                  <th className="py-2.5 font-medium text-right">결과</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {progress.history.map((m) => (
                  <tr key={m.id} className="text-slate-300">
                    <td className="py-3 text-slate-500 tabular-nums">
                      {new Date(m.timestamp).toLocaleDateString('ko-KR', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 font-semibold text-slate-100">{m.p1BeyName}</td>
                    <td className="py-3 text-slate-300">{m.p2BeyName}</td>
                    <td className="py-3 text-center font-mono tabular-nums">
                      {m.p1Score} : {m.p2Score}
                    </td>
                    <td
                      className={`py-3 text-right font-bold ${
                        m.mode === 'AUTO'
                          ? 'text-slate-400'
                          : m.winnerSide === 0
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {m.mode === 'AUTO'
                        ? '관전 종료'
                        : m.winnerSide === 0
                          ? '승리'
                          : '패배'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </section>
    </main>
  );
}
