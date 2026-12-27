import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas, GameControllerHandle } from './components/GameCanvas';
import { GameHud, TouchControlKey } from './components/GameHud';
import { PauseModal } from './components/PauseModal';
import { TitleOverlay } from './components/TitleOverlay';
import { loadSaveData, writeSaveData } from './game/storage';
import { GameMode, GamePhase, HudSnapshot, SaveData } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'traffic',
  speedKmh: 90,
  speedRatio: 0.25,
  boostEnergy: 100,
  isBoosting: false,
  distanceM: 0,
  score: 0,
  bestScore: 0,
  bestDistanceM: 0,
  topSpeedKmh: 0,
  overtakes: 0,
  nearMisses: 0,
  combo: 0,
  biome: 'valley',
  biomeName: 'PINE VALLEY',
  biomeAccent: '#6fd362',
  biomeBannerTimer: 0,
  bumps: 0,
  gear: 2,
  offRoad: false,
  slowdownFlash: false,
  lanes: 3,
};

function getInitialMode(savedMode: GameMode): GameMode {
  try {
    const param = new URLSearchParams(window.location.search).get('mode');
    if (param === 'free') return 'free';
    if (param === 'traffic') return 'traffic';
  } catch {
    // Ignore URL parse errors
  }
  return savedMode;
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [mode, setMode] = useState<GameMode>(() => getInitialMode(save.mode));
  const [phase, setPhase] = useState<GamePhase>(() => {
    try {
      return new URLSearchParams(window.location.search).get('autostart') === '1'
        ? 'playing'
        : 'title';
    } catch {
      return 'title';
    }
  });
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    mode,
    bestScore: save.bestScore,
    bestDistanceM: save.bestDistanceM,
    topSpeedKmh: save.topSpeedKmh,
  }));

  const controllerRef = useRef<GameControllerHandle | null>(null);
  const saveRef = useRef(save);
  const modeRef = useRef(mode);
  saveRef.current = save;
  modeRef.current = mode;

  // Keep body data-state and data-mode strictly synchronized with the game state machine
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  useEffect(() => {
    document.body.dataset.mode = mode;
  }, [mode]);

  // Honor ?autostart=1 on first mount
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get('autostart') === '1') {
        controllerRef.current?.startNewRun(false, modeRef.current);
      }
    } catch {
      // Ignore URL parse errors
    }
  }, []);

  const handleSelectMode = useCallback((nextMode: GameMode) => {
    modeRef.current = nextMode;
    setMode(nextMode);
    controllerRef.current?.playClick();
    controllerRef.current?.setMode(nextMode);

    const nextSave: SaveData = { ...saveRef.current, mode: nextMode };
    saveRef.current = nextSave;
    setSave(nextSave);
    writeSaveData(nextSave);
  }, []);

  const handleStart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    controllerRef.current?.startNewRun(true, modeRef.current);
    setPhase('playing');
  }, []);

  const handleRestart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    controllerRef.current?.startNewRun(true, modeRef.current);
    setPhase('playing');
  }, []);

  const handleTogglePause = useCallback(() => {
    controllerRef.current?.playClick();
    controllerRef.current?.clearInputs();
    setPhase((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
  }, []);

  const handleTitle = useCallback(() => {
    controllerRef.current?.playClick();
    controllerRef.current?.clearInputs();
    setPhase('title');
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !saveRef.current.muted;
    const nextSave: SaveData = { ...saveRef.current, muted: nextMuted };
    saveRef.current = nextSave;
    setSave(nextSave);
    writeSaveData(nextSave);
    controllerRef.current?.setMuted(nextMuted);
    if (!nextMuted) {
      controllerRef.current?.playClick();
    }
  }, []);

  const handleTouchControl = useCallback((key: TouchControlKey, pressed: boolean) => {
    controllerRef.current?.setTouchKey(key, pressed);
  }, []);

  const handleRecordProgress = useCallback(
    (score: number, distanceM: number, topSpeedKmh: number, overtakeDelta: number) => {
      const prev = saveRef.current;
      const nextBestScore = Math.max(prev.bestScore, score);
      const nextBestDistance = Math.max(prev.bestDistanceM, distanceM);
      const nextTopSpeed = Math.max(prev.topSpeedKmh, topSpeedKmh);
      const nextOvertakes = prev.totalOvertakes + Math.max(0, overtakeDelta);

      if (
        nextBestScore !== prev.bestScore ||
        nextBestDistance !== prev.bestDistanceM ||
        nextTopSpeed !== prev.topSpeedKmh ||
        nextOvertakes !== prev.totalOvertakes
      ) {
        const nextSave: SaveData = {
          ...prev,
          bestScore: nextBestScore,
          bestDistanceM: nextBestDistance,
          topSpeedKmh: nextTopSpeed,
          totalOvertakes: nextOvertakes,
        };
        saveRef.current = nextSave;
        setSave(nextSave);
        writeSaveData(nextSave);
      }
    },
    []
  );

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#111820]">
      <GameCanvas
        phase={phase}
        mode={mode}
        saveData={save}
        onHudUpdate={setHud}
        onRecordProgress={handleRecordProgress}
        onStartFromKey={handleStart}
        onTogglePause={handleTogglePause}
        onRestartFromKey={handleRestart}
        onToggleMuteFromKey={handleToggleMute}
        controllerRef={controllerRef}
      />

      {phase === 'title' && (
        <TitleOverlay
          save={save}
          muted={save.muted}
          mode={mode}
          onSelectMode={handleSelectMode}
          onStart={handleStart}
          onToggleMute={handleToggleMute}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && (
        <GameHud
          hud={hud}
          muted={save.muted}
          onToggleMute={handleToggleMute}
          onPause={handleTogglePause}
          onRestart={handleRestart}
          onTouchControl={handleTouchControl}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          hud={hud}
          mode={mode}
          onSelectMode={handleSelectMode}
          onResume={handleTogglePause}
          onRestart={handleRestart}
          onTitle={handleTitle}
        />
      )}
    </main>
  );
}
