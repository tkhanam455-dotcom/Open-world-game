import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Car, Hand, Megaphone, MessageCircle, RefreshCw, RotateCcw, RotateCw, Shield, UserPlus, Zap } from 'lucide-react';
import { InteractableTarget, NearbyRecruitNpcInfo, NearbyVehicleInfo, VehicleKind, WeaponId } from '../game/types';
import { WEAPON_MAP } from '../game/crimeData';

interface MobileControlsProps {
  visible: boolean;
  rotatedLandscape?: boolean;
  compactLayout?: boolean;
  opacity?: number;
  isSitting: boolean;
  isSprinting: boolean;
  isBlocking: boolean;
  equippedWeaponId: WeaponId;
  nearbyRecruitNpc: NearbyRecruitNpcInfo | null;
  drivingVehicle: { kind: VehicleKind; labelBn: string; labelEn: string; speedKmh: number } | null;
  nearbyVehicle: NearbyVehicleInfo | null;
  nearbyInteractable: InteractableTarget | null;
  onJoystickMove: (x: number, y: number) => void;
  onSprintToggle: (active: boolean) => void;
  onJump: () => void;
  onPunch: () => void;
  onBlockChange: (active: boolean) => void;
  onCycleWeapon: () => void;
  onRecruitNpc: () => void;
  onToggleVehicle: () => void;
  onHorn: () => void;
  onInteract: () => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onCameraSpin: (vx: number, vy: number) => void;
}

const FistIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M7.5 4C6.4 4 5.5 4.9 5.5 6v4.2c-.6.4-1 1.1-1 1.8v2.5c0 2.9 2.2 5.2 5 5.5v1.5h6v-1.8c2-.8 3.5-2.8 3.5-5.2V9.8c0-1-.8-1.8-1.8-1.8-.3 0-.6.1-.9.2V6.8c0-1-.8-1.8-1.8-1.8-.4 0-.8.1-1.1.3C13.1 4.5 12.3 4 11.4 4c-.5 0-1 .2-1.4.5C9.6 4.2 9.1 4 8.5 4H7.5zm1.2 2c.4 0 .8.3.8.8v3.4h1.3V6.5c0-.4.3-.8.8-.8s.8.3.8.8v3.7h1.3V7c0-.4.3-.8.8-.8s.8.3.8.8v3.5h1.2V9.8c0-.4.3-.8.8-.8s.7.3.7.8v4.7c0 2.1-1.7 3.8-3.8 3.8H10c-2 0-3.5-1.5-3.5-3.5v-2.4c0-.4.3-.7.8-.7h3.2c.6 0 1-.4 1-1s-.4-1-1-1H7.9V6.8c0-.5.3-.8.8-.8z" />
  </svg>
);

export const MobileControls: React.FC<MobileControlsProps> = ({
  visible,
  rotatedLandscape = false,
  compactLayout = false,
  opacity = 0.88,
  isSitting,
  isSprinting,
  isBlocking,
  equippedWeaponId,
  nearbyRecruitNpc,
  drivingVehicle,
  nearbyVehicle,
  nearbyInteractable,
  onJoystickMove,
  onSprintToggle,
  onJump,
  onPunch,
  onBlockChange,
  onCycleWeapon,
  onRecruitNpc,
  onToggleVehicle,
  onHorn,
  onInteract,
  onCameraDrag,
  onCameraSpin,
}) => {
  const maxRadius = 42;
  const deadzone = 0.08;
  const sprintEnterDist = 0.92;
  const sprintExitDist = 0.72;
  const sprintEnterForward = 0.78; // ~±38.7° forward cone
  const sprintExitForward = 0.58; // ~±54.5° forward cone while already sprinting
  const sprintHoldMs = 140;

  const [sprintVisual, setSprintVisual] = useState<'idle' | 'holding' | 'sprinting'>('idle');
  const [joyActive, setJoyActive] = useState(false);

  const joyPadRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const joyEngagedRef = useRef(false);
  const autoSprintRef = useRef(false);
  const inSprintHoldZoneRef = useRef(false);
  const sprintTimerRef = useRef<number | null>(null);

  const camPadRef = useRef<HTMLDivElement | null>(null);
  const camPointerId = useRef<number | null>(null);
  const camLast = useRef({ x: 0, y: 0 });

  const onJoystickMoveRef = useRef(onJoystickMove);
  const onSprintToggleRef = useRef(onSprintToggle);
  const onCameraSpinRef = useRef(onCameraSpin);
  const drivingRef = useRef(Boolean(drivingVehicle));
  const rotatedLandscapeRef = useRef(rotatedLandscape);

  onJoystickMoveRef.current = onJoystickMove;
  onSprintToggleRef.current = onSprintToggle;
  onCameraSpinRef.current = onCameraSpin;
  drivingRef.current = Boolean(drivingVehicle);
  rotatedLandscapeRef.current = rotatedLandscape;

  const setKnobPosition = (x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    }
  };

  const clearSprintTimer = () => {
    if (sprintTimerRef.current !== null) {
      window.clearTimeout(sprintTimerRef.current);
      sprintTimerRef.current = null;
    }
  };

  const cancelAutoSprint = () => {
    clearSprintTimer();
    inSprintHoldZoneRef.current = false;
    if (autoSprintRef.current) {
      autoSprintRef.current = false;
      onSprintToggleRef.current(false);
    }
    setSprintVisual((prev) => (prev === 'idle' ? prev : 'idle'));
  };

  const resetJoystick = () => {
    const activePointer = joyPointerId.current;
    if (activePointer !== null && joyPadRef.current) {
      try {
        if (joyPadRef.current.hasPointerCapture(activePointer)) {
          joyPadRef.current.releasePointerCapture(activePointer);
        }
      } catch {
        // Ignore if capture was already released by the browser.
      }
    }
    joyPointerId.current = null;
    setKnobPosition(0, 0);
    setJoyActive((prev) => (prev ? false : prev));
    cancelAutoSprint();
    if (joyEngagedRef.current) {
      joyEngagedRef.current = false;
      onJoystickMoveRef.current(0, 0);
    }
  };

  const resetCameraTouch = () => {
    const activePointer = camPointerId.current;
    if (activePointer !== null && camPadRef.current) {
      try {
        if (camPadRef.current.hasPointerCapture(activePointer)) {
          camPadRef.current.releasePointerCapture(activePointer);
        }
      } catch {
        // Ignore if capture was already released by the browser.
      }
    }
    if (activePointer !== null) {
      camPointerId.current = null;
    }
    onCameraSpinRef.current(0, 0);
  };

  // Clear auto-sprint cleanly if the player enters a vehicle mid-drag.
  const isDriving = Boolean(drivingVehicle);
  useEffect(() => {
    if (isDriving) {
      clearSprintTimer();
      inSprintHoldZoneRef.current = false;
      if (autoSprintRef.current) {
        autoSprintRef.current = false;
        onSprintToggleRef.current(false);
      }
      setSprintVisual((prev) => (prev === 'idle' ? prev : 'idle'));
    }
  }, [isDriving]);

  // Reset active touch inputs whenever controls hide or the app loses focus.
  useEffect(() => {
    if (!visible) {
      resetJoystick();
      resetCameraTouch();
      return;
    }
    const handleFocusLoss = () => {
      resetJoystick();
      resetCameraTouch();
    };
    const handleVisibilityChange = () => {
      if (document.hidden) handleFocusLoss();
    };
    window.addEventListener('blur', handleFocusLoss);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('blur', handleFocusLoss);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearSprintTimer();
    };
    // Callbacks are stored in refs to avoid resetting active drags on HUD re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Ensure timers and engine inputs are cleared on unmount.
  useEffect(() => {
    return () => {
      resetJoystick();
      resetCameraTouch();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  const activeWeapon = WEAPON_MAP[equippedWeaponId];

  const updateJoy = (clientX: number, clientY: number) => {
    const rawDx = clientX - joyCenter.current.x;
    const rawDy = clientY - joyCenter.current.y;
    const isRotated = rotatedLandscapeRef.current;
    const localDx = isRotated ? rawDy : rawDx;
    const localDy = isRotated ? -rawDx : rawDy;

    const rawDist = Math.hypot(localDx, localDy);
    const normDist = rawDist / maxRadius;
    const dirX = rawDist > 0.001 ? localDx / rawDist : 0;
    const dirY = rawDist > 0.001 ? localDy / rawDist : 0;
    const dirForward = -dirY;

    const clampedDist = Math.min(rawDist, maxRadius);
    setKnobPosition(dirX * clampedDist, dirY * clampedDist);

    if (normDist <= deadzone) {
      if (joyEngagedRef.current) {
        onJoystickMoveRef.current(0, 0);
      }
      cancelAutoSprint();
      return;
    }

    joyEngagedRef.current = true;
    const clampedNorm = Math.min(1, normDist);
    const scaledMag = (clampedNorm - deadzone) / (1 - deadzone);
    onJoystickMoveRef.current(dirX * scaledMag, dirY * scaledMag);

    if (drivingRef.current) {
      cancelAutoSprint();
      return;
    }

    if (autoSprintRef.current) {
      if (normDist < sprintExitDist || dirForward < sprintExitForward) {
        cancelAutoSprint();
      }
      return;
    }

    const inEnterZone = normDist >= sprintEnterDist && dirForward >= sprintEnterForward;
    inSprintHoldZoneRef.current = inEnterZone;

    if (inEnterZone) {
      if (sprintTimerRef.current === null) {
        setSprintVisual((prev) => (prev === 'holding' ? prev : 'holding'));
        sprintTimerRef.current = window.setTimeout(() => {
          sprintTimerRef.current = null;
          if (
            joyPointerId.current !== null &&
            inSprintHoldZoneRef.current &&
            !drivingRef.current
          ) {
            autoSprintRef.current = true;
            setSprintVisual('sprinting');
            onSprintToggleRef.current(true);
          }
        }, sprintHoldMs);
      }
    } else if (sprintTimerRef.current !== null || sprintVisual !== 'idle') {
      clearSprintTimer();
      setSprintVisual((prev) => (prev === 'idle' ? prev : 'idle'));
    }
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Continue tracking even if pointer capture is unavailable.
    }
    joyPointerId.current = e.pointerId;
    joyEngagedRef.current = true;
    setJoyActive(true);
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    resetJoystick();
  };

  const handleCamDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (camPointerId.current !== null) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable.
    }
    camPointerId.current = e.pointerId;
    camLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    const rawDx = e.clientX - camLast.current.x;
    const rawDy = e.clientY - camLast.current.y;
    camLast.current = { x: e.clientX, y: e.clientY };
    const dx = rotatedLandscape ? rawDy : rawDx;
    const dy = rotatedLandscape ? -rawDx : rawDy;
    onCameraDrag(dx * 1.45, dy * 1.45);
  };

  const handleCamUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current === e.pointerId) {
      camPointerId.current = null;
    }
  };

  const isSprintActive = !drivingVehicle && sprintVisual === 'sprinting' && isSprinting;
  const isSprintHolding =
    !drivingVehicle &&
    (sprintVisual === 'holding' || (sprintVisual === 'sprinting' && !isSprinting));

  return (
    <div
      style={{ opacity }}
      className="pointer-events-none absolute inset-0 z-20 flex items-end justify-between px-3 pb-3 pt-12 sm:px-5 sm:pb-4 select-none"
    >
      {/* Left-Side Virtual Joystick (PUBG Mobile-style forward-edge auto-sprint) */}
      <div className="pointer-events-none flex flex-col items-start gap-2">
        <div
          ref={joyPadRef}
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          onLostPointerCapture={handleJoyUp}
          onContextMenu={(e) => e.preventDefault()}
          className={`pointer-events-auto touch-none select-none relative flex items-center justify-center rounded-full border bg-[#080c13]/50 shadow-lg transition-colors duration-150 ${
            compactLayout ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-24 w-24 sm:h-28 sm:w-28'
          } ${
            isSprintActive
              ? 'border-[#d4af37]'
              : isSprintHolding
                ? 'border-[#d4af37]/60'
                : 'border-white/20'
          }`}
          aria-label="Movement Joystick"
        >
          {!drivingVehicle && (
            <svg
              viewBox="0 0 100 100"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <path
                d="M 21.68 13.75 A 46 46 0 0 1 78.32 13.75"
                fill="none"
                strokeWidth="3.2"
                strokeLinecap="round"
                className={`transition-colors duration-150 ${
                  isSprintActive
                    ? 'stroke-amber-400'
                    : isSprintHolding
                      ? 'stroke-amber-300/85'
                      : 'stroke-amber-200/30'
                }`}
              />
              <path
                d="M 46.5 11.2 L 50 7.7 L 53.5 11.2"
                fill="none"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`transition-colors duration-150 ${
                  isSprintActive
                    ? 'stroke-amber-200'
                    : isSprintHolding
                      ? 'stroke-amber-200/85'
                      : 'stroke-amber-200/40'
                }`}
              />
            </svg>
          )}
          <div
            className={`pointer-events-none absolute inset-3 rounded-full border transition-colors duration-150 ${
              isSprintActive ? 'border-amber-300/40' : 'border-stone-300/20'
            }`}
          />
          <div
            ref={knobRef}
            className={`pointer-events-none will-change-transform flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border shadow-md ${
              joyActive
                ? 'transition-colors duration-150'
                : 'transition-[transform,background-color,border-color] duration-100 ease-out'
            } ${
              isSprintActive
                ? 'border-amber-200 bg-amber-400/90 text-stone-950'
                : isSprintHolding
                  ? 'border-amber-200/80 bg-emerald-500/80 text-amber-100'
                  : 'border-white/40 bg-white/25 text-transparent'
            }`}
          >
            {isSprintActive && <Zap className="h-4 w-4" aria-hidden="true" />}
          </div>
        </div>
      </div>

      {/* Right-Side Minimal Camera Control & Essential Edge Buttons */}
      <div className="pointer-events-none flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-1">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onCameraSpin(-1, 0);
            }}
            onPointerUp={() => onCameraSpin(0, 0)}
            onPointerLeave={() => onCameraSpin(0, 0)}
            onPointerCancel={() => onCameraSpin(0, 0)}
            className="touch-none flex h-8 w-8 items-center justify-center rounded-[2px] border border-white/18 bg-[#080c13]/60 text-stone-200 active:border-[#d4af37]"
            title="Rotate Camera Left"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <div
            ref={camPadRef}
            onPointerDown={handleCamDown}
            onPointerMove={handleCamMove}
            onPointerUp={handleCamUp}
            onPointerCancel={handleCamUp}
            onLostPointerCapture={handleCamUp}
            className="touch-none flex h-8 w-14 items-center justify-center rounded-[2px] border border-white/18 bg-[#080c13]/60 text-[9px] font-semibold tracking-[0.14em] text-stone-200"
          >
            CAM
          </div>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onCameraSpin(1, 0);
            }}
            onPointerUp={() => onCameraSpin(0, 0)}
            onPointerLeave={() => onCameraSpin(0, 0)}
            onPointerCancel={() => onCameraSpin(0, 0)}
            className="touch-none flex h-8 w-8 items-center justify-center rounded-[2px] border border-white/18 bg-[#080c13]/60 text-stone-200 active:border-[#d4af37]"
            title="Rotate Camera Right"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="pointer-events-auto flex items-end gap-2">
          {/* Enter / Exit Vehicle Button (shown only when in or near a vehicle) */}
          {(drivingVehicle || nearbyVehicle) && (
            <button
              type="button"
              onClick={onToggleVehicle}
              className={`touch-none flex flex-col items-center justify-center rounded-[2px] border text-[9px] font-semibold tracking-[0.06em] shadow-md active:scale-95 ${
                compactLayout ? 'h-10 w-10' : 'h-11 w-11'
              } ${
                drivingVehicle
                  ? 'border-rose-400/70 bg-rose-950/75 text-rose-100'
                  : 'border-[#d4af37]/65 bg-[#080c13]/70 text-[#f1dc8f]'
              }`}
              title="Enter or Exit Vehicle (F)"
            >
              <Car className="h-4 w-4" />
              <span>{drivingVehicle ? 'EXIT' : 'গাড়ি'}</span>
            </button>
          )}

          {/* Main Context Interact Button (shown only when near interactable or sitting) */}
          {(nearbyInteractable || isSitting) && !drivingVehicle && (
            <button
              type="button"
              onClick={onInteract}
              className={`touch-none flex flex-col items-center justify-center rounded-[2px] border border-[#d4af37]/80 bg-[#080c13]/75 text-[9px] font-semibold tracking-[0.06em] text-[#f1dc8f] shadow-md active:scale-95 ${
                compactLayout ? 'h-10 w-10' : 'h-11 w-11'
              }`}
              title="Interact (E)"
            >
              {!isSitting && nearbyInteractable?.type === 'npc' ? (
                <MessageCircle className="h-4 w-4" />
              ) : (
                <Hand className="h-4 w-4" />
              )}
              <span>
                {isSitting ? 'STAND' : nearbyInteractable?.type === 'npc' ? 'TALK' : 'USE'}
              </span>
            </button>
          )}

          {/* Single Compact Action Button + Jump */}
          {drivingVehicle ? (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onHorn();
              }}
              className={`touch-none flex flex-col items-center justify-center rounded-[2px] border border-[#d4af37]/60 bg-[#080c13]/65 text-[9px] font-semibold tracking-[0.06em] text-[#f1dc8f] shadow-md active:scale-95 ${
                compactLayout ? 'h-10 w-10' : 'h-11 w-11'
              }`}
              title="Horn"
            >
              <Megaphone className="h-4 w-4" />
              <span>HORN</span>
            </button>
          ) : (
            <div className="flex items-end gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onPunch();
                }}
                className={`touch-none flex flex-col items-center justify-center rounded-[2px] border border-white/22 bg-[#080c13]/62 text-[9px] font-semibold tracking-[0.06em] text-stone-100 shadow-md active:scale-95 active:border-[#d4af37] ${
                  compactLayout ? 'h-10 w-10' : 'h-11 w-11'
                }`}
                title={`Action (${activeWeapon?.nameEn ?? 'Hit'})`}
              >
                <FistIcon className="h-4 w-4" />
                <span>{activeWeapon?.isRanged ? 'FIRE' : 'ACT'}</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className={`touch-none flex flex-col items-center justify-center rounded-[2px] border border-white/22 bg-[#080c13]/62 text-[9px] font-semibold tracking-[0.06em] text-stone-100 shadow-md active:scale-95 active:border-[#d4af37] ${
                  compactLayout ? 'h-10 w-10' : 'h-11 w-11'
                }`}
                title="Jump"
              >
                <ArrowUp className="h-4 w-4" />
                <span>JUMP</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

