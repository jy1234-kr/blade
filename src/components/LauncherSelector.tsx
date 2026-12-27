import {useState} from 'react';
import {GENERATION_META, SPIN_LABEL} from '../data/abilities';
import {evaluateLauncherSynergy, LAUNCHERS} from '../data/launchers';
import type {BeybladeData, Generation, LauncherData} from '../types/game';
import {BeyPreview} from './BeyPreview';

interface LauncherSelectorProps {
  p1Bey: BeybladeData;
  p2Bey: BeybladeData;
  p1LauncherId: string;
  p2LauncherId: string;
  onSelectP1Launcher: (id: string) => void;
  onSelectP2Launcher: (id: string) => void;
  onStartBattle: () => void;
}

const GEN_TABS: Array<{id: 'ALL' | Generation; label: string}> = [
  {id: 'ALL', label: '전체'},
  {id: 'BAKUTEN', label: '1세대 폭전슛'},
  {id: 'METAL', label: '2세대 메탈 파이트'},
  {id: 'BURST', label: '3세대 버스트'},
  {id: 'X', label: '4세대 베이블레이드 X'},
];

export function LauncherSelector({
  p1Bey,
  p2Bey,
  p1LauncherId,
  p2LauncherId,
  onSelectP1Launcher,
  onSelectP2Launcher,
  onStartBattle,
}: LauncherSelectorProps) {
  const [genFilter, setGenFilter] = useState<'ALL' | Generation>('ALL');
  const [slot, setSlot] = useState<0 | 1>(0);

  const activeBey = slot === 0 ? p1Bey : p2Bey;
  const activeLauncherId = slot === 0 ? p1LauncherId : p2LauncherId;

  const list = LAUNCHERS.filter(
    (l) => genFilter === 'ALL' || l.generation === genFilter
  );

  const handleEquip = (launcher: LauncherData) => {
    if (slot === 0) onSelectP1Launcher(launcher.id);
    else onSelectP2Launcher(launcher.id);
  };

  return (
    <main className="mx-auto flex h-full w-full max-w-[1440px] flex-col gap-3 overflow-hidden px-4 py-3 sm:px-6">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-lg font-bold text-slate-50">발사기 선택</h1>
          <span className="text-xs text-slate-400">
            총 {LAUNCHERS.length}종 · 동일 세대/회전 방향 시너지 보너스
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#11192B] p-0.5">
          <button
            type="button"
            onClick={() => setSlot(0)}
            className={`h-8 rounded px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              slot === 0
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            P1 ({p1Bey.name})
          </button>
          <button
            type="button"
            onClick={() => setSlot(1)}
            className={`h-8 rounded px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              slot === 1
                ? 'bg-rose-500/20 text-rose-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            상대 ({p2Bey.name})
          </button>
        </div>
      </div>

      {/* Equipped Preview & Generation Tabs */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#11192B] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <BeyPreview
            bey={activeBey}
            size={46}
            spin
            highlightColor={slot === 0 ? '#38BDF8' : '#F43F5E'}
          />
          <div>
            <p className="text-sm font-bold text-slate-50">
              {activeBey.name}{' '}
              <span className="text-xs font-normal text-slate-400">
                · {GENERATION_META[activeBey.generation].shortLabel} · {SPIN_LABEL[activeBey.spin]}
              </span>
            </p>
            {(() => {
              const eq = LAUNCHERS.find((l) => l.id === activeLauncherId) ?? LAUNCHERS[0];
              const syn = evaluateLauncherSynergy(activeBey, eq);
              return (
                <p className="text-xs text-amber-400">
                  장착: {eq.name} ({GENERATION_META[eq.generation].era})
                  {syn.notes.length > 0 ? ` · ${syn.notes[0]}` : ''}
                </p>
              );
            })()}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded bg-[#0B1120] p-0.5">
            {GEN_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setGenFilter(t.id)}
                className={`h-7 rounded px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  genFilter === t.id
                    ? 'bg-slate-800 text-amber-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onStartBattle}
            className="h-8 rounded-md bg-amber-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
          >
            전투 시작
          </button>
        </div>
      </div>

      {/* Launchers Grid (internal scroll only) */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((l) => {
          const isEquipped = l.id === activeLauncherId;
          const syn = evaluateLauncherSynergy(activeBey, l);
          const gen = GENERATION_META[l.generation];

          return (
            <button
              key={l.id}
              type="button"
              onClick={() => handleEquip(l)}
              className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors cursor-pointer ${
                isEquipped
                  ? slot === 0
                    ? 'border-sky-500 bg-sky-950/20'
                    : 'border-rose-500 bg-rose-950/20'
                  : 'border-slate-800 bg-[#11192B] hover:border-slate-600'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-slate-400">
                      {gen.era} · {gen.shortLabel} · {SPIN_LABEL[l.spinSupport]}
                    </p>
                    <h3 className="mt-1 text-base font-bold text-slate-50">{l.name}</h3>
                  </div>
                  {isEquipped && (
                    <span
                      className={`text-xs font-bold shrink-0 ${
                        slot === 0 ? 'text-sky-400' : 'text-rose-400'
                      }`}
                    >
                      장착 중
                    </span>
                  )}
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                  {l.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
                  <span className="text-slate-300">
                    파워 <strong className="font-mono text-amber-400">+{l.powerBonus}%</strong>
                  </span>
                  <span className="text-slate-300">
                    조준 <strong className="font-mono text-sky-400">+{l.controlBonus}</strong>
                  </span>
                  <span className="text-slate-300">
                    지속 <strong className="font-mono text-emerald-400">+{l.staminaBonus}</strong>
                  </span>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-800 pt-3 text-xs">
                {syn.compatible ? (
                  <span className={syn.notes.length > 0 ? 'text-emerald-400' : 'text-slate-500'}>
                    {syn.notes.length > 0 ? syn.notes[0] : l.specialTag}
                  </span>
                ) : (
                  <span className="text-rose-400">회전 방향 불일치 (어댑터 보정 적용)</span>
                )}
              </div>
            </button>
          );
        })}
        </div>
      </div>
    </main>
  );
}
