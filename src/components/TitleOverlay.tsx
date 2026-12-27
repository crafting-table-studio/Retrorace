import { Volume2, VolumeX } from 'lucide-react';
import { GameMode, SaveData } from '../game/types';

interface TitleOverlayProps {
  save: SaveData;
  muted: boolean;
  mode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onStart: () => void;
  onToggleMute: () => void;
}

export function TitleOverlay({
  save,
  muted,
  mode,
  onSelectMode,
  onStart,
  onToggleMute,
}: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-6 pt-safe pb-safe pointer-events-none">
      {/* Top-right Mute utility matching playing HUD position 1-to-1 */}
      <button
        type="button"
        tabIndex={-1}
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleMute();
        }}
        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        className="fixed top-3 right-3 sm:top-4 sm:right-5 z-30 pointer-events-auto min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#151d28]/92 text-[#f5f2e8] border-2 border-[#f5f2e8]/80 hover:bg-[#222f40] active:translate-y-0.5 transition-colors cursor-pointer arcade-box-shadow"
      >
        {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
      </button>

      {/* Upper calm area: custom SVG retro arcade title emblem */}
      <div className="w-full max-w-2xl flex flex-col items-center gap-3 pt-4 sm:pt-8">
        {/* Custom Inline SVG Retro Arcade Title Emblem */}
        <div className="w-full max-w-[430px] px-2">
          <svg
            viewBox="0 0 420 148"
            className="w-full h-auto drop-shadow-[0_6px_0_rgba(11,16,22,0.9)]"
            role="img"
            aria-label="Turbo Cruise"
          >
            {/* Dark chamfered retro road plaque */}
            <polygon
              points="18,18 402,18 414,30 414,118 402,130 18,130 6,118 6,30"
              fill="#151d28"
              stroke="#f5f2e8"
              strokeWidth="4"
            />
            {/* Twin retro arcade racing stripes */}
            <rect x="26" y="26" width="368" height="8" fill="#e63e2e" />
            <rect x="26" y="34" width="368" height="5" fill="#f5c74c" />
            <rect x="26" y="114" width="368" height="8" fill="#e63e2e" />
            <rect x="26" y="109" width="368" height="5" fill="#f5c74c" />

            {/* Checkered side tabs */}
            {[0, 1, 2, 3].map((row) => (
              <g key={row}>
                <rect x="18" y={46 + row * 14} width="8" height="7" fill={row % 2 === 0 ? '#f5f2e8' : '#2a3545'} />
                <rect x="18" y={53 + row * 14} width="8" height="7" fill={row % 2 === 1 ? '#f5f2e8' : '#2a3545'} />
                <rect x="394" y={46 + row * 14} width="8" height="7" fill={row % 2 === 1 ? '#f5f2e8' : '#2a3545'} />
                <rect x="394" y={53 + row * 14} width="8" height="7" fill={row % 2 === 0 ? '#f5f2e8' : '#2a3545'} />
              </g>
            ))}

            {/* Bold stepped title lettering */}
            <text
              x="210"
              y="77"
              textAnchor="middle"
              fill="#f5c74c"
              stroke="#0c1016"
              strokeWidth="6"
              paintOrder="stroke fill"
              style={{
                fontFamily: '"Silkscreen", monospace',
                fontSize: '42px',
                fontWeight: 700,
                letterSpacing: '3px',
              }}
            >
              TURBO
            </text>
            <text
              x="210"
              y="105"
              textAnchor="middle"
              fill="#f7f3e4"
              stroke="#0c1016"
              strokeWidth="5"
              paintOrder="stroke fill"
              style={{
                fontFamily: '"Silkscreen", monospace',
                fontSize: '28px',
                fontWeight: 700,
                letterSpacing: '5px',
              }}
            >
              CRUISE
            </text>
          </svg>
        </div>

        {(save.bestScore > 0 || save.bestDistanceM > 0) && (
          <div className="px-3.5 py-1 bg-[#111822]/80 flex items-center gap-3 text-xs sm:text-sm font-semibold tracking-wider text-[#f7f3e4] tabular-nums">
            <span>BEST {save.bestScore.toLocaleString()}</span>
            <span aria-hidden="true">·</span>
            <span>{save.bestDistanceM.toLocaleString()}M</span>
            {save.topSpeedKmh > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>TOP {save.topSpeedKmh} KM/H</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom mode toggle, primary PLAY button, and readable flat control hint */}
      <div className="w-full max-w-lg flex flex-col items-center gap-3.5 pb-1 sm:pb-3">
        <div
          role="group"
          aria-label="Drive mode"
          className="pointer-events-auto inline-flex items-center p-1 bg-[#111822]/90 border-2 border-[#f5f2e8]/80 arcade-box-shadow"
        >
          <button
            type="button"
            aria-pressed={mode === 'traffic'}
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectMode('traffic');
            }}
            className={`min-h-[42px] px-4 sm:px-5 font-[Silkscreen,monospace] text-xs font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              mode === 'traffic'
                ? 'bg-[#f5c74c] text-[#151d28]'
                : 'text-[#d9e1ed] hover:bg-[#1f2b3b]'
            }`}
          >
            TRAFFIC
          </button>
          <button
            type="button"
            aria-pressed={mode === 'free'}
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectMode('free');
            }}
            className={`min-h-[42px] px-4 sm:px-5 font-[Silkscreen,monospace] text-xs font-bold tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              mode === 'free'
                ? 'bg-[#5ce8ff] text-[#151d28]'
                : 'text-[#d9e1ed] hover:bg-[#1f2b3b]'
            }`}
          >
            FREE RIDE
          </button>
        </div>

        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="pointer-events-auto min-w-[216px] min-h-[58px] px-10 py-3.5 bg-[#e63e2e] hover:bg-[#f24d3d] text-[#fff9ec] border-[3px] border-[#fff9ec] font-[Silkscreen,monospace] text-xl font-bold tracking-[0.14em] whitespace-nowrap cursor-pointer transition-colors arcade-btn-shadow focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f5c74c]"
        >
          PLAY
        </button>

        <p className="px-4 py-1 bg-[#0f1620]/78 text-center text-xs sm:text-sm font-semibold tracking-wide text-[#f7f3e4] whitespace-nowrap">
          <span className="hidden sm:inline">← → Steer · ↑ Gas · ↓ Brake · Space Boost · P Pause</span>
          <span className="sm:hidden">Tap Left/Right Pads · Brake &amp; Boost · Endless Road</span>
        </p>
      </div>
    </div>
  );
}
