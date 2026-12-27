import { GameMode, HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  mode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ hud, mode, onSelectMode, onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c1118]/72 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-[360px] bg-[#17202c] border-[4px] border-[#f5f2e8] p-6 flex flex-col gap-5 arcade-box-shadow"
      >
        <div className="flex flex-col items-center gap-1 border-b-2 border-[#f5f2e8]/20 pb-3">
          <h2
            id="pause-title"
            className="font-[Silkscreen,monospace] text-2xl font-bold tracking-[0.12em] text-[#f5c74c] arcade-text-shadow"
          >
            PAUSED
          </h2>
          <p className="text-xs font-semibold tracking-wider text-[#b7c4d6]">
            {hud.biomeName} · {mode === 'free' ? 'FREE RIDE' : 'TRAFFIC'}
          </p>
        </div>

        {/* Tabular run stat grid */}
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="bg-[#111822] border-2 border-[#f5f2e8]/25 p-2.5">
            <div className="text-[10px] font-bold tracking-widest text-[#9aa8bd]">DISTANCE</div>
            <div className="font-[Silkscreen,monospace] text-lg font-bold text-[#f7f3e4] tabular-nums">
              {hud.distanceM.toLocaleString()}M
            </div>
          </div>
          <div className="bg-[#111822] border-2 border-[#f5f2e8]/25 p-2.5">
            <div className="text-[10px] font-bold tracking-widest text-[#9aa8bd]">TOP SPEED</div>
            <div className="font-[Silkscreen,monospace] text-lg font-bold text-[#5ce8ff] tabular-nums">
              {hud.topSpeedKmh}
            </div>
          </div>
          <div className="bg-[#111822] border-2 border-[#f5f2e8]/25 p-2.5">
            <div className="text-[10px] font-bold tracking-widest text-[#9aa8bd]">SCORE</div>
            <div className="font-[Silkscreen,monospace] text-lg font-bold text-[#f5c74c] tabular-nums">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#111822] border-2 border-[#f5f2e8]/25 p-2.5">
            <div className="text-[10px] font-bold tracking-widest text-[#9aa8bd]">BEST</div>
            <div className="font-[Silkscreen,monospace] text-lg font-bold text-[#f7f3e4] tabular-nums">
              {hud.bestScore.toLocaleString()}
            </div>
          </div>
        </div>

        {mode === 'traffic' && (
          <div className="flex items-center justify-center gap-3 text-xs font-semibold text-[#c6d0df] tabular-nums">
            <span>PASSED {hud.overtakes}</span>
            <span aria-hidden="true">·</span>
            <span>CLOSE {hud.nearMisses}</span>
            <span aria-hidden="true">·</span>
            <span>BUMPS {hud.bumps}</span>
          </div>
        )}

        {/* Quick Mode Switcher */}
        <div
          role="group"
          aria-label="Switch drive mode"
          className="grid grid-cols-2 gap-1 p-1 bg-[#111822] border-2 border-[#f5f2e8]/40"
        >
          <button
            type="button"
            aria-pressed={mode === 'traffic'}
            onClick={() => onSelectMode('traffic')}
            className={`min-h-[38px] font-[Silkscreen,monospace] text-[11px] font-bold tracking-wider cursor-pointer transition-colors ${
              mode === 'traffic'
                ? 'bg-[#f5c74c] text-[#151d28]'
                : 'text-[#c6d0df] hover:bg-[#1f2b3b]'
            }`}
          >
            TRAFFIC
          </button>
          <button
            type="button"
            aria-pressed={mode === 'free'}
            onClick={() => onSelectMode('free')}
            className={`min-h-[38px] font-[Silkscreen,monospace] text-[11px] font-bold tracking-wider cursor-pointer transition-colors ${
              mode === 'free'
                ? 'bg-[#5ce8ff] text-[#151d28]'
                : 'text-[#c6d0df] hover:bg-[#1f2b3b]'
            }`}
          >
            FREE RIDE
          </button>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-[48px] bg-[#e63e2e] hover:bg-[#f24d3d] text-[#fff9ec] border-[3px] border-[#fff9ec] font-[Silkscreen,monospace] text-sm font-bold tracking-[0.12em] cursor-pointer arcade-btn-shadow"
          >
            RESUME
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="min-h-[44px] bg-[#243245] hover:bg-[#2f4159] text-[#f5f2e8] border-2 border-[#f5f2e8]/75 font-[Silkscreen,monospace] text-xs font-bold tracking-wider cursor-pointer arcade-box-shadow"
            >
              RESTART
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="min-h-[44px] bg-[#243245] hover:bg-[#2f4159] text-[#f5f2e8] border-2 border-[#f5f2e8]/75 font-[Silkscreen,monospace] text-xs font-bold tracking-wider cursor-pointer arcade-box-shadow"
            >
              TITLE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
