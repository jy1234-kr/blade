import {Search, Star} from 'lucide-react';
import {useMemo, useState} from 'react';
import {ABILITIES, GENERATION_META, SPIN_LABEL, TYPE_META} from '../data/abilities';
import {BEYBLADES} from '../data/beyblades';
import type {BeybladeData, BeyType, Generation, SpinDirection} from '../types/game';
import {BeyPreview} from './BeyPreview';

interface BeySelectorProps {
  p1BeyId: string;
  p2BeyId: string;
  favorites: string[];
  beyWins: Record<string, number>;
  onSelectP1: (id: string) => void;
  onSelectP2: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onStartBattle: () => void;
}

const GEN_FILTERS: Array<{id: 'ALL' | Generation; label: string}> = [
  {id: 'ALL', label: '전체'},
  {id: 'BAKUTEN', label: '폭전슛'},
  {id: 'METAL', label: '메탈 파이트'},
  {id: 'BURST', label: '버스트'},
  {id: 'X', label: '베이블레이드 X'},
];

const TYPE_FILTERS: Array<{id: 'ALL' | BeyType; label: string}> = [
  {id: 'ALL', label: '전체'},
  {id: 'ATTACK', label: '공격형'},
  {id: 'DEFENSE', label: '방어형'},
  {id: 'STAMINA', label: '스태미너형'},
  {id: 'BALANCE', label: '밸런스형'},
];

const SPIN_FILTERS: Array<{id: 'ALL' | SpinDirection; label: string}> = [
  {id: 'ALL', label: '전체'},
  {id: 'RIGHT', label: '우회전'},
  {id: 'LEFT', label: '좌회전'},
  {id: 'DUAL', label: '양방향'},
];

function StatBar({label, value, color}: {label: string; value: number; color: string}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-16 shrink-0 text-xs text-slate-400">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-sm bg-slate-800">
        <div
          className="h-full transition-all duration-200"
          style={{width: `${value}%`, backgroundColor: color}}
        />
      </div>
      <span className="w-8 shrink-0 text-right font-mono text-xs text-slate-200 tabular-nums">
        {value}
      </span>
    </div>
  );
}

export function BeySelector({
  p1BeyId,
  p2BeyId,
  favorites,
  beyWins,
  onSelectP1,
  onSelectP2,
  onToggleFavorite,
  onStartBattle,
}: BeySelectorProps) {
  const [genFilter, setGenFilter] = useState<'ALL' | Generation>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | BeyType>('ALL');
  const [spinFilter, setSpinFilter] = useState<'ALL' | SpinDirection>('ALL');
  const [onlyFav, setOnlyFav] = useState(false);
  const [query, setQuery] = useState('');
  const [inspectedId, setInspectedId] = useState<string>(p1BeyId);
  const [assignSlot, setAssignSlot] = useState<0 | 1>(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BEYBLADES.filter((b) => {
      if (genFilter !== 'ALL' && b.generation !== genFilter) return false;
      if (typeFilter !== 'ALL' && b.type !== typeFilter) return false;
      if (spinFilter !== 'ALL' && b.spin !== spinFilter) return false;
      if (onlyFav && !favorites.includes(b.id)) return false;
      if (q) {
        const hay = `${b.name} ${b.enName ?? ''} ${b.jpName ?? ''} ${b.blader ?? ''} ${b.krBlader ?? ''} ${b.avatarName ?? ''} ${b.symbol ?? ''} ${b.specialMove} ${b.moveJp ?? ''} ${b.ultimateMove ?? ''} ${b.feature}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [genFilter, typeFilter, spinFilter, onlyFav, query, favorites]);

  const inspected: BeybladeData =
    BEYBLADES.find((b) => b.id === inspectedId) ?? BEYBLADES[0];
  const isFav = favorites.includes(inspected.id);

  const handleCardClick = (bey: BeybladeData) => {
    setInspectedId(bey.id);
    if (assignSlot === 0) onSelectP1(bey.id);
    else onSelectP2(bey.id);
  };

  return (
    <main className="mx-auto flex h-full w-full max-w-[1440px] flex-col gap-3 overflow-hidden px-4 py-3 sm:px-6">
      {/* Compact Header & Slot Switch */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-lg font-bold text-slate-50">팽이 도감</h1>
          <span className="text-xs text-slate-400 tabular-nums">
            {filtered.length}/{BEYBLADES.length}종 · 클릭하여{' '}
            <span className={assignSlot === 0 ? 'text-sky-400 font-semibold' : 'text-rose-400 font-semibold'}>
              {assignSlot === 0 ? 'P1' : '상대'}
            </span>
            에 장착
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#11192B] p-0.5">
          <button
            type="button"
            onClick={() => setAssignSlot(0)}
            className={`h-8 rounded px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              assignSlot === 0
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            P1 선택
          </button>
          <button
            type="button"
            onClick={() => setAssignSlot(1)}
            className={`h-8 rounded px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              assignSlot === 1
                ? 'bg-rose-500/20 text-rose-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            상대 선택
          </button>
        </div>
      </div>

      {/* Compact Filters Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#11192B] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded bg-[#0B1120] p-0.5">
            {GEN_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setGenFilter(f.id)}
                className={`h-7 rounded px-2 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  genFilter === f.id
                    ? 'bg-slate-800 text-amber-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 rounded bg-[#0B1120] p-0.5">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`h-7 rounded px-2 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  typeFilter === f.id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 rounded bg-[#0B1120] p-0.5">
            {SPIN_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSpinFilter(f.id)}
                className={`h-7 rounded px-2 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  spinFilter === f.id
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOnlyFav((v) => !v)}
            className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
              onlyFav
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-slate-700 bg-[#0B1120] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Star className={`h-3 w-3 ${onlyFav ? 'fill-amber-400 text-amber-400' : ''}`} />
            즐겨찾기
          </button>
        </div>

        <div className="relative min-w-[180px] flex-1 max-w-[240px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름·필살기 검색"
            className="h-8 w-full rounded border border-slate-700 bg-[#0B1120] pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Main Split: Inner-Scroll Grid + Fixed Inspector */}
      <div className="grid flex-1 min-h-0 grid-cols-1 gap-4 overflow-hidden lg:grid-cols-12">
        <div className="h-full min-h-0 overflow-y-auto pr-1 lg:col-span-8">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#11192B] p-12 text-center text-sm text-slate-400">
              조건에 맞는 팽이가 없습니다.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((bey) => {
                const isP1 = bey.id === p1BeyId;
                const isP2 = bey.id === p2BeyId;
                const isInspected = bey.id === inspected.id;
                const genMeta = GENERATION_META[bey.generation];
                const typeMeta = TYPE_META[bey.type];

                return (
                  <button
                    key={bey.id}
                    type="button"
                    onClick={() => handleCardClick(bey)}
                    className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      isP1
                        ? 'border-sky-500/70 bg-sky-950/20'
                        : isP2
                          ? 'border-rose-500/70 bg-rose-950/20'
                          : isInspected
                            ? 'border-amber-500/50 bg-[#162036]'
                            : 'border-slate-800 bg-[#11192B] hover:border-slate-600'
                    }`}
                  >
                    <BeyPreview bey={bey} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-bold text-slate-100">
                          {bey.name}
                        </p>
                        {(isP1 || isP2) && (
                          <span
                            className={`text-[10px] font-bold shrink-0 ${
                              isP1 ? 'text-sky-400' : 'text-rose-400'
                            }`}
                          >
                            {isP1 && isP2 ? 'P1·P2' : isP1 ? 'P1' : '상대'}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {genMeta.shortLabel} · {typeMeta.label} · {SPIN_LABEL[bey.spin]}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-slate-500 tabular-nums">
                        공 {bey.stats.attack} · 방 {bey.stats.defense} · 스 {bey.stats.stamina}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Fixed Compact Inspector */}
        <aside className="hidden h-full min-h-0 flex-col justify-between overflow-y-auto rounded-xl border border-slate-800 bg-[#11192B] p-4 lg:col-span-4 lg:flex">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-xs font-medium text-slate-400">
                    {GENERATION_META[inspected.generation].era} · {GENERATION_META[inspected.generation].label}
                  </p>
                  {inspected.canonStatus && (
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none ${
                        inspected.canonStatus === '공식'
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : inspected.canonStatus === '연출'
                            ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                            : inspected.canonStatus === '별도판'
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      [{inspected.canonStatus}]
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-xl font-bold text-slate-50">
                  {inspected.name}
                </h2>
                {inspected.jpName && (
                  <p className="text-[11px] text-slate-500">{inspected.jpName}</p>
                )}
                {(inspected.blader || inspected.krBlader) && (
                  <p className="mt-0.5 text-xs text-slate-400">
                    사용자: {inspected.blader}
                    {inspected.krBlader && inspected.krBlader !== inspected.blader
                      ? ` (한국판 ${inspected.krBlader})`
                      : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onToggleFavorite(inspected.id)}
                aria-label="즐겨찾기 토글"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-[#0B1120] transition-colors hover:border-amber-500 cursor-pointer"
              >
                <Star
                  className={`h-4 w-4 ${
                    isFav ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                  }`}
                />
              </button>
            </div>

            <div className="my-3 flex items-center justify-center rounded-lg border border-slate-800 bg-[#0B1120] py-3">
              <BeyPreview
                bey={inspected}
                size={104}
                spin
                highlightColor={TYPE_META[inspected.type].color}
              />
            </div>

            <div className="space-y-1.5 border-b border-slate-800 pb-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 shrink-0">타입 / 회전</span>
                <span className="font-semibold text-slate-100 text-right">
                  {TYPE_META[inspected.type].label} · {SPIN_LABEL[inspected.spin]}
                </span>
              </div>
              {inspected.avatarName && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 shrink-0">성수 / 아바타</span>
                  <span className="truncate text-right font-semibold text-sky-300">
                    {inspected.avatarName}
                  </span>
                </div>
              )}
              {inspected.symbol && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 shrink-0">상징</span>
                  <span className="truncate text-right text-slate-200">
                    {inspected.symbol}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 shrink-0">특징</span>
                <span className="truncate text-right font-medium text-slate-200">
                  {inspected.feature}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 shrink-0">필살기</span>
                <span className="truncate text-right font-bold text-amber-400">
                  {inspected.specialMove}
                  {inspected.moveJp ? ` (${inspected.moveJp})` : ''}
                </span>
              </div>
              {inspected.ultimateMove && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400 shrink-0">궁극기</span>
                  <span className="truncate text-right font-bold text-rose-300">
                    {inspected.ultimateMove}
                  </span>
                </div>
              )}
              {(inspected.evolutionFrom || inspected.evolutionTo) && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-slate-400 shrink-0">진화</span>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {inspected.evolutionFrom && (() => {
                      const prev = BEYBLADES.find((b) => b.id === inspected.evolutionFrom);
                      return prev ? (
                        <button
                          type="button"
                          onClick={() => handleCardClick(prev)}
                          className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                        >
                          ← {prev.name}
                        </button>
                      ) : null;
                    })()}
                    {inspected.evolutionTo && (() => {
                      const next = BEYBLADES.find((b) => b.id === inspected.evolutionTo);
                      return next ? (
                        <button
                          type="button"
                          onClick={() => handleCardClick(next)}
                          className="rounded border border-amber-500/50 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                        >
                          {next.name} →
                        </button>
                      ) : null;
                    })()}
                  </div>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-400 shrink-0">승리 기록</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {beyWins[inspected.id] ?? 0}승
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              <StatBar label="공격력" value={inspected.stats.attack} color="#F43F5E" />
              <StatBar label="방어력" value={inspected.stats.defense} color="#22C55E" />
              <StatBar label="스태미너" value={inspected.stats.stamina} color="#EAB308" />
              <StatBar label="중량" value={inspected.stats.weight} color="#38BDF8" />
              <StatBar label="버스트 내성" value={inspected.stats.burstRes} color="#A855F7" />
            </div>

            <div className="mt-3 border-t border-slate-800 pt-2.5">
              <p className="text-xs font-semibold text-slate-300">특수 능력</p>
              <ul className="mt-1.5 space-y-1">
                {inspected.abilities.map((abId) => {
                  const ab = ABILITIES[abId];
                  return (
                    <li key={abId} className="truncate text-[11px] text-slate-300">
                      <span className="font-semibold" style={{color: ab.color}}>
                        {ab.name}
                      </span>
                      <span className="text-slate-500"> · {ab.shortDesc}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSelectP1(inspected.id)}
                  className="h-9 rounded-md border border-sky-500/60 bg-sky-500/15 px-3 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/25 cursor-pointer"
                >
                  P1 장착
                </button>
                <button
                  type="button"
                  onClick={() => onSelectP2(inspected.id)}
                  className="h-9 rounded-md border border-rose-500/60 bg-rose-500/15 px-3 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/25 cursor-pointer"
                >
                  상대 장착
                </button>
              </div>
              <button
                type="button"
                onClick={onStartBattle}
                className="mt-2 h-10 w-full rounded-md bg-amber-500 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
              >
                이 조합으로 전투 시작
              </button>
            </div>
        </aside>
      </div>
    </main>
  );
}
