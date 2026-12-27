import { ChevronLeft, ChevronRight, Flame, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

export type TouchControlKey = 'left' | 'right' | 'brake' | 'boost';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onTouchControl: (key: TouchControlKey, pressed: boolean) => void;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)}KM`;
  }
  return `${meters}M`;
}

export function GameHud({
  hud,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onTouchControl,
}: GameHudProps) {
  const bindTouch = (key: TouchControlKey) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      onTouchControl(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onTouchControl(key, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onTouchControl(key, false);
    },
    onPointerLeave: () => {
      onTouchControl(key, false);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const speedColor = hud.slowdownFlash
    ? 'text-[#ff7661]'
    : hud.isBoosting
      ? 'text-[#66ecff]'
      : 'text-[#f7f3e4]';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between px-3 sm:px-5 pt-safe pb-safe">
      {/* Top Perimeter HUD Clusters */}
      <div className="w-full flex items-start justify-between gap-2 pt-1">
        {/* Top-Left: Speedometer & Turbo Bar */}
        <div className="flex flex-col items-start gap-1">
          <div className="flex items-baseline gap-1.5 leading-none">
            <span
              className={`font-[Silkscreen,monospace] text-2xl sm:text-4xl font-bold tabular-nums arcade-text-shadow ${speedColor}`}
              data-testid="hud-speed"
            >
              {hud.speedKmh}
            </span>
            <span className="text-[11px] sm:text-xs font-bold tracking-wider text-[#f5c74c] arcade-text-shadow">
              KM/H
            </span>
            <span className="text-[11px] sm:text-xs font-bold tracking-wider text-[#cdd6e3] arcade-text-shadow ml-1">
              G{hud.gear}
            </span>
          </div>

          {/* Compact Turbo Fuel Gauge (compositor-only scaleX) */}
          <div className="w-28 sm:w-36 h-2.5 bg-[#121923] border-2 border-[#f5f2e8]/80 overflow-hidden arcade-box-shadow">
            <div
              className={`h-full w-full origin-left ${hud.isBoosting ? 'bg-[#5ce8ff]' : hud.boostEnergy >= 10 ? 'bg-[#f5c74c]' : 'bg-[#647082]'}`}
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.boostEnergy / 100))})` }}
            />
          </div>
          <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-bold tracking-wider arcade-text-shadow">
            <span className="text-[#cbd5e1]">TURBO {hud.boostEnergy}%</span>
            {hud.offRoad && <span className="text-[#ff9c59]">OFFROAD</span>}
            {hud.slowdownFlash && !hud.offRoad && <span className="text-[#ff6b57]">SLOWED</span>}
          </div>
        </div>

        {/* Top-Center: Score & Live Combo / Mode */}
        <div className="flex flex-col items-center leading-none">
          <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.14em] text-[#f5c74c] arcade-text-shadow">
            SCORE
          </span>
          <span
            className="font-[Silkscreen,monospace] text-xl sm:text-3xl font-bold text-[#f7f3e4] tabular-nums arcade-text-shadow"
            data-testid="hud-score"
          >
            {hud.score.toLocaleString()}
          </span>
          {hud.combo > 1 && (
            <span className="mt-1 text-xs font-[Silkscreen,monospace] font-bold text-[#ffe466] arcade-text-shadow tabular-nums">
              x{hud.combo} CLOSE
            </span>
          )}
          {hud.mode === 'free' && hud.combo <= 1 && (
            <span
              className="mt-1 text-[10px] font-[Silkscreen,monospace] font-bold tracking-wider text-[#5ce8ff] arcade-text-shadow whitespace-nowrap"
              data-testid="hud-mode"
            >
              FREE RIDE
            </span>
          )}
        </div>

        {/* Top-Right: Distance & Square Utility Icon Buttons */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="pointer-events-auto min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center bg-[#151d28]/90 text-[#f5f2e8] border-2 border-[#f5f2e8]/75 hover:bg-[#233144] cursor-pointer arcade-box-shadow"
            >
              {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="Restart run"
              className="pointer-events-auto min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center bg-[#151d28]/90 text-[#f5f2e8] border-2 border-[#f5f2e8]/75 hover:bg-[#233144] cursor-pointer arcade-box-shadow"
            >
              <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause game"
              className="pointer-events-auto min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] flex items-center justify-center bg-[#e63e2e] text-[#fff9ec] border-2 border-[#fff9ec] hover:bg-[#f24d3d] cursor-pointer arcade-box-shadow"
            >
              <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          <div className="px-2 py-0.5 bg-[#101722]/78 flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tracking-wider text-[#f7f3e4] tabular-nums whitespace-nowrap">
            <span data-testid="hud-distance">{formatDistance(hud.distanceM)}</span>
            <span aria-hidden="true">·</span>
            <span style={{ color: hud.biomeAccent }}>{hud.biomeName}</span>
          </div>
        </div>
      </div>

      {/* Transient Zone Arrival Banner (upper margin, clear of center car) */}
      {hud.biomeBannerTimer > 0 && (
        <div className="w-full flex justify-center -mt-auto mb-auto pt-4">
          <div className="px-5 py-1.5 bg-[#151d28]/90 border-2 border-[#f5f2e8] arcade-box-shadow">
            <span
              className="font-[Silkscreen,monospace] text-sm sm:text-base font-bold tracking-[0.14em]"
              style={{ color: hud.biomeAccent }}
            >
              {hud.biomeName}
            </span>
          </div>
        </div>
      )}

      {/* Bottom Ergonomic Thumb-Zone Arcade Touch Controls (Android & Mouse/Touch ready) */}
      <div className="w-full flex items-end justify-between gap-3 pb-1 sm:pb-2">
        {/* Left / Right Steering Pads */}
        <div className="flex items-center gap-2.5 sm:gap-3 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Steer left"
            {...bindTouch('left')}
            className="w-[64px] h-[64px] sm:w-[68px] sm:h-[68px] flex items-center justify-center bg-[#151d28]/84 active:bg-[#f5c74c] active:text-[#151d28] text-[#f5f2e8] border-[3px] border-[#f5f2e8]/85 cursor-pointer select-none touch-none arcade-box-shadow active:translate-y-0.5"
          >
            <ChevronLeft className="w-9 h-9 stroke-[3]" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Steer right"
            {...bindTouch('right')}
            className="w-[64px] h-[64px] sm:w-[68px] sm:h-[68px] flex items-center justify-center bg-[#151d28]/84 active:bg-[#f5c74c] active:text-[#151d28] text-[#f5f2e8] border-[3px] border-[#f5f2e8]/85 cursor-pointer select-none touch-none arcade-box-shadow active:translate-y-0.5"
          >
            <ChevronRight className="w-9 h-9 stroke-[3]" />
          </button>
        </div>

        {/* Brake & Turbo Pedals */}
        <div className="flex items-center gap-2.5 sm:gap-3 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Brake"
            {...bindTouch('brake')}
            className="w-[70px] h-[64px] sm:w-[74px] sm:h-[68px] px-2 flex flex-col items-center justify-center bg-[#151d28]/84 active:bg-[#e63e2e] text-[#f5f2e8] border-[3px] border-[#f5f2e8]/85 font-[Silkscreen,monospace] text-[10px] font-bold tracking-wider cursor-pointer select-none touch-none arcade-box-shadow active:translate-y-0.5"
          >
            BRAKE
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Turbo boost"
            {...bindTouch('boost')}
            className={`w-[70px] h-[64px] sm:w-[74px] sm:h-[68px] px-2 flex flex-col items-center justify-center gap-0.5 border-[3px] font-[Silkscreen,monospace] text-[10px] font-bold tracking-wider cursor-pointer select-none touch-none arcade-box-shadow active:translate-y-0.5 ${
              hud.boostEnergy >= 10
                ? 'bg-[#d96124]/92 active:bg-[#5ce8ff] active:text-[#121923] text-[#fff8e6] border-[#fff59d]'
                : 'bg-[#151d28]/75 text-[#8894a6] border-[#8894a6]/65'
            }`}
          >
            <Flame className="w-5 h-5" />
            <span>BOOST</span>
          </button>
        </div>
      </div>
    </div>
  );
}
