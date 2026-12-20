import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  RotateCw,
  Shield,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { WEAPON_CATALOG } from '../game/crimeData';
import { formatCash } from '../game/moneySystem';
import { WeaponCatalogItem, WeaponId } from '../game/types';
import {
  ArmoryMaterialSet,
  ArmoryShowroomHandle,
  buildArmoryShowroomScene,
  createArmoryMaterialSet,
  createShowcaseWeaponModel,
} from '../game/weaponModels3D';

interface WeaponShopModalProps {
  open: boolean;
  taka: number;
  armor: number;
  maxArmor: number;
  equippedWeaponId: WeaponId;
  ownedWeaponIds: WeaponId[];
  weaponAmmo: Record<string, number>;
  onBuyOrAmmo: (weaponId: WeaponId, ammoOnly?: boolean) => boolean | void;
  onEquipWeapon: (weaponId: WeaponId) => void;
  onClose: () => void;
}

type ShopCategory = 'all' | 'sidearm' | 'pulse' | 'heavy' | 'classic' | 'gear';
type AnglePreset = 'threeQuarter' | 'left' | 'right' | 'top' | 'closeup';

const CATEGORY_TABS: { id: ShopCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'sidearm', label: 'Sidearms' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'heavy', label: 'Heavy' },
  { id: 'classic', label: 'Classic' },
  { id: 'gear', label: 'Gear' },
];

const ANGLE_PRESETS: Record<
  AnglePreset,
  { label: string; yaw: number; pitch: number; dist: number; targetY: number }
> = {
  threeQuarter: { label: '3/4', yaw: 0.48, pitch: 0.2, dist: 3.15, targetY: 0.22 },
  left: { label: 'Left', yaw: Math.PI / 2, pitch: 0.08, dist: 3.05, targetY: 0.2 },
  right: { label: 'Right', yaw: -Math.PI / 2, pitch: 0.08, dist: 3.05, targetY: 0.2 },
  top: { label: 'Top', yaw: 0.15, pitch: 0.92, dist: 3.2, targetY: 0.18 },
  closeup: { label: 'Close', yaw: 0.34, pitch: 0.14, dist: 1.95, targetY: 0.24 },
};

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const WeaponShopModal: React.FC<WeaponShopModalProps> = ({
  open,
  taka,
  armor,
  maxArmor,
  equippedWeaponId,
  ownedWeaponIds,
  weaponAmmo,
  onBuyOrAmmo,
  onEquipWeapon,
  onClose,
}) => {
  const [category, setCategory] = useState<ShopCategory>('all');
  const [selectedId, setSelectedId] = useState<WeaponId>('pulse_sidearm');
  const [anglePreset, setAnglePreset] = useState<AnglePreset>('threeQuarter');
  const [autoRotate, setAutoRotate] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [confirmItem, setConfirmItem] = useState<WeaponCatalogItem | null>(null);
  const [purchaseSuccess, setPurchaseSuccess] = useState<WeaponCatalogItem | null>(null);
  const [webglError, setWebglError] = useState(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const sceneRef = useRef<{
    mats: ArmoryMaterialSet;
    showroom: ArmoryShowroomHandle;
    currentMesh: THREE.Group | null;
    camYaw: number;
    camPitch: number;
    camDist: number;
    targetYaw: number;
    targetPitch: number;
    targetDist: number;
    targetY: number;
    desiredY: number;
    celebrationTimer: number;
    dragging: boolean;
    lastX: number;
    lastY: number;
    pointers: Map<number, { x: number; y: number }>;
    lastPinch: number | null;
  } | null>(null);

  const filteredItems = useMemo(() => {
    const browsable = WEAPON_CATALOG.filter((item) => item.id !== 'fists');
    if (category === 'all') return browsable;
    return browsable.filter((item) => item.shopGroup === category);
  }, [category]);

  const selectedItem = useMemo(
    () => WEAPON_CATALOG.find((item) => item.id === selectedId) ?? WEAPON_CATALOG[0],
    [selectedId],
  );

  // Reset selection/state whenever shop opens
  useEffect(() => {
    if (!open) {
      setConfirmItem(null);
      setPurchaseSuccess(null);
      return;
    }
    setCategory('all');
    setSelectedId('pulse_sidearm');
    setAnglePreset('threeQuarter');
    setDockCollapsed(false);
    setConfirmItem(null);
    setPurchaseSuccess(null);
    setWebglError(false);
  }, [open]);

  // Keep selected item inside filtered category when tab changes
  useEffect(() => {
    if (!open) return;
    if (!filteredItems.some((i) => i.id === selectedId) && filteredItems.length > 0) {
      setSelectedId(filteredItems[0].id);
    }
  }, [open, filteredItems, selectedId]);

  // Initialize Three.js Gun Store Showroom Scene once while modal is open
  useEffect(() => {
    if (!open) return;
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const canvas = renderer.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onRestored = () => setWebglError(false);
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onRestored);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, mount.clientWidth), Math.max(1, mount.clientHeight));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1118);
    scene.fog = new THREE.FogExp2(0x0d1118, 0.045);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTex.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.1,
      45,
    );

    // Balanced warm/cool boutique lighting rig
    const hemi = new THREE.HemisphereLight(0xcbe0ff, 0x261d14, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.35);
    keyLight.position.set(2.8, 5.2, 3.6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9bd2ff, 1.35);
    rimLight.position.set(-3.4, 3.2, -2.5);
    scene.add(rimLight);

    const showcaseSpot = new THREE.SpotLight(0xffdfb0, 14, 12, Math.PI * 0.28, 0.55, 1.4);
    showcaseSpot.position.set(0, 4.1, 0.9);
    showcaseSpot.target.position.set(0, 0.1, 0.25);
    scene.add(showcaseSpot, showcaseSpot.target);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createArmoryMaterialSet(maxAniso);
    const showroom = buildArmoryShowroomScene(renderer, mats, isSoftwareGl, maxAniso);
    scene.add(showroom.group);

    const initialMesh = createShowcaseWeaponModel(selectedId, mats);
    showroom.weaponAnchor.add(initialMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const preset = ANGLE_PRESETS.threeQuarter;
    const state = {
      mats,
      showroom,
      currentMesh: initialMesh as THREE.Group | null,
      camYaw: preset.yaw,
      camPitch: preset.pitch,
      camDist: preset.dist,
      targetYaw: preset.yaw,
      targetPitch: preset.pitch,
      targetDist: preset.dist,
      targetY: preset.targetY,
      desiredY: preset.targetY,
      celebrationTimer: 0,
      dragging: false,
      lastX: 0,
      lastY: 0,
      pointers: new Map<number, { x: number; y: number }>(),
      lastPinch: null as number | null,
    };
    sceneRef.current = state;

    // Input handlers: mouse/touch drag orbit + wheel/pinch zoom
    const onPointerDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (state.pointers.size === 1) {
        state.dragging = true;
        state.lastX = e.clientX;
        state.lastY = e.clientY;
        state.lastPinch = null;
      } else if (state.pointers.size === 2) {
        state.dragging = false;
        const pts = Array.from(state.pointers.values());
        state.lastPinch = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!state.pointers.has(e.pointerId)) return;
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (state.pointers.size >= 2) {
        const pts = Array.from(state.pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (state.lastPinch !== null) {
          const delta = dist - state.lastPinch;
          state.targetDist = THREE.MathUtils.clamp(state.targetDist - delta * 0.0085, 1.55, 4.9);
        }
        state.lastPinch = dist;
        return;
      }
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.targetYaw -= dx * 0.0085;
      state.targetPitch = THREE.MathUtils.clamp(state.targetPitch + dy * 0.006, -0.05, 1.18);
    };
    const onPointerUp = (e: PointerEvent) => {
      state.pointers.delete(e.pointerId);
      if (state.pointers.size < 2) state.lastPinch = null;
      if (state.pointers.size === 0) state.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      state.targetDist = THREE.MathUtils.clamp(state.targetDist + e.deltaY * 0.0028, 1.55, 4.9);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const onResize = () => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (autoRotateRef.current && !state.dragging && !isSoftwareGl) {
        state.targetYaw += dt * 0.28;
      }

      const lambda = 9.0;
      state.camYaw = THREE.MathUtils.damp(state.camYaw, state.targetYaw, lambda, dt);
      state.camPitch = THREE.MathUtils.damp(state.camPitch, state.targetPitch, lambda, dt);
      state.camDist = THREE.MathUtils.damp(state.camDist, state.targetDist, lambda, dt);
      state.targetY = THREE.MathUtils.damp(state.targetY, state.desiredY, lambda, dt);

      const cx = Math.sin(state.camYaw) * Math.cos(state.camPitch) * state.camDist;
      const cy = state.targetY + Math.sin(state.camPitch) * state.camDist;
      const cz = 0.25 + Math.cos(state.camYaw) * Math.cos(state.camPitch) * state.camDist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(0, state.targetY, 0.25);

      // Gentle weapon float + purchase spin celebration
      const floatY = Math.sin(elapsed * 2.0) * 0.03;
      if (state.celebrationTimer > 0) {
        state.celebrationTimer = Math.max(0, state.celebrationTimer - dt);
        const p = 1 - state.celebrationTimer / 1.15;
        showroom.weaponAnchor.position.y = 0.96 + Math.sin(p * Math.PI) * 0.26;
        showroom.weaponAnchor.rotation.y = p * Math.PI * 2;
        const ring = showroom.celebrationRing;
        ring.visible = true;
        ring.scale.setScalar(0.85 + p * 1.45);
        (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.92);
        if (state.celebrationTimer <= 0) {
          ring.visible = false;
          showroom.weaponAnchor.rotation.y = 0;
        }
      } else {
        showroom.weaponAnchor.position.y = 0.96 + floatY;
      }

      // Subtle living idle motion for the shopkeeper behind the counter
      const keeper = showroom.shopkeeperRig;
      keeper.torso.position.y = 1.05 + Math.sin(elapsed * 1.8) * 0.012;
      keeper.head.rotation.y = Math.sin(elapsed * 0.7) * 0.16;
      keeper.rightArm.rotation.x = -0.22 + Math.sin(elapsed * 1.2) * 0.05;
      keeper.leftArm.rotation.x = -0.14 - Math.sin(elapsed * 1.2) * 0.04;

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      showroom.dispose();
      mats.dispose();
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentElement === mount) mount.removeChild(canvas);
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Swap inspected 3D weapon model smoothly whenever selection changes
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    if (ctx.currentMesh) {
      ctx.showroom.weaponAnchor.remove(ctx.currentMesh);
      ctx.currentMesh.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          (child as THREE.Mesh).geometry.dispose();
        }
      });
    }
    const nextMesh = createShowcaseWeaponModel(selectedId, ctx.mats);
    ctx.showroom.weaponAnchor.add(nextMesh);
    ctx.currentMesh = nextMesh;
  }, [selectedId]);

  const applyAngle = (presetKey: AnglePreset) => {
    setAnglePreset(presetKey);
    const p = ANGLE_PRESETS[presetKey];
    const ctx = sceneRef.current;
    if (!ctx) return;
    ctx.targetYaw = p.yaw;
    ctx.targetPitch = p.pitch;
    ctx.targetDist = p.dist;
    ctx.desiredY = p.targetY;
  };

  const adjustZoom = (delta: number) => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    ctx.targetDist = THREE.MathUtils.clamp(ctx.targetDist + delta, 1.55, 4.9);
  };

  const handleConfirmPurchase = () => {
    if (!confirmItem) return;
    const bought = onBuyOrAmmo(confirmItem.id, false);
    if (bought !== false) {
      setPurchaseSuccess(confirmItem);
      const ctx = sceneRef.current;
      if (ctx) {
        ctx.celebrationTimer = 1.15;
      }
    }
    setConfirmItem(null);
  };

  if (!open) return null;

  const isArmor = selectedItem.category === 'armor';
  const owned = ownedWeaponIds.includes(selectedItem.id);
  const equipped = equippedWeaponId === selectedItem.id;
  const ammo = selectedItem.isRanged ? (weaponAmmo[selectedItem.id] ?? 0) : 0;
  const canAfford = taka >= selectedItem.price;
  const canAffordAmmo = selectedItem.ammoPrice ? taka >= selectedItem.ammoPrice : false;

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 overflow-hidden bg-[#0c1017] text-stone-100 select-none">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing"
      />

      {webglError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0d1118] px-6 text-center">
          <div>
            <p className="text-base font-semibold text-white">{selectedItem.nameEn}</p>
            <p className="mt-1 text-xs text-stone-400">
              3D preview unavailable on this device · browsing & purchases remain active.
            </p>
          </div>
        </div>
      )}

      {/* Subtle Top & Bottom Contrast Scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/75 via-black/30 to-transparent"
      />
      {!dockCollapsed && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/82 via-black/35 to-transparent"
        />
      )}

      {/* Clean Top Bar: Brand + Balance + Close */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
        <div className="min-w-0">
          <h2 className="font-display text-sm sm:text-base font-bold tracking-[0.14em] text-white whitespace-nowrap truncate">
            STREETVERSE Armory
          </h2>
          <p className="text-[11px] text-stone-400 whitespace-nowrap truncate">
            Drag to rotate · Pinch or scroll to zoom
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 rounded-[2px] border border-white/15 bg-[#080c13]/90 px-3 py-1.5 text-xs font-semibold text-white tabular-nums">
            <span className="text-emerald-400">{formatCash(taka)}</span>
          </div>
          {armor > 0 && (
            <div className="hidden sm:flex items-center gap-1 rounded-[2px] border border-white/15 bg-[#080c13]/90 px-2.5 py-1.5 text-xs text-sky-300 tabular-nums">
              <Shield className="h-3.5 w-3.5" />
              <span>
                {armor}/{maxArmor}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-[2px] border border-white/20 bg-[#080c13]/90 text-stone-200 hover:border-[#d4af37]/80 hover:text-white transition-colors"
            aria-label="Close Armory"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Collapsible Unified Bottom Showcase Dock */}
      <div
        className={`absolute inset-x-0 bottom-0 z-10 flex flex-col items-center transition-transform duration-200 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="mb-1 flex h-8 items-center gap-1.5 rounded-t-[2px] border border-b-0 border-white/15 bg-[#0a0f17]/95 px-4 text-[11px] font-medium tracking-wide text-stone-300 hover:text-white transition-colors whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{dockCollapsed ? 'Show Catalog' : 'Inspect View'}</span>
        </button>

        <div className="w-full max-w-[980px] border border-b-0 border-white/14 bg-[#090d14]/95 px-3.5 pb-3.5 pt-2.5 sm:px-5 sm:pb-4 shadow-2xl">
          {/* Row 1: Category Tabs + Camera Angle & Zoom Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {CATEGORY_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCategory(t.id)}
                  className={`min-h-[32px] px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors rounded-[2px] ${
                    category === t.id
                      ? 'bg-[#d4af37] text-[#090d14]'
                      : 'text-stone-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {(Object.keys(ANGLE_PRESETS) as AnglePreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyAngle(key)}
                  className={`min-h-[30px] px-2 text-[10.5px] font-medium whitespace-nowrap rounded-[2px] transition-colors ${
                    anglePreset === key
                      ? 'bg-white/16 text-[#f1dc8f]'
                      : 'text-stone-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {ANGLE_PRESETS[key].label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => adjustZoom(-0.45)}
                className="flex h-[30px] w-[30px] items-center justify-center rounded-[2px] text-stone-300 hover:bg-white/10 hover:text-white"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(0.45)}
                className="flex h-[30px] w-[30px] items-center justify-center rounded-[2px] text-stone-300 hover:bg-white/10 hover:text-white"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`flex h-[30px] w-[30px] items-center justify-center rounded-[2px] transition-colors ${
                  autoRotate ? 'text-[#f1dc8f] bg-white/10' : 'text-stone-400 hover:bg-white/10'
                }`}
                title="Toggle auto-rotate"
                aria-label="Toggle auto-rotate"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyAngle('threeQuarter')}
                className="flex h-[30px] w-[30px] items-center justify-center rounded-[2px] text-stone-300 hover:bg-white/10 hover:text-white"
                title="Reset view"
                aria-label="Reset camera view"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Row 2: Horizontal Item Selector */}
          <div className="mt-2.5 flex items-stretch gap-2 overflow-x-auto pb-1">
            {filteredItems.map((item) => {
              const active = item.id === selectedId;
              const isOwned = ownedWeaponIds.includes(item.id);
              const isEquipped = equippedWeaponId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`flex min-w-[146px] max-w-[172px] shrink-0 flex-col items-start justify-between rounded-[2px] border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-[#d4af37] bg-[#141a24]'
                      : 'border-white/10 bg-[#0d121b] hover:border-white/25'
                  }`}
                >
                  <div className="w-full">
                    <div
                      className="mb-1.5 h-[2px] w-7"
                      style={{ backgroundColor: item.accentHex ?? '#d4af37' }}
                    />
                    <div className="truncate text-xs font-semibold text-white">
                      {item.nameEn}
                    </div>
                    <div className="truncate text-[10.5px] text-stone-400">
                      {item.visual?.silhouette ?? item.shortTagBn}
                    </div>
                  </div>
                  <div className="mt-2 flex w-full items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className={isOwned ? 'text-emerald-300 font-medium' : 'text-[#f1dc8f] font-semibold'}>
                      {isEquipped ? 'Equipped' : isOwned ? 'Owned' : formatCash(item.price)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Row 3: Selected Item Details & Primary Purchase / Equip Action */}
          <div className="mt-2.5 flex flex-col gap-2.5 border-t border-white/10 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {selectedItem.nameEn}
                </h3>
                <span className="text-xs text-stone-400 truncate">{selectedItem.nameBn}</span>
              </div>
              {selectedItem.visual && (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-300">
                  <span>{selectedItem.visual.finish}</span>
                  <span aria-hidden="true" className="text-stone-600">·</span>
                  <span>{selectedItem.visual.material}</span>
                  <span aria-hidden="true" className="text-stone-600">·</span>
                  <span>{selectedItem.visual.accent}</span>
                  {selectedItem.isRanged && owned && (
                    <>
                      <span aria-hidden="true" className="text-stone-600">·</span>
                      <span className="text-sky-300 tabular-nums">
                        Charges {ammo}/{selectedItem.maxAmmo}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isArmor ? (
                <button
                  type="button"
                  disabled={armor >= maxArmor || !canAfford}
                  onClick={() => setConfirmItem(selectedItem)}
                  className={`min-h-[42px] rounded-[2px] px-5 py-2 text-xs font-bold tracking-wide whitespace-nowrap tabular-nums transition-colors ${
                    armor >= maxArmor
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/50 cursor-default'
                      : canAfford
                        ? 'bg-[#d4af37] text-[#090d14] hover:bg-[#e5c252]'
                        : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  {armor >= maxArmor ? 'Vest Full' : `Buy · ${formatCash(selectedItem.price)}`}
                </button>
              ) : !owned ? (
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => setConfirmItem(selectedItem)}
                  className={`min-h-[42px] rounded-[2px] px-5 py-2 text-xs font-bold tracking-wide whitespace-nowrap tabular-nums transition-colors ${
                    canAfford
                      ? 'bg-[#d4af37] text-[#090d14] hover:bg-[#e5c252]'
                      : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  {canAfford ? `Buy · ${formatCash(selectedItem.price)}` : `Need ${formatCash(selectedItem.price)}`}
                </button>
              ) : (
                <>
                  {selectedItem.isRanged && (
                    <button
                      type="button"
                      disabled={!canAffordAmmo || ammo >= (selectedItem.maxAmmo ?? 60)}
                      onClick={() => onBuyOrAmmo(selectedItem.id, true)}
                      className={`min-h-[42px] rounded-[2px] border px-4 py-2 text-xs font-semibold whitespace-nowrap tabular-nums transition-colors ${
                        ammo >= (selectedItem.maxAmmo ?? 60)
                          ? 'border-white/10 bg-stone-900 text-stone-500 cursor-default'
                          : canAffordAmmo
                            ? 'border-sky-400/50 bg-[#0d1f30] text-sky-200 hover:bg-[#14304a]'
                            : 'border-white/10 bg-stone-900 text-stone-500 cursor-not-allowed'
                      }`}
                    >
                      Refill · {formatCash(selectedItem.ammoPrice ?? 100)}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={equipped}
                    onClick={() => onEquipWeapon(selectedItem.id)}
                    className={`min-h-[42px] rounded-[2px] px-5 py-2 text-xs font-bold tracking-wide whitespace-nowrap transition-colors ${
                      equipped
                        ? 'bg-emerald-700 text-white cursor-default'
                        : 'bg-white text-[#090d14] hover:bg-stone-200'
                    }`}
                  >
                    {equipped ? 'Equipped' : 'Equip'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Purchase Confirmation Dialog */}
      {confirmItem && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/72 p-4">
          <div className="w-full max-w-sm rounded-[2px] border border-[#d4af37]/50 bg-[#0b1018] p-5 shadow-2xl">
            <h3 className="text-base font-bold text-white">Confirm Purchase</h3>
            <p className="mt-1 text-xs text-stone-400">
              {confirmItem.nameEn} · {confirmItem.visual?.finish ?? confirmItem.shortTagBn}
            </p>

            <div className="mt-4 space-y-2 border-y border-white/10 py-3 text-xs tabular-nums">
              <div className="flex items-center justify-between text-stone-300">
                <span>Current Balance</span>
                <span>{formatCash(taka)}</span>
              </div>
              <div className="flex items-center justify-between text-rose-300">
                <span>Price</span>
                <span>-{formatCash(confirmItem.price)}</span>
              </div>
              <div className="flex items-center justify-between font-bold text-emerald-300 pt-1">
                <span>Balance After</span>
                <span>{formatCash(Math.max(0, taka - confirmItem.price))}</span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="min-h-[40px] rounded-[2px] border border-white/15 px-4 text-xs font-medium text-stone-300 hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPurchase}
                className="min-h-[40px] rounded-[2px] bg-[#d4af37] px-5 text-xs font-bold text-[#090d14] hover:bg-[#e6c455] transition-colors"
              >
                Confirm Purchase
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smooth Purchase Completed Toast Overlay */}
      {purchaseSuccess && (
        <div className="pointer-events-auto absolute inset-x-0 top-20 z-20 flex justify-center px-4">
          <div className="flex items-center gap-3 rounded-[2px] border border-emerald-400/55 bg-[#07150f]/95 px-4 py-3 shadow-2xl">
            <Check className="h-4 w-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                Added to Inventory · {purchaseSuccess.nameEn}
              </div>
              <div className="text-[11px] text-emerald-300 tabular-nums">
                Paid {formatCash(purchaseSuccess.price)} · Saved permanently
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPurchaseSuccess(null)}
              className="ml-2 rounded-[2px] border border-emerald-400/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-900/50 whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
