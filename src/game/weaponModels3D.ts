import * as THREE from 'three';
import { createMaterialLibrary } from './materials';
import { CharacterRig, createCharacterModel } from './models';
import { WeaponId } from './types';

function makeBrushedMetalTexture(baseHex: string, streakAlpha = 0.08): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < c.height; y++) {
    const light = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${light},${light},${light},${Math.random() * streakAlpha})`;
    ctx.fillRect(0, y, c.width, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCarbonWeaveTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#14171c';
  ctx.fillRect(0, 0, 128, 128);
  const s = 8;
  for (let y = 0; y < 128; y += s) {
    for (let x = 0; x < 128; x += s) {
      const alt = ((x / s + y / s) % 2) === 0;
      ctx.fillStyle = alt ? '#232832' : '#181c23';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = alt ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(x, y, s, s / 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function makeTerrazzoFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#12161d';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tile grid lines
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle stone flecks
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 0.8 + Math.random() * 2.2;
    const tint = Math.random() > 0.8 ? 'rgba(212,175,55,0.14)' : Math.random() > 0.45 ? 'rgba(180,192,208,0.11)' : 'rgba(30,36,46,0.35)';
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function makeWalnutSlatTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0d0e12';
  ctx.fillRect(0, 0, 256, 256);
  const slatW = 14;
  const gap = 8;
  for (let x = 0; x < 256; x += slatW + gap) {
    const grad = ctx.createLinearGradient(x, 0, x + slatW, 0);
    grad.addColorStop(0, '#3e291c');
    grad.addColorStop(0.5, '#593b27');
    grad.addColorStop(1, '#312016');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, slatW, 256);
    for (let g = 0; g < 10; g++) {
      ctx.fillStyle = `rgba(20,10,4,${0.08 + Math.random() * 0.12})`;
      ctx.fillRect(x + Math.random() * slatW, 0, 1, 256);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

function makeStoreSignTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c1017';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 492, 76);
  ctx.fillStyle = '#f3dfa0';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 49);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface ArmoryMaterialSet {
  titanium: THREE.MeshPhysicalMaterial;
  graphite: THREE.MeshPhysicalMaterial;
  carbon: THREE.MeshPhysicalMaterial;
  gunmetal: THREE.MeshPhysicalMaterial;
  pearl: THREE.MeshPhysicalMaterial;
  bronze: THREE.MeshPhysicalMaterial;
  obsidian: THREE.MeshStandardMaterial;
  gold: THREE.MeshPhysicalMaterial;
  copper: THREE.MeshPhysicalMaterial;
  walnut: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  opticalGlass: THREE.MeshPhysicalMaterial;
  willow: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  crimson: THREE.MeshPhysicalMaterial;
  skyGloss: THREE.MeshPhysicalMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

export function createArmoryMaterialSet(maxAnisotropy = 4): ArmoryMaterialSet {
  const texTitanium = makeBrushedMetalTexture('#697485', 0.09);
  const texGraphite = makeBrushedMetalTexture('#2e343e', 0.08);
  const texCarbon = makeCarbonWeaveTexture();
  const texWalnut = makeWalnutSlatTexture();
  const textures = [texTitanium, texGraphite, texCarbon, texWalnut];
  textures.forEach((t) => {
    t.anisotropy = maxAnisotropy;
  });

  const titanium = new THREE.MeshPhysicalMaterial({
    map: texTitanium,
    color: 0xb7c2d0,
    metalness: 0.9,
    roughness: 0.24,
    clearcoat: 0.25,
  });
  const graphite = new THREE.MeshPhysicalMaterial({
    map: texGraphite,
    color: 0x5d6778,
    metalness: 0.85,
    roughness: 0.3,
  });
  const carbon = new THREE.MeshPhysicalMaterial({
    map: texCarbon,
    color: 0xffffff,
    metalness: 0.35,
    roughness: 0.36,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });
  const gunmetal = new THREE.MeshPhysicalMaterial({
    color: 0x3b424e,
    metalness: 0.88,
    roughness: 0.26,
    clearcoat: 0.2,
  });
  const pearl = new THREE.MeshPhysicalMaterial({
    color: 0xe6eaf0,
    metalness: 0.25,
    roughness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  const bronze = new THREE.MeshPhysicalMaterial({
    color: 0x9e7346,
    metalness: 0.92,
    roughness: 0.26,
  });
  const obsidian = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    metalness: 0.55,
    roughness: 0.42,
  });
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xd4af37,
    metalness: 0.95,
    roughness: 0.18,
  });
  const copper = new THREE.MeshPhysicalMaterial({
    color: 0xc97b4c,
    metalness: 0.9,
    roughness: 0.24,
  });
  const walnut = new THREE.MeshStandardMaterial({
    color: 0x5c3c24,
    roughness: 0.58,
    metalness: 0.04,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: 0x1c2026,
    roughness: 0.88,
    metalness: 0.04,
  });
  const opticalGlass = new THREE.MeshPhysicalMaterial({
    color: 0xcce9f5,
    transparent: true,
    opacity: 0.38,
    metalness: 0.1,
    roughness: 0.06,
    clearcoat: 1.0,
    ior: 1.52,
    depthWrite: false,
  });
  const willow = new THREE.MeshStandardMaterial({
    color: 0xd2a873,
    roughness: 0.52,
    metalness: 0.02,
  });
  const bamboo = new THREE.MeshStandardMaterial({
    color: 0xb98d48,
    roughness: 0.48,
    metalness: 0.05,
  });
  const crimson = new THREE.MeshPhysicalMaterial({
    color: 0xb42336,
    metalness: 0.42,
    roughness: 0.22,
    clearcoat: 0.85,
  });
  const skyGloss = new THREE.MeshPhysicalMaterial({
    color: 0x2692d8,
    metalness: 0.18,
    roughness: 0.2,
    clearcoat: 0.85,
  });

  const allMats = [
    titanium,
    graphite,
    carbon,
    gunmetal,
    pearl,
    bronze,
    obsidian,
    gold,
    copper,
    walnut,
    rubber,
    opticalGlass,
    willow,
    bamboo,
    crimson,
    skyGloss,
  ];

  return {
    titanium,
    graphite,
    carbon,
    gunmetal,
    pearl,
    bronze,
    obsidian,
    gold,
    copper,
    walnut,
    rubber,
    opticalGlass,
    willow,
    bamboo,
    crimson,
    skyGloss,
    textures,
    dispose: () => {
      allMats.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

function makeAccentMat(hex: number, intensity = 1.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: intensity,
    roughness: 0.22,
    metalness: 0.3,
  });
}

function extrudeProfile(pts: [number, number][], depth: number, bevel = 0.012): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Builds a stylized, fictional, game-only 3D weapon model oriented along +X (front) and centered
 * cleanly around origin so camera orbiting, zooming, and turntable rotation feel balanced.
 */
export function createShowcaseWeaponModel(
  weaponId: WeaponId,
  mats: ArmoryMaterialSet,
): THREE.Group {
  const root = new THREE.Group();

  const addShadow = (obj: THREE.Object3D) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  };

  if (weaponId === 'pulse_sidearm') {
    const amber = makeAccentMat(0xf59e0b, 1.5);
    const body = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.44, 0.02],
          [0.42, 0.02],
          [0.52, 0.14],
          [0.46, 0.24],
          [-0.36, 0.24],
          [-0.48, 0.12],
        ],
        0.13,
        0.015,
      ),
      mats.titanium,
    );
    const underFrame = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.32, -0.05],
          [0.36, -0.05],
          [0.4, 0.04],
          [-0.34, 0.04],
        ],
        0.1,
        0.01,
      ),
      mats.obsidian,
    );
    const grip = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.32, -0.03],
          [-0.1, -0.03],
          [-0.2, -0.42],
          [-0.42, -0.4],
        ],
        0.11,
        0.014,
      ),
      mats.rubber,
    );
    const guard = new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.016, 8, 16, Math.PI * 1.15),
      mats.obsidian,
    );
    guard.position.set(-0.02, -0.09, 0);
    guard.rotation.z = -Math.PI * 0.9;

    const topStripL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.018), amber);
    topStripL.position.set(0.05, 0.18, 0.082);
    const topStripR = topStripL.clone();
    topStripR.position.z = -0.082;

    const frontEmitter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.055, 0.14, 16),
      mats.gold,
    );
    frontEmitter.rotation.z = Math.PI / 2;
    frontEmitter.position.set(0.5, 0.13, 0);

    const emitterCore = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.16, 12), amber);
    emitterCore.rotation.z = Math.PI / 2;
    emitterCore.position.set(0.51, 0.13, 0);

    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.09), mats.gold);
    rearSight.position.set(-0.28, 0.27, 0);
    const baseCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.125), mats.gold);
    baseCap.position.set(-0.31, -0.42, 0);

    root.add(body, underFrame, grip, guard, topStripL, topStripR, frontEmitter, emitterCore, rearSight, baseCap);
    root.scale.setScalar(1.38);
  } else if (weaponId === 'chrono_smg') {
    const cyan = makeAccentMat(0x38bdf8, 1.75);
    const chassis = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.62, -0.06],
          [0.52, -0.06],
          [0.64, 0.1],
          [0.52, 0.26],
          [-0.54, 0.26],
          [-0.68, 0.12],
        ],
        0.16,
        0.016,
      ),
      mats.graphite,
    );
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.1), mats.obsidian);
    topRail.position.set(-0.04, 0.29, 0);

    const coreGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.18), mats.opticalGlass);
    coreGlassL.position.set(0.14, 0.12, 0);
    const coreCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 14), cyan);
    coreCoil.rotation.z = Math.PI / 2;
    coreCoil.position.set(0.14, 0.12, 0);

    const grip = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.28, -0.04],
          [-0.1, -0.04],
          [-0.18, -0.4],
          [-0.36, -0.38],
        ],
        0.12,
        0.012,
      ),
      mats.rubber,
    );
    const frontHandle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.1), mats.rubber);
    frontHandle.position.set(0.34, -0.16, 0);
    frontHandle.rotation.z = -0.14;

    const powerCell = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.1), mats.carbon);
    powerCell.position.set(0.08, -0.22, 0);
    const cellGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.11), cyan);
    cellGlow.position.set(0.08, -0.22, 0);

    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.26, 16), mats.obsidian);
    shroud.rotation.z = Math.PI / 2;
    shroud.position.set(0.68, 0.1, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 8, 20), cyan);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0.76, 0.1, 0);

    const stockStrut = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.1), mats.graphite);
    stockStrut.position.set(-0.82, 0.12, 0);
    const stockPad = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.12), mats.rubber);
    stockPad.position.set(-1.0, 0.05, 0);

    root.add(chassis, topRail, coreGlassL, coreCoil, grip, frontHandle, powerCell, cellGlow, shroud, ring, stockStrut, stockPad);
    root.scale.setScalar(1.06);
  } else if (weaponId === 'nova_scatter') {
    const copperGlow = makeAccentMat(0xfb923c, 1.5);
    const receiver = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.55, -0.05],
          [0.45, -0.05],
          [0.54, 0.12],
          [0.46, 0.24],
          [-0.48, 0.24],
          [-0.58, 0.1],
        ],
        0.19,
        0.016,
      ),
      mats.gunmetal,
    );
    const walnutSide = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.215), mats.walnut);
    walnutSide.position.set(-0.18, 0.08, 0);

    const twinUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.72, 16), mats.gunmetal);
    twinUpper.rotation.z = Math.PI / 2;
    twinUpper.position.set(0.72, 0.14, 0);

    const twinLower = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.66, 16), mats.obsidian);
    twinLower.rotation.z = Math.PI / 2;
    twinLower.position.set(0.69, 0.02, 0);

    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.18), mats.walnut);
    pump.position.set(0.5, -0.05, 0);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.17), mats.copper);
    collar.position.set(0.95, 0.08, 0);
    const glowBarL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.022, 0.02), copperGlow);
    glowBarL.position.set(0.68, 0.08, 0.085);
    const glowBarR = glowBarL.clone();
    glowBarR.position.z = -0.085;

    const stock = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.52, -0.02],
          [-1.08, -0.18],
          [-1.12, 0.08],
          [-0.56, 0.18],
        ],
        0.13,
        0.015,
      ),
      mats.walnut,
    );
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.14), mats.rubber);
    buttPad.position.set(-1.12, -0.05, 0);

    const grip = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.4, -0.04],
          [-0.22, -0.04],
          [-0.36, -0.34],
          [-0.5, -0.3],
        ],
        0.12,
        0.014,
      ),
      mats.rubber,
    );

    root.add(receiver, walnutSide, twinUpper, twinLower, pump, collar, glowBarL, glowBarR, stock, buttPad, grip);
    root.scale.setScalar(0.96);
  } else if (weaponId === 'cobalt_carbine') {
    const goldGlow = makeAccentMat(0xd4af37, 1.45);
    const body = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.58, -0.04],
          [0.54, -0.04],
          [0.62, 0.12],
          [0.56, 0.26],
          [-0.52, 0.26],
          [-0.62, 0.12],
        ],
        0.16,
        0.015,
      ),
      mats.carbon,
    );
    const goldInlayL = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.026, 0.016), mats.gold);
    goldInlayL.position.set(0.0, 0.18, 0.095);
    const goldInlayR = goldInlayL.clone();
    goldInlayR.position.z = -0.095;

    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.13), mats.obsidian);
    frontRail.position.set(0.76, 0.1, 0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.42, 16), mats.gold);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(1.06, 0.12, 0);

    const railGlowL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.018, 0.016), goldGlow);
    railGlowL.position.set(0.76, 0.1, 0.072);
    const railGlowR = railGlowL.clone();
    railGlowR.position.z = -0.072;

    // Stylized holo optic frame
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.11), mats.obsidian);
    opticBase.position.set(-0.02, 0.29, 0);
    const opticFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.11), mats.gold);
    opticFrame.position.set(-0.02, 0.37, 0);
    const opticLens = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 0.08), mats.opticalGlass);
    opticLens.position.set(-0.02, 0.37, 0);

    const mag = new THREE.Mesh(
      extrudeProfile(
        [
          [0.14, -0.04],
          [0.29, -0.04],
          [0.37, -0.44],
          [0.21, -0.44],
        ],
        0.1,
        0.012,
      ),
      mats.obsidian,
    );
    const grip = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.36, -0.03],
          [-0.2, -0.03],
          [-0.3, -0.38],
          [-0.46, -0.35],
        ],
        0.11,
        0.012,
      ),
      mats.rubber,
    );
    const stock = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.58, 0.02],
          [-1.08, -0.06],
          [-1.1, 0.2],
          [-0.58, 0.22],
        ],
        0.12,
        0.014,
      ),
      mats.carbon,
    );
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.13), mats.gold);
    butt.position.set(-1.12, 0.07, 0);

    root.add(
      body,
      goldInlayL,
      goldInlayR,
      frontRail,
      barrel,
      railGlowL,
      railGlowR,
      opticBase,
      opticFrame,
      opticLens,
      mag,
      grip,
      stock,
      butt,
    );
    root.scale.setScalar(0.92);
  } else if (weaponId === 'aero_marksman') {
    const emerald = makeAccentMat(0x34d399, 1.65);
    const chassis = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.64, -0.03],
          [0.58, -0.03],
          [0.68, 0.1],
          [0.62, 0.21],
          [-0.58, 0.21],
          [-0.7, 0.09],
        ],
        0.15,
        0.016,
      ),
      mats.pearl,
    );
    const railUpper = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.055, 0.07), mats.graphite);
    railUpper.position.set(0.98, 0.16, 0);
    const railLower = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.048, 0.07), mats.graphite);
    railLower.position.set(0.95, 0.04, 0);
    const coreLine = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.045), emerald);
    coreLine.position.set(0.95, 0.1, 0);

    // Long sculpted showcase optic
    const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.08), mats.obsidian);
    scopeMount.position.set(0.0, 0.25, 0);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.56, 20), mats.graphite);
    scopeTube.rotation.z = Math.PI / 2;
    scopeTube.position.set(0.02, 0.34, 0);
    const scopeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.054, 0.18, 20), mats.obsidian);
    scopeBell.rotation.z = Math.PI / 2;
    scopeBell.position.set(0.32, 0.34, 0);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 18), emerald);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(0.41, 0.34, 0);

    const stock = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.64, -0.02],
          [-1.22, -0.1],
          [-1.24, 0.18],
          [-0.64, 0.19],
        ],
        0.13,
        0.015,
      ),
      mats.pearl,
    );
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.12), mats.rubber);
    cheek.position.set(-0.96, 0.21, 0);
    const grip = new THREE.Mesh(
      extrudeProfile(
        [
          [-0.4, -0.03],
          [-0.24, -0.03],
          [-0.36, -0.34],
          [-0.5, -0.31],
        ],
        0.11,
        0.012,
      ),
      mats.rubber,
    );

    root.add(chassis, railUpper, railLower, coreLine, scopeMount, scopeTube, scopeBell, lens, stock, cheek, grip);
    root.scale.setScalar(0.84);
  } else if (weaponId === 'zenith_launcher') {
    const solar = makeAccentMat(0xfacc15, 1.85);
    const mainTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.21, 1.38, 24),
      mats.bronze,
    );
    mainTube.rotation.z = Math.PI / 2;
    mainTube.position.set(0.04, 0.1, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.28, 0.4), mats.obsidian);
    sleeve.position.set(-0.04, 0.04, 0);

    const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 12, 28), solar);
    halo1.rotation.y = Math.PI / 2;
    halo1.position.set(0.68, 0.1, 0);
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 10, 28), mats.gold);
    halo2.rotation.y = Math.PI / 2;
    halo2.position.set(0.45, 0.1, 0);
    const halo3 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 10, 28), mats.gold);
    halo3.rotation.y = Math.PI / 2;
    halo3.position.set(-0.56, 0.1, 0);

    const plasmaCore = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 18), solar);
    plasmaCore.position.set(0.72, 0.1, 0);

    const topSight = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.12), mats.gold);
    topSight.position.set(0.06, 0.34, 0);
    const gripBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.12), mats.rubber);
    gripBack.position.set(-0.18, -0.22, 0);
    gripBack.rotation.z = -0.18;
    const gripFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.12), mats.rubber);
    gripFront.position.set(0.32, -0.2, 0);
    gripFront.rotation.z = 0.16;

    root.add(mainTube, sleeve, halo1, halo2, halo3, plasmaCore, topSight, gripBack, gripFront);
    root.scale.setScalar(0.95);
  } else if (weaponId === 'protective_vest') {
    const blueLine = makeAccentMat(0x60a5fa, 1.3);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.34), mats.obsidian);
    torso.position.y = 0.02;
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.4), mats.graphite);
    chestPlate.position.set(0, 0.16, 0);
    const lowerPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.38), mats.graphite);
    lowerPlate.position.set(0, -0.2, 0);
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.32), mats.rubber);
    strapL.position.set(-0.22, 0.48, 0);
    const strapR = strapL.clone();
    strapR.position.x = 0.22;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.028, 0.415), blueLine);
    stripe.position.set(0, 0.02, 0);
    const buckleL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.39), mats.gold);
    buckleL.position.set(-0.28, -0.2, 0);
    const buckleR = buckleL.clone();
    buckleR.position.x = 0.28;
    root.add(torso, chestPlate, lowerPlate, strapL, strapR, stripe, buckleL, buckleR);
    root.scale.setScalar(1.08);
  } else if (weaponId === 'foam_blaster') {
    const coral = makeAccentMat(0xfb7185, 1.25);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.18), mats.skyGloss);
    body.position.set(0.04, 0.08, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.14), mats.rubber);
    grip.position.set(-0.22, -0.2, 0);
    grip.rotation.z = -0.22;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 16), mats.obsidian);
    drum.position.set(0.12, -0.1, 0);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.22, 16), coral);
    muzzle.rotation.z = Math.PI / 2;
    muzzle.position.set(0.6, 0.1, 0);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.1), mats.pearl);
    sight.position.set(0.02, 0.25, 0);
    root.add(body, grip, drum, muzzle, sight);
    root.scale.setScalar(1.18);
  } else if (weaponId === 'pataka_launcher') {
    const goldGlow = makeAccentMat(0xfacc15, 1.4);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 1.38, 20), mats.crimson);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0, 0.06, 0);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 10, 24), mats.gold);
    ring1.rotation.y = Math.PI / 2;
    ring1.position.set(0.58, 0.06, 0);
    const ring2 = ring1.clone();
    ring2.position.x = -0.45;
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.12, 18), goldGlow);
    tip.rotation.z = Math.PI / 2;
    tip.position.set(0.7, 0.06, 0);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.3, 0.11), mats.rubber);
    grip.position.set(-0.1, -0.18, 0);
    grip.rotation.z = -0.15;
    root.add(tube, ring1, ring2, tip, grip);
    root.scale.setScalar(1.0);
  } else if (weaponId === 'shock_baton') {
    const cyan = makeAccentMat(0x22d3ee, 1.8);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.42, 16), mats.rubber);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(-0.46, 0, 0);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), mats.obsidian);
    guard.rotation.z = Math.PI / 2;
    guard.position.set(-0.24, 0, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.92, 16), mats.graphite);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(0.24, 0, 0);
    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.046, 0.22, 16), cyan);
    emitter.rotation.z = Math.PI / 2;
    emitter.position.set(0.78, 0, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 8, 18), cyan);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(0.84, 0, 0);
    root.add(grip, guard, shaft, emitter, ring);
    root.scale.setScalar(1.08);
  } else if (weaponId === 'cricket_bat') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.56, 14), mats.obsidian);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(-0.56, 0, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.22, 0.09), mats.willow);
    blade.position.set(0.22, 0, 0);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.125), mats.willow);
    spine.position.set(0.2, 0, 0);
    const sticker = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.17, 0.132), mats.gold);
    sticker.position.set(0.18, 0, 0);
    root.add(handle, blade, spine, sticker);
    root.scale.setScalar(1.08);
  } else if (weaponId === 'bamboo_lathi') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 1.85, 16), mats.bamboo);
    staff.rotation.z = Math.PI / 2;
    root.add(staff);
    for (const bx of [-0.62, -0.2, 0.24, 0.65]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.01, 8, 16), mats.gold);
      band.rotation.y = Math.PI / 2;
      band.position.x = bx;
      root.add(band);
    }
    root.scale.setScalar(0.96);
  } else {
    // Arcade Fists display glove/wrap emblem
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.28), mats.pearl);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.31), mats.gold);
    knuckle.position.set(0, 0.1, 0);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.24, 16), mats.obsidian);
    wrist.position.set(0, -0.26, 0);
    root.add(wrap, knuckle, wrist);
    root.scale.setScalar(1.1);
  }

  addShadow(root);
  return root;
}

export interface ArmoryShowroomHandle {
  group: THREE.Group;
  turntable: THREE.Group;
  weaponAnchor: THREE.Group;
  shopkeeperRig: CharacterRig;
  celebrationRing: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds a sleek, modern gun store interior with polished terrazzo floor, walnut slat walls,
 * illuminated glass display cases, stocked wall shelves, track lighting, marble counter, and
 * a professional shopkeeper behind the counter.
 */
export function buildArmoryShowroomScene(
  renderer: THREE.WebGLRenderer,
  mats: ArmoryMaterialSet,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): ArmoryShowroomHandle {
  const group = new THREE.Group();
  const extraTextures: THREE.Texture[] = [];
  const extraMats: THREE.Material[] = [];
  const extraGeos: THREE.BufferGeometry[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    extraGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMats.push(m);
    return m;
  };

  const floorTex = makeTerrazzoFloorTexture();
  floorTex.anisotropy = maxAnisotropy;
  extraTextures.push(floorTex);

  const slatTex = makeWalnutSlatTexture();
  slatTex.anisotropy = maxAnisotropy;
  extraTextures.push(slatTex);

  const signTex = makeStoreSignTexture('STREETVERSE ARMORY');
  signTex.anisotropy = maxAnisotropy;
  extraTextures.push(signTex);

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.26,
      metalness: 0.22,
    }),
  );
  const wallDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b24,
      roughness: 0.72,
      metalness: 0.1,
    }),
  );
  const slatWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: slatTex,
      roughness: 0.62,
      metalness: 0.05,
    }),
  );
  const counterMarbleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e242e,
      roughness: 0.2,
      metalness: 0.15,
      clearcoat: 0.75,
    }),
  );
  const warmLedMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xf7dca0 }),
  );
  const coolLedMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xcbe8ff }),
  );
  const glassCaseMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.18,
      roughness: 0.05,
      metalness: 0.08,
      depthWrite: false,
    }),
  );

  // 1. Floor + Brass Floor Inlay Frame
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18, 16)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.82;
  floor.receiveShadow = true;
  group.add(floor);

  const inlayOuter = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.72, 1.78, 48)), mats.gold);
  inlayOuter.rotation.x = -Math.PI / 2;
  inlayOuter.position.y = -0.8;
  group.add(inlayOuter);

  // 2. Room Enclosure (Back wall + Walnut Slat Wings + Side Walls + Ceiling)
  const backWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 6.2, 0.3)), wallDarkMat);
  backWall.position.set(0, 2.28, -5.2);
  backWall.receiveShadow = true;
  group.add(backWall);

  const slatLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 5.2, 0.12)), slatWallMat);
  slatLeft.position.set(-5.2, 2.0, -5.0);
  const slatRight = slatLeft.clone();
  slatRight.position.x = 5.2;
  group.add(slatLeft, slatRight);

  const sideWallL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 6.2, 16)), wallDarkMat);
  sideWallL.position.set(-7.6, 2.28, 0.4);
  const sideWallR = sideWallL.clone();
  sideWallR.position.x = 7.6;
  group.add(sideWallL, sideWallR);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 0.3, 16)), wallDarkMat);
  ceiling.position.set(0, 5.1, 0.4);
  group.add(ceiling);

  // Overhead stylish sign on back wall
  const signBoard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 0.78, 0.08)),
    trackMat(new THREE.MeshBasicMaterial({ map: signTex })),
  );
  signBoard.position.set(0, 3.35, -4.96);
  group.add(signBoard);

  // Overhead Track Lights
  for (const lz of [-2.4, 0.0, 2.2]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.6, 0.08, 0.14)), mats.obsidian);
    rail.position.set(0, 4.72, lz);
    group.add(rail);
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.8, 0.03, 0.06)), lz === 0 ? warmLedMat : coolLedMat);
    strip.position.set(0, 4.66, lz);
    group.add(strip);
    for (const sx of [-2.8, 0, 2.8]) {
      const can = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 12)), mats.obsidian);
      can.position.set(sx, 4.55, lz);
      can.rotation.x = lz < 0 ? 0.35 : -0.25;
      group.add(can);
    }
  }

  // 3. Illuminated Back Display Shelves with Fictional Weapon Silhouettes
  const shelfWeaponIds: WeaponId[] = [
    'cobalt_carbine',
    'aero_marksman',
    'chrono_smg',
    'nova_scatter',
    'pulse_sidearm',
    'zenith_launcher',
  ];
  for (let row = 0; row < 2; row++) {
    const sy = row === 0 ? 1.55 : 2.38;
    const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 0.08, 0.65)), mats.obsidian);
    shelf.position.set(0, sy, -4.75);
    group.add(shelf);
    const led = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.6, 0.025, 0.04)), warmLedMat);
    led.position.set(0, sy + 0.045, -4.95);
    group.add(led);

    for (let i = 0; i < 3; i++) {
      const wId = shelfWeaponIds[row * 3 + i];
      const prop = createShowcaseWeaponModel(wId, mats);
      prop.scale.multiplyScalar(0.56);
      prop.position.set((i - 1) * 2.15, sy + 0.34, -4.68);
      prop.rotation.y = 0.12;
      group.add(prop);
    }
  }

  // 4. Rear Boutique Marble Counter & Professional Shopkeeper
  const counterBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.98, 0.95)), counterMarbleMat);
  counterBase.position.set(0, -0.33, -2.95);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;
  group.add(counterBase);

  const counterTopTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.68, 0.05, 1.02)), mats.gold);
  counterTopTrim.position.set(0, 0.17, -2.95);
  group.add(counterTopTrim);

  const counterGlassTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.28, 0.72)), glassCaseMat);
  counterGlassTop.position.set(0, 0.34, -2.95);
  group.add(counterGlassTop);

  // Subtle decorative gear boxes under glass counter
  const caseDisplayLeft = createShowcaseWeaponModel('pulse_sidearm', mats);
  caseDisplayLeft.scale.multiplyScalar(0.45);
  caseDisplayLeft.position.set(-1.35, 0.31, -2.95);
  caseDisplayLeft.rotation.x = -0.35;
  group.add(caseDisplayLeft);
  const caseDisplayRight = createShowcaseWeaponModel('shock_baton', mats);
  caseDisplayRight.scale.multiplyScalar(0.45);
  caseDisplayRight.position.set(1.35, 0.31, -2.95);
  caseDisplayRight.rotation.x = -0.35;
  group.add(caseDisplayRight);

  // Professional Shopkeeper behind the counter
  const charMats = createMaterialLibrary(renderer, isSoftwareGl);
  const shopkeeperRig = createCharacterModel(charMats, {
    role: 'shopkeeper',
    variant: 1,
  });
  const blazerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.08 }),
  );
  shopkeeperRig.torso.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (m.position.y > 0.05 || m.geometry.type === 'BoxGeometry') {
        m.material = blazerMat;
      }
    }
  });
  shopkeeperRig.group.position.set(0, -0.82, -3.9);
  shopkeeperRig.group.scale.setScalar(1.06);
  group.add(shopkeeperRig.group);

  // 5. Flanking Left & Right Glass Display Cases
  for (const side of [-1, 1]) {
    const cx = side * 4.55;
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.92, 3.8)), counterMarbleMat);
    base.position.set(cx, -0.36, -0.8);
    base.receiveShadow = true;
    base.castShadow = true;
    group.add(base);

    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.045, 3.86)), mats.gold);
    trim.position.set(cx, 0.12, -0.8);
    group.add(trim);

    const glassBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 0.85, 3.68)), glassCaseMat);
    glassBox.position.set(cx, 0.58, -0.8);
    glassBox.renderOrder = 3;
    group.add(glassBox);

    const caseLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.03, 3.4)), warmLedMat);
    caseLed.position.set(cx, 0.98, -0.8);
    group.add(caseLed);

    const displayItem = createShowcaseWeaponModel(side < 0 ? 'nova_scatter' : 'cobalt_carbine', mats);
    displayItem.scale.multiplyScalar(0.62);
    displayItem.position.set(cx, 0.45, -0.8);
    displayItem.rotation.y = Math.PI / 2;
    group.add(displayItem);
  }

  // 6. Center Inspection Turntable Plinth
  const turntable = new THREE.Group();
  turntable.position.set(0, -0.82, 0.25);
  group.add(turntable);

  const plinthLower = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.42, 1.54, 0.24, 48)),
    counterMarbleMat,
  );
  plinthLower.position.y = 0.12;
  plinthLower.receiveShadow = true;
  turntable.add(plinthLower);

  const plinthGold = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.4, 0.024, 12, 64)),
    mats.gold,
  );
  plinthGold.rotation.x = Math.PI / 2;
  plinthGold.position.y = 0.25;
  turntable.add(plinthGold);

  const plinthTop = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.36, 1.38, 0.04, 48)),
    mats.obsidian,
  );
  plinthTop.position.y = 0.26;
  plinthTop.receiveShadow = true;
  turntable.add(plinthTop);

  // Subtle twin-prong clear acrylic stand supporting the inspected weapon
  const standBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.035, 0.28)), glassCaseMat);
  standBase.position.set(0, 0.3, 0);
  const standL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.42, 0.12)), glassCaseMat);
  standL.position.set(-0.28, 0.5, 0);
  const standR = standL.clone();
  standR.position.x = 0.28;
  turntable.add(standBase, standL, standR);

  // Weapon Anchor above the plinth
  const weaponAnchor = new THREE.Group();
  weaponAnchor.position.set(0, 0.96, 0);
  turntable.add(weaponAnchor);

  // Celebration Ring for smooth purchase animation
  const celebrationRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.95, 0.032, 12, 48)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf1dc8f,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    ),
  );
  celebrationRing.rotation.x = Math.PI / 2;
  celebrationRing.position.set(0, 0.32, 0);
  celebrationRing.visible = false;
  turntable.add(celebrationRing);

  return {
    group,
    turntable,
    weaponAnchor,
    shopkeeperRig,
    celebrationRing,
    dispose: () => {
      extraGeos.forEach((g) => g.dispose());
      extraMats.forEach((m) => m.dispose());
      extraTextures.forEach((t) => t.dispose());
      charMats.dispose();
    },
  };
}
