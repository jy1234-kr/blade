import type {GameView} from '../types/game';

interface HeaderProps {
  activeView: GameView;
  onNavigate: (view: GameView) => void;
  onStartBattle: () => void;
}

const NAV_ITEMS: Array<{id: GameView; label: string}> = [
  {id: 'HOME', label: '홈'},
  {id: 'BEYS', label: '팽이 도감'},
  {id: 'LAUNCHERS', label: '발사기'},
  {id: 'RECORDS', label: '전적 기록'},
];

export function Header({activeView, onNavigate, onStartBattle}: HeaderProps) {
  return (
    <header className="z-40 h-12 shrink-0 border-b border-slate-800 bg-[#0B1120]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('HOME')}
          className="font-display text-lg font-bold tracking-tight text-slate-50 transition-colors hover:text-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          베이블레이드 아레나
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="주요 메뉴"
          className="hidden md:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-amber-400'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-amber-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={onStartBattle}
          className="h-8 rounded-md bg-amber-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          전투 시작
        </button>
      </div>
    </header>
  );
}
