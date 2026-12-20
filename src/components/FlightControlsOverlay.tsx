import React, { useRef, useState } from 'react';
import { Camera, Gauge, LogOut, Plane, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { FlightHudState } from '../game/types';

interface FlightControlsOverlayProps {
  flight: FlightHudState;
  rotatedLandscape?: boolean;
  onInput: (input: {
    turn?: number;
    pitch?: number;
    throttleTarget?: number;
    brake?: boolean;
  }) => void;
  onToggleGear: () => void;
  onToggleCamera: () => void;
  onExit: () => void;
}

export const FlightControlsOverlay: React.FC<FlightControlsOverlayProps> = ({
  flight,
  rotatedLandscape = false,
  onInput,
  onToggleGear,
  onToggleCamera,
  onExit,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerRef = useRef<number | null>(null);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [brakeHeld, setBrakeHeld] = useState(false);

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dx = rotatedLandscape ? rawDy : rawDx;
    const dy = rotatedLandscape ? -rawDx : rawDy;
    const maxR = 44;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    const ox = dx * scale;
    const oy = dy * scale;
    setStickOffset({ x: ox, y: oy });
    onInput({
      turn: Math.max(-1, Math.min(1, ox / maxR)),
      // Pull stick down to pitch nose up (intuitive flight stick feel)
      pitch: Math.max(-1, Math.min(1, oy / maxR)),
    });
  };

  const resetStick = () => {
    stickPointerRef.current = null;
    setStickOffset({ x: 0, y: 0 });
    onInput({ turn: 0, pitch: 0 });
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none">
      {/* Subtle Top-Center Airport PA Announcement Toast */}
      {flight.announcement && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 max-w-[88vw] rounded-[2px] border border-sky-400/35 bg-[#071321]/88 px-3.5 py-2 text-center shadow-xl">
          <div className="text-[11px] font-semibold text-sky-200">{flight.announcement.en}</div>
          <div className="text-[10px] text-sky-300/80">{flight.announcement.bn}</div>
        </div>
      )}

      {/* Cockpit subtle horizon reticle when inside cockpit camera */}
      {flight.cameraView === 'cockpit' && (
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-55">
          <div className="h-[2px] w-16 bg-sky-300" />
          <div className="mx-auto -mt-[3px] h-2 w-2 rounded-full border border-sky-300" />
        </div>
      )}

      {/* Left Virtual Flight Yoke (Turn / Pitch) */}
      <div className="pointer-events-auto absolute bottom-20 left-4 sm:bottom-6 sm:left-6 flex flex-col items-center gap-1.5">
        <div
          ref={stickRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            stickPointerRef.current = e.pointerId;
            updateStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (stickPointerRef.current === e.pointerId) {
              updateStick(e.clientX, e.clientY);
            }
          }}
          onPointerUp={resetStick}
          onPointerCancel={resetStick}
          className="relative flex h-28 w-28 touch-none items-center justify-center rounded-full border border-white/20 bg-[#080f18]/65 shadow-xl"
        >
          <div className="h-14 w-14 rounded-full border border-white/10" />
          <div
            style={{ transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)` }}
            className="absolute flex h-12 w-12 items-center justify-center rounded-full border border-sky-300/75 bg-sky-500/35 text-sky-100 shadow-lg"
          >
            <Plane className="h-5 w-5" />
          </div>
        </div>
        <span className="text-[9px] font-semibold tracking-[0.16em] text-stone-300/80 uppercase">
          BANK / PITCH
        </span>
      </div>

      {/* Right Throttle & Flight Action Cluster */}
      <div className="pointer-events-auto absolute bottom-20 right-4 sm:bottom-6 sm:right-6 flex items-end gap-2.5">
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onToggleCamera}
            className="flex h-10 items-center justify-center gap-1.5 rounded-[2px] border border-white/20 bg-[#080f18]/78 px-3 text-[11px] font-semibold text-stone-100 shadow-lg hover:border-sky-400/75 active:scale-95"
          >
            <Camera className="h-3.5 w-3.5 text-sky-300" />
            <span>{flight.cameraView === 'cockpit' ? 'COCKPIT' : 'CHASE'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleGear}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-[2px] border px-3 text-[11px] font-semibold shadow-lg active:scale-95 ${
              flight.gearDown
                ? 'border-emerald-400/55 bg-[#071912]/80 text-emerald-200'
                : 'border-amber-400/55 bg-[#1c1406]/80 text-amber-200'
            }`}
          >
            {flight.gearDown ? (
              <ArrowDownCircle className="h-3.5 w-3.5" />
            ) : (
              <ArrowUpCircle className="h-3.5 w-3.5" />
            )}
            <span>{flight.gearDown ? 'GEAR DN' : 'GEAR UP'}</span>
          </button>

          <button
            type="button"
            onPointerDown={() => {
              setBrakeHeld(true);
              onInput({ brake: true });
            }}
            onPointerUp={() => {
              setBrakeHeld(false);
              onInput({ brake: false });
            }}
            onPointerLeave={() => {
              setBrakeHeld(false);
              onInput({ brake: false });
            }}
            className={`flex h-10 items-center justify-center rounded-[2px] border px-3 text-[11px] font-bold tracking-wide shadow-lg active:scale-95 ${
              brakeHeld
                ? 'border-amber-300 bg-amber-500/80 text-stone-950'
                : 'border-white/20 bg-[#080f18]/78 text-amber-200'
            }`}
          >
            BRAKE
          </button>

          <button
            type="button"
            onClick={onExit}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-[2px] border px-3 text-[11px] font-semibold shadow-lg active:scale-95 ${
              flight.altitudeM <= 2
                ? 'border-rose-400/65 bg-[#1d0b10]/85 text-rose-100 hover:bg-rose-900/70'
                : 'border-white/15 bg-[#080f18]/50 text-stone-400'
            }`}
            title={flight.altitudeM <= 2 ? 'Exit aircraft (E)' : 'Land to exit'}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>EXIT</span>
          </button>
        </div>

        {/* Vertical Throttle Control */}
        <div className="flex flex-col items-center gap-1 rounded-[2px] border border-white/20 bg-[#080f18]/78 px-2.5 py-2.5 shadow-xl">
          <Gauge className="h-3.5 w-3.5 text-sky-300" />
          <span className="text-[10px] font-bold text-white tabular-nums">{flight.throttlePct}%</span>
          <input
            type="range"
            min={0}
            max={100}
            value={flight.throttlePct}
            onChange={(e) => onInput({ throttleTarget: Number(e.target.value) / 100 })}
            aria-label="Throttle"
            className="h-24 w-5 cursor-pointer accent-sky-400"
            style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
          />
          <span className="text-[9px] font-semibold tracking-wider text-stone-300">THR</span>
        </div>
      </div>

      {/* Compact Bottom-Center Avionics Readout */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-[2px] border border-white/18 bg-[#071019]/82 px-3.5 py-1.5 text-[11px] text-stone-100 shadow-xl tabular-nums">
        <span className="font-bold tracking-wider text-sky-300">{flight.callsign}</span>
        <span className="h-3 w-px bg-white/15" />
        <span>
          <strong className="text-white">{flight.airspeedKts}</strong>{' '}
          <span className="text-[9px] text-stone-400">KTS</span>
        </span>
        <span>
          <strong className="text-white">{flight.altitudeM}</strong>{' '}
          <span className="text-[9px] text-stone-400">M</span>
        </span>
        <span>
          <strong className="text-white">{String(flight.headingDeg).padStart(3, '0')}°</strong>{' '}
          <span className="text-[9px] text-stone-400">HDG</span>
        </span>
        <span className="hidden sm:inline text-[9px] text-stone-400 border-l border-white/15 pl-3">
          W/S THR · A/D BANK · Space/Shift PITCH · G GEAR · V CAM · E EXIT
        </span>
      </div>
    </div>
  );
};
