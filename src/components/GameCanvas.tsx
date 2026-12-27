import { useEffect, useRef } from 'react';
import { ArcadeAudio } from '../game/audio';
import { computeViewportMetrics, renderGame } from '../game/renderer';
import {
  createSimulation,
  getHudSnapshot,
  resetSimulation,
  setSimulationMode,
  stepSimulation,
} from '../game/simulation';
import { createSpriteBank } from '../game/sprites';
import { GameMode, GamePhase, HudSnapshot, InputState, SaveData, SPEED_CONSTANTS } from '../game/types';
import { TouchControlKey } from './GameHud';

export interface GameControllerHandle {
  startNewRun: (fromUserGesture?: boolean, modeOverride?: GameMode) => void;
  setMode: (mode: GameMode) => void;
  setTouchKey: (key: TouchControlKey, pressed: boolean) => void;
  setMuted: (muted: boolean) => void;
  playClick: () => void;
  clearInputs: () => void;
}

interface GameCanvasProps {
  phase: GamePhase;
  mode: GameMode;
  saveData: SaveData;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRecordProgress: (score: number, distanceM: number, topSpeedKmh: number, overtakes: number) => void;
  onStartFromKey: () => void;
  onTogglePause: () => void;
  onRestartFromKey: () => void;
  onToggleMuteFromKey: () => void;
  controllerRef: React.MutableRefObject<GameControllerHandle | null>;
}

export function GameCanvas({
  phase,
  mode,
  saveData,
  onHudUpdate,
  onRecordProgress,
  onStartFromKey,
  onTogglePause,
  onRestartFromKey,
  onToggleMuteFromKey,
  controllerRef,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<GamePhase>(phase);
  const modeRef = useRef<GameMode>(mode);
  const saveRef = useRef<SaveData>(saveData);
  const callbacksRef = useRef({
    onHudUpdate,
    onRecordProgress,
    onStartFromKey,
    onTogglePause,
    onRestartFromKey,
    onToggleMuteFromKey,
  });

  phaseRef.current = phase;
  modeRef.current = mode;
  saveRef.current = saveData;
  callbacksRef.current = {
    onHudUpdate,
    onRecordProgress,
    onStartFromKey,
    onTogglePause,
    onRestartFromKey,
    onToggleMuteFromKey,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sim = createSimulation(20261223, modeRef.current);
    const sprites = createSpriteBank();
    const audio = new ArcadeAudio(saveRef.current.muted);
    const cameraXState = { value: 0 };

    const keysHeld = new Set<string>();
    const touchHeld: Record<TouchControlKey, boolean> = {
      left: false,
      right: false,
      brake: false,
      boost: false,
    };

    const clearInputs = () => {
      keysHeld.clear();
      touchHeld.left = false;
      touchHeld.right = false;
      touchHeld.brake = false;
      touchHeld.boost = false;
    };

    const buildInputState = (): InputState => {
      const left = keysHeld.has('ArrowLeft') || keysHeld.has('KeyA') || touchHeld.left;
      const right = keysHeld.has('ArrowRight') || keysHeld.has('KeyD') || touchHeld.right;
      const gas = keysHeld.has('ArrowUp') || keysHeld.has('KeyW');
      const brake = keysHeld.has('ArrowDown') || keysHeld.has('KeyS') || touchHeld.brake;
      const boost =
        keysHeld.has('Space') ||
        keysHeld.has('ShiftLeft') ||
        keysHeld.has('ShiftRight') ||
        touchHeld.boost;
      return { left, right, gas, brake, boost, steerAnalog: 0 };
    };

    let lastSavedOvertakes = 0;

    controllerRef.current = {
      startNewRun: (fromUserGesture = true, modeOverride?: GameMode) => {
        if (fromUserGesture) {
          audio.unlock(true);
          audio.playClick();
        }
        clearInputs();
        const nextMode = modeOverride ?? modeRef.current;
        resetSimulation(sim, undefined, nextMode);
        sim.phase = 'playing';
        cameraXState.value = sim.player.x;
        lastSavedOvertakes = 0;
        callbacksRef.current.onHudUpdate(getHudSnapshot(sim, saveRef.current));
      },
      setMode: (nextMode: GameMode) => {
        modeRef.current = nextMode;
        setSimulationMode(sim, nextMode);
        callbacksRef.current.onHudUpdate(getHudSnapshot(sim, saveRef.current));
      },
      setTouchKey: (key: TouchControlKey, pressed: boolean) => {
        if (pressed) audio.unlock();
        touchHeld[key] = pressed;
      },
      setMuted: (muted: boolean) => {
        audio.setMuted(muted);
      },
      playClick: () => {
        audio.unlock();
        audio.playClick();
      },
      clearInputs,
    };

    // Canvas resize handling via ResizeObserver (crisp pixel DPR capped at 2)
    let cssWidth = window.innerWidth;
    let cssHeight = window.innerHeight;
    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      cssWidth = Math.max(1, w);
      cssHeight = Math.max(1, h);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };
    resize();

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    // Unified Keyboard Listener
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      audio.unlock();

      if (e.repeat) return;

      const curPhase = phaseRef.current;
      if (curPhase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        callbacksRef.current.onStartFromKey();
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (curPhase === 'playing' || curPhase === 'paused') {
          clearInputs();
          callbacksRef.current.onTogglePause();
        }
        return;
      }
      if (e.code === 'KeyM') {
        callbacksRef.current.onToggleMuteFromKey();
        return;
      }
      if (e.code === 'KeyR' && (curPhase === 'playing' || curPhase === 'paused')) {
        callbacksRef.current.onRestartFromKey();
        return;
      }

      keysHeld.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeld.delete(e.code);
    };

    const onBlur = () => clearInputs();
    const onVisibility = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);

    // Main 60fps decoupled simulation & render loop
    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;
    let saveAccum = 0;

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      const curPhase = phaseRef.current;
      sim.phase = curPhase;

      if (curPhase === 'title') {
        stepSimulation(sim, dt, buildInputState(), true);
        audio.updateEngine(0, false, false);
      } else if (curPhase === 'playing') {
        stepSimulation(sim, dt, buildInputState(), false);
        while (sim.pendingEvents.length > 0) {
          const evt = sim.pendingEvents.shift()!;
          audio.handleEvent(evt);
        }
        const ratio = Math.max(
          0,
          Math.min(1, (sim.player.speed - SPEED_CONSTANTS.MIN_SPEED) / (SPEED_CONSTANTS.MAX_BOOST_SPEED - SPEED_CONSTANTS.MIN_SPEED))
        );
        audio.updateEngine(ratio, sim.player.isBoosting, true);

        // Throttle React HUD updates (~12Hz) so reconciliation never hits 60fps
        hudAccum += dt;
        if (hudAccum >= 0.08) {
          hudAccum = 0;
          callbacksRef.current.onHudUpdate(getHudSnapshot(sim, saveRef.current));
        }

        // Persist best records smoothly every second
        saveAccum += dt;
        if (saveAccum >= 1.0) {
          saveAccum = 0;
          const overtakeDelta = sim.overtakes - lastSavedOvertakes;
          lastSavedOvertakes = sim.overtakes;
          callbacksRef.current.onRecordProgress(
            Math.floor(sim.score),
            Math.floor(sim.distanceM),
            sim.topSpeedKmh,
            overtakeDelta
          );
        }
      } else {
        // Paused — silence engine loop cleanly, push final HUD snapshot once
        audio.updateEngine(0, false, false);
      }

      const metrics = computeViewportMetrics(sim, cssWidth, cssHeight, cameraXState);
      renderGame(ctx, sim, sprites, metrics);

      rafId = requestAnimationFrame(frame);
    };

    callbacksRef.current.onHudUpdate(getHudSnapshot(sim, saveRef.current));
    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      audio.dispose();
      controllerRef.current = null;
    };
  }, [controllerRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="game-canvas"
      className="fixed inset-0 w-full h-full block pixel-crisp"
    />
  );
}
