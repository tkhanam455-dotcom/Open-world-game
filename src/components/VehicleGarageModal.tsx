import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Bike,
  Car,
  Check,
  Lock,
  Play,
  RotateCcw,
  RotateCw,
  Truck,
  X,
} from 'lucide-react';
import { createMaterialLibrary, MaterialLibrary } from '../game/materials';
import { createVehicleModel } from '../game/models';
import {
  VehicleAccessoryStyle,
  VehicleCategory,
  VehicleCustomization,
  VehicleHeadlightStyle,
  VehicleInteriorColor,
  VehicleVariantName,
  VehicleWheelStyle,
} from '../game/types';
import {
  ACCESSORY_LABELS,
  getDefaultCustomization,
  getUnlockedVehicles,
  getVehicleCatalogEntry,
  getVehicleCustomization,
  HEADLIGHT_STYLE_LABELS,
  INTERIOR_COLOR_LABELS,
  saveVehicleCustomization,
  VEHICLE_CATALOG,
  WHEEL_STYLE_LABELS,
} from '../game/vehicleCatalog';

type CameraPreset = 'threeQuarter' | 'front' | 'rear' | 'side' | 'interior';

interface VehicleGarageModalProps {
  open: boolean;
  mode: 'menu' | 'ingame';
  taka: number;
  unlockedVehicles?: VehicleVariantName[];
  initialSelected?: VehicleVariantName;
  onClose: () => void;
  onSelectOrSpawn: (variantName: VehicleVariantName, customization: VehicleCustomization) => void;
  onUnlockVehicle?: (variantName: VehicleVariantName, cost: number) => boolean;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; yaw: number; pitch: number; distMul: number; targetY: number; targetZ: number }
> = {
  threeQuarter: { label: '3/4 View', yaw: 0.72, pitch: 0.3, distMul: 1.0, targetY: 0.65, targetZ: 0 },
  front: { label: 'Front', yaw: 0.04, pitch: 0.18, distMul: 0.92, targetY: 0.62, targetZ: 0.2 },
  rear: { label: 'Rear', yaw: Math.PI - 0.08, pitch: 0.22, distMul: 0.92, targetY: 0.68, targetZ: -0.2 },
  side: { label: 'Profile', yaw: Math.PI / 2, pitch: 0.14, distMul: 1.02, targetY: 0.65, targetZ: 0 },
  interior: { label: 'Cabin', yaw: 0.68, pitch: 0.42, distMul: 0.48, targetY: 1.05, targetZ: 0.15 },
};

const CATEGORY_TABS: { id: VehicleCategory; labelEn: string; labelBn: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'car', labelEn: 'Cars', labelBn: 'গাড়ি', Icon: Car },
  { id: 'motorcycle', labelEn: 'Motorcycles', labelBn: 'বাইক', Icon: Bike },
  { id: 'utility', labelEn: 'Local & Heavy', labelBn: 'অন্যান্য', Icon: Truck },
];

export const VehicleGarageModal: React.FC<VehicleGarageModalProps> = ({
  open,
  mode,
  taka,
  unlockedVehicles: unlockedProp,
  initialSelected = 'premio',
  onClose,
  onSelectOrSpawn,
  onUnlockVehicle,
}) => {
  const initialEntry = getVehicleCatalogEntry(initialSelected);
  const [activeCategory, setActiveCategory] = useState<VehicleCategory>(initialEntry.category);
  const [selectedVariant, setSelectedVariant] = useState<VehicleVariantName>(initialEntry.variantName);
  const [customization, setCustomization] = useState<VehicleCustomization>(() =>
    getVehicleCustomization(initialEntry.variantName),
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('threeQuarter');
  const [turntable, setTurntable] = useState(true);
  const [webglError, setWebglError] = useState(false);
  const [unlockedLocal, setUnlockedLocal] = useState<VehicleVariantName[]>(() => getUnlockedVehicles());

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneCtxRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    mats: MaterialLibrary;
    turntableGroup: THREE.Group;
    vehicleHolder: THREE.Group;
    sharedMats: Set<THREE.Material>;
    camYaw: number;
    camPitch: number;
    camDist: number;
    targetCamYaw: number;
    targetCamPitch: number;
    targetCamDist: number;
    targetFocus: THREE.Vector3;
    desiredFocus: THREE.Vector3;
    turntableEnabled: boolean;
    dragging: boolean;
    lastX: number;
    lastY: number;
  } | null>(null);

  const unlockedList = unlockedProp ?? unlockedLocal;

  useEffect(() => {
    if (open) {
      const entry = getVehicleCatalogEntry(initialSelected);
      setActiveCategory(entry.category);
      setSelectedVariant(entry.variantName);
      setCustomization(getVehicleCustomization(entry.variantName));
      setUnlockedLocal(getUnlockedVehicles());
      setCameraPreset('threeQuarter');
      setWebglError(false);
    }
  }, [open, initialSelected]);

  const entry = useMemo(() => getVehicleCatalogEntry(selectedVariant), [selectedVariant]);
  const categoryItems = useMemo(
    () => VEHICLE_CATALOG.filter((item) => item.category === activeCategory),
    [activeCategory],
  );
  const isUnlocked = unlockedList.includes(selectedVariant) || entry.unlockCost === 0;

  // Initialize Three.js Studio Showroom Renderer when modal opens
  useEffect(() => {
    if (!open) return;
    const mount = mountRef.current;
    if (!mount) return;

    let frameId = 0;
    let disposed = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError(true);
      return;
    }

    const canvas = renderer.domElement;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, mount.clientWidth), Math.max(1, mount.clientHeight));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d1016);
    scene.fog = new THREE.FogExp2(0x0d1016, 0.036);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
      0.15,
      90,
    );

    // Three-Point Studio Lighting (Key, Fill, Rim)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.4);
    keyLight.position.set(5.5, 8.2, 6.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5.5;
    keyLight.shadow.camera.right = 5.5;
    keyLight.shadow.camera.top = 5.5;
    keyLight.shadow.camera.bottom = -5.5;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.72);
    fillLight.position.set(-6.0, 4.0, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xfef08a, 1.1);
    rimLight.position.set(-3.5, 5.2, -7.0);
    scene.add(rimLight);

    // Dark Polished Showroom Floor & Turntable Plinth
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x11151d,
      roughness: 0.42,
      metalness: 0.25,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(28, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const turntableGroup = new THREE.Group();
    scene.add(turntableGroup);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x1a202c,
      roughness: 0.32,
      metalness: 0.68,
    });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 0.14, 48), plinthMat);
    plinth.position.y = -0.07;
    plinth.receiveShadow = true;
    turntableGroup.add(plinth);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65 });
    const plinthRing = new THREE.Mesh(new THREE.RingGeometry(4.12, 4.2, 64), ringMat);
    plinthRing.rotation.x = -Math.PI / 2;
    plinthRing.position.y = 0.004;
    turntableGroup.add(plinthRing);

    const vehicleHolder = new THREE.Group();
    turntableGroup.add(vehicleHolder);

    const mats = createMaterialLibrary(renderer, false);
    const sharedMats = new Set<THREE.Material>([
      mats.asphaltRoad,
      mats.asphaltPlain,
      mats.sidewalk,
      mats.brickRoad,
      mats.villageDirt,
      mats.grass,
      mats.water,
      mats.concreteWall,
      mats.concreteDrain,
      mats.exposedBrick,
      mats.tinRoofSilver,
      mats.tinRoofBlue,
      mats.tinRoofRust,
      mats.woodWarm,
      mats.woodDark,
      mats.bamboo,
      mats.ironMetal,
      mats.chromeMetal,
      mats.rubberTire,
      mats.glassTinted,
      mats.mosqueMarble,
      mats.mosqueDomeGold,
      mats.flagMat,
      mats.contactShadow,
      mats.cngGreen,
      mats.cngYellow,
      mats.busBodyRed,
      mats.busBodyGreen,
      mats.headlightGlow,
      mats.taillightGlow,
      mats.warmBulb,
      mats.streetLampGlow,
      mats.rflRed,
      mats.rflBlue,
      mats.paddyGreen,
      ...mats.facades,
      ...mats.rickshawCanopies,
    ]);

    const ctx = {
      renderer,
      scene,
      camera,
      mats,
      turntableGroup,
      vehicleHolder,
      sharedMats,
      camYaw: 0.72,
      camPitch: 0.3,
      camDist: 6.2,
      targetCamYaw: 0.72,
      targetCamPitch: 0.3,
      targetCamDist: 6.2,
      targetFocus: new THREE.Vector3(0, 0.65, 0),
      desiredFocus: new THREE.Vector3(0, 0.65, 0),
      turntableEnabled: true,
      dragging: false,
      lastX: 0,
      lastY: 0,
    };
    sceneCtxRef.current = ctx;

    const handleResize = () => {
      if (disposed || !mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(mount);

    let lastTime = performance.now();
    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (ctx.turntableEnabled && !ctx.dragging) {
        ctx.targetCamYaw += dt * 0.24;
      }

      const damp = 1 - Math.exp(-8 * dt);
      ctx.camYaw = THREE.MathUtils.lerp(ctx.camYaw, ctx.targetCamYaw, damp);
      ctx.camPitch = THREE.MathUtils.lerp(ctx.camPitch, ctx.targetCamPitch, damp);
      ctx.camDist = THREE.MathUtils.lerp(ctx.camDist, ctx.targetCamDist, damp);
      ctx.targetFocus.lerp(ctx.desiredFocus, damp);

      const hDist = Math.cos(ctx.camPitch) * ctx.camDist;
      const vDist = Math.sin(ctx.camPitch) * ctx.camDist;
      camera.position.set(
        ctx.targetFocus.x + Math.sin(ctx.camYaw) * hDist,
        Math.max(0.35, ctx.targetFocus.y + vDist),
        ctx.targetFocus.z + Math.cos(ctx.camYaw) * hDist,
      );
      camera.lookAt(ctx.targetFocus);

      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      vehicleHolder.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mList = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mList) {
            if (m && !sharedMats.has(m)) m.dispose();
          }
        }
      });

      floor.geometry.dispose();
      floorMat.dispose();
      plinth.geometry.dispose();
      plinthMat.dispose();
      plinthRing.geometry.dispose();
      ringMat.dispose();
      mats.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (canvas.parentElement === mount) mount.removeChild(canvas);
      sceneCtxRef.current = null;
    };
  }, [open]);

  // Rebuild 3D vehicle whenever selection or customization changes
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!open || !ctx) return;

    while (ctx.vehicleHolder.children.length > 0) {
      const child = ctx.vehicleHolder.children[0];
      ctx.vehicleHolder.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!obj.geometry.userData?.sharedAsset) {
            obj.geometry.dispose();
          }
          const mList = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mList) {
            if (m && !ctx.sharedMats.has(m) && !m.userData?.sharedAsset) m.dispose();
          }
        }
      });
    }

    const model = createVehicleModel(ctx.mats, entry.kind, 0, entry.variantName, customization);
    if (model.driverGroup) {
      model.driverGroup.visible = false;
    }
    ctx.vehicleHolder.add(model.group);
  }, [open, entry, customization]);

  // Apply Camera Preset & Turntable toggle
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const preset = CAMERA_PRESETS[cameraPreset];
    const baseDist =
      entry.kind === 'bus' ? 10.4 :
      entry.kind === 'truck' ? 8.8 :
      entry.kind === 'motorcycle' || entry.kind === 'bicycle' ? 3.5 :
      entry.kind === 'rickshaw' || entry.kind === 'mishuk' || entry.kind === 'cng' ? 4.3 :
      5.8;

    ctx.targetCamYaw = preset.yaw;
    ctx.targetCamPitch = preset.pitch;
    ctx.targetCamDist = baseDist * preset.distMul;
    ctx.desiredFocus.set(0, preset.targetY * (entry.kind === 'bus' ? 1.45 : 1), preset.targetZ);
  }, [cameraPreset, entry.kind, entry.variantName]);

  useEffect(() => {
    if (sceneCtxRef.current) {
      sceneCtxRef.current.turntableEnabled = turntable;
    }
  }, [turntable]);

  if (!open) return null;

  const handleSelectVehicle = (variantName: VehicleVariantName) => {
    setSelectedVariant(variantName);
    setCustomization(getVehicleCustomization(variantName));
    setCameraPreset('threeQuarter');
  };

  const updateCustom = (patch: Partial<VehicleCustomization>) => {
    const next = { ...customization, ...patch };
    setCustomization(next);
    saveVehicleCustomization(selectedVariant, next);
  };

  const handleResetCustom = () => {
    const def = getDefaultCustomization(selectedVariant);
    setCustomization(def);
    saveVehicleCustomization(selectedVariant, def);
  };

  const handlePrimaryAction = () => {
    if (!isUnlocked) {
      if (onUnlockVehicle && taka >= entry.unlockCost) {
        const ok = onUnlockVehicle(selectedVariant, entry.unlockCost);
        if (ok) {
          setUnlockedLocal(getUnlockedVehicles());
        }
      }
      return;
    }
    saveVehicleCustomization(selectedVariant, customization);
    onSelectOrSpawn(selectedVariant, customization);
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.dragging = true;
    ctx.lastX = e.clientX;
    ctx.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ctx = sceneCtxRef.current;
    if (!ctx || !ctx.dragging) return;
    const dx = e.clientX - ctx.lastX;
    const dy = e.clientY - ctx.lastY;
    ctx.lastX = e.clientX;
    ctx.lastY = e.clientY;
    ctx.targetCamYaw -= dx * 0.008;
    ctx.targetCamPitch = THREE.MathUtils.clamp(ctx.targetCamPitch + dy * 0.006, 0.06, 1.15);
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleViewportWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.targetCamDist = THREE.MathUtils.clamp(ctx.targetCamDist + e.deltaY * 0.005, 1.9, 14.0);
  };

  const wheelOptions: VehicleWheelStyle[] =
    entry.kind === 'motorcycle'
      ? ['stock', 'sport5', 'luxury10', 'wire']
      : entry.kind === 'bicycle'
        ? ['wire']
        : ['stock', 'sport5', 'luxury10', 'deepdish', 'wire'];

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#090c10] text-zinc-100">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 border-b border-zinc-800/90 bg-[#0c1017] px-4 py-3 sm:px-6">
        <div className="flex items-baseline gap-3 min-w-0">
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Auto Showroom &amp; Garage
          </h2>
          <span className="hidden md:inline text-xs text-zinc-400 truncate">
            গাড়ি ও মোটরসাইকেল কালেকশন · কাস্টমাইজেশন স্টুডিও
          </span>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1 rounded-lg bg-zinc-900 p-1 border border-zinc-800">
          {CATEGORY_TABS.map(({ id, labelEn, Icon }) => {
            const active = activeCategory === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveCategory(id);
                  const first = VEHICLE_CATALOG.find((v) => v.category === id);
                  if (first) handleSelectVehicle(first.variantName);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{labelEn}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <div className="text-[11px] text-zinc-400">Balance</div>
            <div className="text-sm font-bold text-emerald-400 tabular-nums">৳{taka}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-amber-400 hover:text-white"
            aria-label="Close Garage"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Workspace: Left Vehicle List | Center 3D Studio | Right Specs & Upgrades */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
        {/* Left Sidebar: Vehicle List */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-zinc-800/90 bg-[#0b0e14] overflow-y-auto p-3 space-y-1.5 max-h-48 lg:max-h-none">
          {categoryItems.map((item) => {
            const selected = item.variantName === selectedVariant;
            const itemUnlocked = unlockedList.includes(item.variantName) || item.unlockCost === 0;
            return (
              <button
                key={item.variantName}
                type="button"
                onClick={() => handleSelectVehicle(item.variantName)}
                className={`w-full text-left rounded-xl px-3.5 py-2.5 transition-colors border ${
                  selected
                    ? 'border-amber-500/80 bg-zinc-900 text-white'
                    : 'border-zinc-800/70 bg-zinc-950/60 text-zinc-300 hover:bg-zinc-900/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold truncate">{item.nameEn}</span>
                  <span
                    className="h-3 w-3 rounded-full border border-white/25 shrink-0"
                    style={{ backgroundColor: item.defaultColor }}
                  />
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-zinc-400">
                  <span className="truncate">{item.nameBn}</span>
                  <span className="tabular-nums shrink-0 font-medium">
                    {itemUnlocked ? (
                      <span className="text-emerald-400">Owned</span>
                    ) : (
                      <span className="text-amber-300">৳{item.unlockCost}</span>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Center: Interactive 3D Viewport */}
        <section className="lg:col-span-6 relative min-h-[260px] sm:min-h-[340px] bg-[#0d1016] flex flex-col">
          <div
            ref={mountRef}
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerUp}
            onPointerCancel={handleViewportPointerUp}
            onWheel={handleViewportWheel}
            className="flex-1 w-full h-full cursor-grab active:cursor-grabbing touch-none"
          />

          {webglError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/90 p-6 text-center">
              <Car className="h-10 w-10 text-amber-400 mb-2" />
              <div className="text-sm font-semibold text-white">{entry.nameEn}</div>
              <p className="mt-1 text-xs text-zinc-400">
                3D Showroom preview is temporarily unavailable. You can still customize and spawn this vehicle.
              </p>
            </div>
          )}

          {/* Top-Left Title Overlay */}
          <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-3">
            <div className="bg-zinc-950/88 border border-white/10 rounded-xl px-3.5 py-2.5 max-w-md shadow-lg">
              <div className="text-base sm:text-xl font-bold tracking-tight text-white">
                {entry.nameEn}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-300">
                <span>{entry.nameBn}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{entry.yearRange}</span>
                <span aria-hidden="true">·</span>
                <span className="text-zinc-400">{entry.subtitle}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTurntable((prev) => !prev)}
              className={`pointer-events-auto flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                turntable
                  ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                  : 'border-zinc-700 bg-black/50 text-zinc-300 hover:text-white'
              }`}
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>Turntable</span>
            </button>
          </div>

          {/* Bottom Camera Angle Bar */}
          <div className="pointer-events-none absolute bottom-3 inset-x-4 flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-zinc-950/90 p-1 shadow-lg">
              {(Object.keys(CAMERA_PRESETS) as CameraPreset[])
                .filter((p) => p !== 'interior' || entry.supportsInterior)
                .map((presetKey) => (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => {
                      setCameraPreset(presetKey);
                      if (presetKey !== 'threeQuarter') setTurntable(false);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      cameraPreset === presetKey
                        ? 'bg-amber-500 text-zinc-950 font-semibold'
                        : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {CAMERA_PRESETS[presetKey].label}
                  </button>
                ))}
            </div>

            <span className="hidden sm:inline text-[11px] text-zinc-400 bg-black/45 px-2.5 py-1 rounded-md border border-white/10">
              Drag to orbit · Scroll to zoom
            </span>
          </div>
        </section>

        {/* Right Panel: Specs & Customization Studio */}
        <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-zinc-800/90 bg-[#0b0e14] flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Performance Specs */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-300">Performance Specs</h3>
                <span className="text-xs text-zinc-400 tabular-nums">{entry.specs.seats} Seats</span>
              </div>
              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Top Speed</span>
                    <span className="font-mono tabular-nums text-white">{entry.specs.topSpeedKmh} km/h</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${Math.min(100, (entry.specs.topSpeedKmh / 210) * 100)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Acceleration</span>
                    <span className="font-mono tabular-nums text-white">{entry.specs.acceleration}/100</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${entry.specs.acceleration}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-zinc-300 mb-1">
                    <span>Handling &amp; Grip</span>
                    <span className="font-mono tabular-nums text-white">{entry.specs.handling}/100</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-sky-400" style={{ width: `${entry.specs.handling}%` }} />
                  </div>
                </div>
              </div>
            </section>

            {/* Paint Color */}
            <section className="border-t border-zinc-800/80 pt-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-300">Body Paint</h3>
                <span className="text-[11px] text-zinc-400">
                  {entry.swatches.find((s) => s.hex.toLowerCase() === customization.paintColor.toLowerCase())?.name ??
                    'Custom Finish'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {entry.swatches.map((swatch) => {
                  const active = customization.paintColor.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() => updateCustom({ paintColor: swatch.hex })}
                      title={swatch.name}
                      aria-label={swatch.name}
                      className={`relative h-8 w-8 rounded-lg border transition-transform active:scale-95 ${
                        active ? 'border-amber-400 ring-2 ring-amber-400/40 scale-105' : 'border-zinc-700'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    >
                      {active && <Check className="h-3.5 w-3.5 text-amber-400 drop-shadow mx-auto" />}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Wheels */}
            <section className="border-t border-zinc-800/80 pt-4 space-y-2">
              <h3 className="text-xs font-semibold text-zinc-300">Alloy Wheels &amp; Rims</h3>
              <div className="grid grid-cols-2 gap-1.5">
                {wheelOptions.map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => updateCustom({ wheelStyle: style })}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-medium text-left truncate transition-colors ${
                      customization.wheelStyle === style
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    {WHEEL_STYLE_LABELS[style]}
                  </button>
                ))}
              </div>
            </section>

            {/* Headlights */}
            {entry.kind !== 'bicycle' && (
              <section className="border-t border-zinc-800/80 pt-4 space-y-2">
                <h3 className="text-xs font-semibold text-zinc-300">Headlight Beam</h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(HEADLIGHT_STYLE_LABELS) as VehicleHeadlightStyle[]).map((hl) => (
                    <button
                      key={hl}
                      type="button"
                      onClick={() => updateCustom({ headlightStyle: hl })}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium text-left truncate transition-colors ${
                        customization.headlightStyle === hl
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      {HEADLIGHT_STYLE_LABELS[hl].label}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Interior Trim */}
            {entry.supportsInterior && (
              <section className="border-t border-zinc-800/80 pt-4 space-y-2">
                <h3 className="text-xs font-semibold text-zinc-300">Interior Upholstery</h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(INTERIOR_COLOR_LABELS) as VehicleInteriorColor[]).map((trim) => (
                    <button
                      key={trim}
                      type="button"
                      onClick={() => {
                        updateCustom({ interiorColor: trim });
                        setCameraPreset('interior');
                        setTurntable(false);
                      }}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                        customization.interiorColor === trim
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-sm border border-white/20 shrink-0"
                        style={{ backgroundColor: `#${INTERIOR_COLOR_LABELS[trim].hex.toString(16).padStart(6, '0')}` }}
                      />
                      <span className="truncate">{INTERIOR_COLOR_LABELS[trim].label}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Visual Accessories */}
            {entry.supportedAccessories.length > 1 && (
              <section className="border-t border-zinc-800/80 pt-4 space-y-2">
                <h3 className="text-xs font-semibold text-zinc-300">Body Accessories</h3>
                <div className="flex flex-wrap gap-1.5">
                  {entry.supportedAccessories.map((acc: VehicleAccessoryStyle) => (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => updateCustom({ accessory: acc })}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        customization.accessory === acc
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600'
                      }`}
                    >
                      {ACCESSORY_LABELS[acc]}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Custom License Plate */}
            {entry.kind !== 'bicycle' && (
              <section className="border-t border-zinc-800/80 pt-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="garage-plate-input" className="text-xs font-semibold text-zinc-300">
                    License Plate Text
                  </label>
                  <button
                    type="button"
                    onClick={handleResetCustom}
                    className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-amber-300"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Factory</span>
                  </button>
                </div>
                <input
                  id="garage-plate-input"
                  type="text"
                  maxLength={16}
                  value={customization.plateText}
                  onChange={(e) => updateCustom({ plateText: e.target.value.toUpperCase() })}
                  placeholder={entry.defaultPlate}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-xs uppercase tracking-wider text-white focus:border-amber-400 focus:outline-none"
                />
              </section>
            )}
          </div>

          {/* Primary Action Footer */}
          <div className="border-t border-zinc-800 bg-[#0c1017] p-4 space-y-2">
            {isUnlocked ? (
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-400 active:scale-[0.99] whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{mode === 'ingame' ? 'Spawn & Drive Now' : 'Select Starter Vehicle'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={mode === 'menu' || taka < entry.unlockCost}
                onClick={handlePrimaryAction}
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors whitespace-nowrap ${
                  mode === 'ingame' && taka >= entry.unlockCost
                    ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                    : 'bg-zinc-800 text-zinc-400 cursor-not-allowed'
                }`}
              >
                <Lock className="h-4 w-4" />
                <span>
                  {mode === 'menu'
                    ? `Unlock In-Game for ৳${entry.unlockCost}`
                    : taka >= entry.unlockCost
                      ? `Unlock Vehicle · ৳${entry.unlockCost}`
                      : `Need ৳${entry.unlockCost} (Earn in City)`}
                </span>
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
