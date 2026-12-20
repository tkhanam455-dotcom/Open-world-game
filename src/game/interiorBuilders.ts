import * as THREE from 'three';
import {
  BoxCollider,
  InteractableTarget,
  InteriorKind,
  NpcRole,
  PLAYER_NAME,
  ShopItem,
} from './types';
import { MaterialLibrary } from './materials';
import { CharacterRig, createCharacterModel, animateCharacterRig } from './models';

export const INTERIOR_ORIGIN_X = 1200;
export const INTERIOR_ORIGIN_Z = 0;

export interface InteriorNpcActor {
  rig: CharacterRig;
  homeX: number;
  homeZ: number;
  yaw: number;
  sitting: boolean;
  pose: 'none' | 'talking' | 'drink' | 'browse_phone' | 'sweep' | 'wave';
  speed: number;
  patrolOffset?: number;
  patrolAxis?: 'x' | 'z';
  patrolPhase?: number;
}

export interface InteriorRoomBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ceilingY: number;
}

export interface BuiltInterior {
  group: THREE.Group;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
  exitDoorPivot: THREE.Group;
  exitDoorIsGlass: boolean;
  roomBounds: InteriorRoomBounds;
  colliders: BoxCollider[];
  interactables: InteractableTarget[];
  npcs: InteriorNpcActor[];
  ceilingFans: THREE.Group[];
  lights: THREE.Light[];
  skyBgHex: number;
  dispose: () => void;
}

export interface InteriorBuildContext {
  mats: MaterialLibrary;
  renderer: THREE.WebGLRenderer;
  isSoftwareGl: boolean;
  interiorId: string;
  kind: InteriorKind;
  nameBn: string;
  nameEn: string;
  subtitleBn: string;
  shopItems?: ShopItem[];
}

// ============================================================================
// PROCEDURAL BENGALI SIGNS, TILES, WOOD & BLACKBOARD TEXTURE HELPERS
// Zero external asset dependencies — every texture is created on demand and
// disposed cleanly when exiting the interior.
// ============================================================================

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAniso));
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function makeSignMesh(
  texList: THREE.Texture[],
  matList: THREE.Material[],
  geoList: THREE.BufferGeometry[],
  maxAniso: number,
  bg: string,
  border: string,
  textCol: string,
  lineBn: string,
  lineEn: string,
  w: number,
  h: number,
): THREE.Mesh {
  const tex = makeCanvasTex(
    512,
    160,
    (ctx, cw, ch) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cw, ch);
      ctx.strokeStyle = border;
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, cw - 16, ch - 16);
      ctx.fillStyle = textCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 44px "Noto Sans Bengali", "Hind Siliguri", sans-serif';
      ctx.fillText(lineBn, cw / 2, ch * 0.41);
      ctx.font = 'bold 20px sans-serif';
      ctx.globalAlpha = 0.88;
      ctx.fillText(lineEn, cw / 2, ch * 0.76);
      ctx.globalAlpha = 1;
    },
    maxAniso,
  );
  texList.push(tex);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.45,
    metalness: 0.05,
  });
  matList.push(mat);
  const geo = new THREE.PlaneGeometry(w, h);
  geoList.push(geo);
  return new THREE.Mesh(geo, mat);
}

function makeTileTexture(
  texList: THREE.Texture[],
  maxAniso: number,
  colA: string,
  colB: string,
  grout: string,
  rx: number,
  ry: number,
): THREE.CanvasTexture {
  const tex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = grout;
      ctx.fillRect(0, 0, w, h);
      const half = w / 2;
      ctx.fillStyle = colA;
      ctx.fillRect(4, 4, half - 8, half - 8);
      ctx.fillRect(half + 4, half + 4, half - 8, half - 8);
      ctx.fillStyle = colB;
      ctx.fillRect(half + 4, 4, half - 8, half - 8);
      ctx.fillRect(4, half + 4, half - 8, half - 8);
      // subtle mosaic speckles
      ctx.fillStyle = 'rgba(0,0,0,0.045)';
      for (let i = 0; i < 90; i++) {
        const px = (i * 73) % w;
        const py = (i * 137) % h;
        ctx.fillRect(px, py, 3, 3);
      }
    },
    maxAniso,
    rx,
    ry,
  );
  texList.push(tex);
  return tex;
}

function makeWoodTexture(
  texList: THREE.Texture[],
  maxAniso: number,
  base: string,
  grain: string,
  rx = 2,
  ry = 2,
): THREE.CanvasTexture {
  const tex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = grain;
      ctx.lineWidth = 2;
      for (let y = 0; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.globalAlpha = 0.3;
        for (let g = 6; g < 28; g += 8) {
          ctx.beginPath();
          ctx.moveTo(0, y + g);
          ctx.bezierCurveTo(w * 0.3, y + g + 2, w * 0.7, y + g - 2, w, y + g);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    },
    maxAniso,
    rx,
    ry,
  );
  texList.push(tex);
  return tex;
}

function makeNakshiQuiltTexture(texList: THREE.Texture[], maxAniso: number): THREE.CanvasTexture {
  const tex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      // Diamond lotus motifs
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const cx = 56 + c * 72;
          const cy = 56 + r * 72;
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.moveTo(cx, cy - 18);
          ctx.lineTo(cx + 18, cy);
          ctx.lineTo(cx, cy + 18);
          ctx.lineTo(cx - 18, cy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(cx, cy, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    maxAniso,
  );
  texList.push(tex);
  return tex;
}

function makeBlackboardTexture(texList: THREE.Texture[], maxAniso: number): THREE.CanvasTexture {
  const tex = makeCanvasTex(
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#143827';
      ctx.fillRect(0, 0, w, h);
      // Chalk dust smudge
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(40, 28, 430, 190);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = 'bold 28px "Noto Sans Bengali", sans-serif';
      ctx.fillText('আজকের পাঠ: গণিত ও বাংলা', 28, 48);
      ctx.font = '22px "Noto Sans Bengali", sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText('অ আ ই ঈ উ ঊ ঋ এ ঐ ও ঔ', 28, 98);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('সূত্র: (a + b)² = a² + 2ab + b²', 28, 146);
      ctx.fillStyle = '#86efac';
      ctx.fillText('১। ২৫ × ৪ = ১০০    ২। ১৪৪ ÷ ১২ = ১২', 28, 196);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '18px "Noto Sans Bengali", sans-serif';
      ctx.fillText('সবাই মনোযোগ দাও!', 340, 232);
    },
    maxAniso,
  );
  texList.push(tex);
  return tex;
}

function makeRugTexture(texList: THREE.Texture[], maxAniso: number): THREE.CanvasTexture {
  const tex = makeCanvasTex(
    256,
    192,
    (ctx, w, h) => {
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(w / 2, 38);
      ctx.lineTo(w - 58, h / 2);
      ctx.lineTo(w / 2, h - 38);
      ctx.lineTo(58, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
      ctx.fill();
    },
    maxAniso,
  );
  texList.push(tex);
  return tex;
}

function makeComputerScreenTexture(texList: THREE.Texture[], maxAniso: number): THREE.CanvasTexture {
  const tex = makeCanvasTex(
    256,
    160,
    (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, w, 24);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('STREETVERSE CORP · DASHBOARD', 12, 16);
      // mini chart bars
      const cols = ['#22c55e', '#38bdf8', '#f59e0b', '#a855f7', '#22c55e'];
      cols.forEach((c, idx) => {
        ctx.fillStyle = c;
        const bh = 28 + ((idx * 23) % 62);
        ctx.fillRect(24 + idx * 42, 128 - bh, 26, bh);
      });
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(16, 136, w - 32, 6);
    },
    maxAniso,
  );
  texList.push(tex);
  return tex;
}

// ============================================================================
// SHARED GROCERY / TEA / RESTAURANT / CLOTHES SHOP ITEM CATALOGS
// ============================================================================

const INDOOR_TEA_ITEMS: ShopItem[] = [
  { id: 'cha_milk', nameBn: 'গরম দুধ চা', nameEn: 'Hot Milk Cha', price: 10, healthGain: 10, energyGain: 24, hungerGain: 10, description: 'Steaming sweet Bangladeshi milk tea' },
  { id: 'cha_malai', nameBn: 'মালাই চা', nameEn: 'Malai Cha', price: 25, healthGain: 14, energyGain: 32, hungerGain: 16, description: 'Rich creamy Dhaka-style malai cha' },
  { id: 'singara_in', nameBn: 'গরম সিঙ্গারা', nameEn: 'Hot Singara', price: 15, healthGain: 12, energyGain: 18, hungerGain: 28, description: 'Crispy potato pastry' },
  { id: 'biscuit_in', nameBn: 'টোস্ট বিস্কুট', nameEn: 'Toast Biscuit', price: 10, healthGain: 6, energyGain: 12, hungerGain: 16, description: 'Dipping bakery biscuit' },
];

const INDOOR_GROCERY_ITEMS: ShopItem[] = [
  { id: 'chips_in', nameBn: 'মসলা চিপস', nameEn: 'Masala Chips', price: 20, healthGain: 8, energyGain: 16, hungerGain: 20, description: 'Crunchy local spice chips' },
  { id: 'water_in', nameBn: 'মিনারেল পানি', nameEn: 'Mineral Water', price: 20, healthGain: 12, energyGain: 22, hungerGain: 6, description: 'Chilled bottled water' },
  { id: 'cake_in', nameBn: 'চকোলেট কেক', nameEn: 'Chocolate Cake', price: 35, healthGain: 12, energyGain: 26, hungerGain: 28, description: 'Sweet bakery slice' },
  { id: 'drink_in', nameBn: 'ঠান্ডা লাচ্ছি / ড্রিংক', nameEn: 'Cold Drink', price: 30, healthGain: 10, energyGain: 28, hungerGain: 12, description: 'Chilled soda from the fridge' },
];

const INDOOR_RESTAURANT_ITEMS: ShopItem[] = [
  { id: 'kacchi_biryani', nameBn: 'নবাবী কাচ্চি বিরিয়ানি', nameEn: 'Nawabi Kacchi Biryani', price: 180, healthGain: 35, energyGain: 55, hungerGain: 65, description: 'Aromatic basmati rice with tender spice' },
  { id: 'morog_polao', nameBn: 'মোরগ পোলাও', nameEn: 'Morog Polao', price: 140, healthGain: 28, energyGain: 45, hungerGain: 55, description: 'Classic Bangladeshi chicken polao' },
  { id: 'borhani', nameBn: 'স্পেশাল বোরহানি', nameEn: 'Special Borhani', price: 45, healthGain: 15, energyGain: 30, hungerGain: 15, description: 'Spiced mint-yogurt drink' },
  { id: 'firni', nameBn: 'রসালো ফিরনি', nameEn: 'Sweet Firni', price: 50, healthGain: 12, energyGain: 25, hungerGain: 22, description: 'Chilled saffron rice pudding' },
];

const INDOOR_CLOTHING_ITEMS: ShopItem[] = [
  {
    id: 'outfit_white_panjabi',
    nameBn: 'সাদা সুতির পাঞ্জাবি',
    nameEn: 'White Cotton Panjabi',
    price: 260,
    energyGain: 10,
    hungerGain: 0,
    description: 'Traditional crisp white panjabi',
    itemKind: 'clothing',
    wardrobeSlot: 'outfit',
    equipValue: 'white_panjabi',
  },
  {
    id: 'outfit_royal_panjabi',
    nameBn: 'রয়েল ব্লু পাঞ্জাবি',
    nameEn: 'Royal Blue Panjabi',
    price: 320,
    energyGain: 12,
    hungerGain: 0,
    description: 'Festive embroidered blue panjabi',
    itemKind: 'clothing',
    wardrobeSlot: 'outfit',
    equipValue: 'royal_blue_panjabi',
  },
  {
    id: 'outfit_denim',
    nameBn: 'ডেনিম জ্যাকেট',
    nameEn: 'Street Denim Jacket',
    price: 360,
    energyGain: 12,
    hungerGain: 0,
    description: 'Modern street style jacket',
    itemKind: 'clothing',
    wardrobeSlot: 'outfit',
    equipValue: 'denim_jacket',
  },
  {
    id: 'hat_cricket_cap',
    nameBn: 'ক্রিকেট ক্যাপ',
    nameEn: 'Bangladesh Cap',
    price: 120,
    energyGain: 8,
    hungerGain: 0,
    description: 'Green street sports cap',
    itemKind: 'accessory',
    wardrobeSlot: 'hat',
    equipValue: 'cricket_cap',
  },
];

// ============================================================================
// INTERIOR BUILDER ENTRY POINT
// ============================================================================

export function buildInteriorScene(ctx: InteriorBuildContext): BuiltInterior {
  const { mats, renderer, isSoftwareGl, interiorId, kind, nameBn, nameEn, subtitleBn } = ctx;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const group = new THREE.Group();
  group.position.set(INTERIOR_ORIGIN_X, 0, INTERIOR_ORIGIN_Z);

  const colliders: BoxCollider[] = [];
  const interactables: InteractableTarget[] = [];
  const npcs: InteriorNpcActor[] = [];
  const ceilingFans: THREE.Group[] = [];
  const lights: THREE.Light[] = [];
  const extraTex: THREE.Texture[] = [];
  const extraMat: THREE.Material[] = [];
  const extraGeo: THREE.BufferGeometry[] = [];

  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMat.push(m);
    return m;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    extraGeo.push(g);
    return g;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, cast = false, recv = true): THREE.Mesh => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = cast && !isSoftwareGl;
    m.receiveShadow = recv;
    group.add(m);
    return m;
  };
  const addColliderLocal = (cx: number, cz: number, w: number, d: number, maxY = 2.6) => {
    colliders.push({
      minX: INTERIOR_ORIGIN_X + cx - w / 2,
      maxX: INTERIOR_ORIGIN_X + cx + w / 2,
      minZ: INTERIOR_ORIGIN_Z + cz - d / 2,
      maxZ: INTERIOR_ORIGIN_Z + cz + d / 2,
      maxY,
    });
  };
  const addInteractLocal = (target: Omit<InteractableTarget, 'position'> & { lx: number; ly?: number; lz: number }) => {
    const { lx, ly = 0, lz, ...rest } = target;
    interactables.push({
      ...rest,
      position: new THREE.Vector3(INTERIOR_ORIGIN_X + lx, ly, INTERIOR_ORIGIN_Z + lz),
    });
  };
  const addNpcLocal = (
    role: NpcRole,
    variant: number,
    lx: number,
    lz: number,
    yaw: number,
    nameLabelBn: string,
    lines: { bn: string; en: string }[],
    opts?: {
      sitting?: boolean;
      pose?: InteriorNpcActor['pose'];
      speed?: number;
      patrolOffset?: number;
      patrolAxis?: 'x' | 'z';
      patrolPhase?: number;
      interact?: boolean;
    },
  ) => {
    const rig = createCharacterModel(mats, { role, variant });
    rig.group.position.set(lx, 0, lz);
    rig.group.rotation.y = yaw;
    group.add(rig.group);
    const actor: InteriorNpcActor = {
      rig,
      homeX: lx,
      homeZ: lz,
      yaw,
      sitting: opts?.sitting ?? false,
      pose: opts?.pose ?? 'none',
      speed: opts?.speed ?? 0,
      patrolOffset: opts?.patrolOffset,
      patrolAxis: opts?.patrolAxis,
      patrolPhase: opts?.patrolPhase,
    };
    npcs.push(actor);
    if (opts?.interact !== false) {
      addInteractLocal({
        id: `int_npc_${interiorId}_${npcs.length}`,
        type: 'npc',
        labelBn: nameLabelBn,
        labelEn: nameLabelBn,
        promptText: 'কথা বলুন · Talk',
        lx,
        lz,
        radius: 2.3,
        npcRole: role,
        dialogueLines: lines,
      });
    }
  };

  // Shared PBR Materials
  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65, metalness: 0.04 }));
  const warmWoodTex = makeWoodTexture(extraTex, maxAniso, '#9a683a', '#6b4223', 2, 2);
  const warmWoodMat = trackMat(new THREE.MeshStandardMaterial({ map: warmWoodTex, roughness: 0.62, metalness: 0.05 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 }));
  const darkMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.72 }));
  const ceramicWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.05 }));
  const tubeLightMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff7e6, emissiveIntensity: 1.5, roughness: 0.2 }));
  const warmBulbMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfbbf24, emissiveIntensity: 1.8, roughness: 0.2 }));
  const plantLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.75 }));
  const potMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 }));

  // Helper: realistic spinning Bangladeshi ceiling fan
  const addCeilingFan = (x: number, y: number, z: number, color = 0xe2e8f0) => {
    const fan = new THREE.Group();
    fan.position.set(x, y, z);
    const fanMat = trackMat(new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.65 }));
    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 8)), fanMat);
    rod.position.y = 0.22;
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.16, 0.12, 12)), fanMat);
    fan.add(rod, hub);
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.02, 0.86)), fanMat);
      blade.position.set(Math.sin(ang) * 0.52, -0.01, Math.cos(ang) * 0.52);
      blade.rotation.y = ang;
      fan.add(blade);
    }
    group.add(fan);
    ceilingFans.push(fan);
  };

  // Helper: Tube light bar on ceiling
  const addTubeFixture = (x: number, y: number, z: number, rotY = 0) => {
    const f = new THREE.Group();
    f.position.set(x, y, z);
    f.rotation.y = rotY;
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.06, 0.14)), darkMetalMat);
    const tube = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.05, 0.07)), tubeLightMat);
    tube.position.y = -0.04;
    f.add(base, tube);
    group.add(f);
  };

  // Helper: Potted indoor plant
  const addPottedPlant = (x: number, z: number) => {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.44, 10)), potMat);
    pot.position.set(x, 0.22, z);
    const soil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 10)), darkWoodMat);
    soil.position.set(x, 0.43, z);
    group.add(pot, soil);
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const leaf = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.62, 6)), plantLeafMat);
      leaf.position.set(x + Math.cos(a) * 0.11, 0.68, z + Math.sin(a) * 0.11);
      leaf.rotation.z = -Math.cos(a) * 0.35;
      leaf.rotation.x = Math.sin(a) * 0.35;
      group.add(leaf);
    }
  };

  // Helper: Chair (wood or RFL plastic red/blue)
  const addChair = (x: number, z: number, rotY: number, colorHex: number, sitPrompt?: string) => {
    const cMat = trackMat(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.48, metalness: 0.06 }));
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.06, 0.48)), cMat);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.48, 0.06)), cMat);
    back.position.set(0, 0.72, -0.21);
    const legGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.46, 0.055));
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
      const leg = new THREE.Mesh(legGeo, cMat);
      leg.position.set(lx, 0.23, lz);
      g.add(leg);
    }
    g.add(seat, back);
    group.add(g);
    if (sitPrompt) {
      addInteractLocal({
        id: `int_chair_${interiorId}_${interactables.length}`,
        type: 'bench',
        labelBn: sitPrompt,
        labelEn: 'Chair',
        promptText: 'বসুন · Sit',
        lx: x,
        lz: z,
        radius: 1.45,
        seatRotationY: rotY,
      });
    }
  };

  // Helper: Hinged interior exit door on the +Z front wall
  const buildExitDoor = (roomD: number, roomH: number, isGlass: boolean, wallMat: THREE.Material): THREE.Group => {
    const doorW = 1.45;
    const doorH = 2.3;
    const zFront = roomD / 2;

    // Frame trim
    box(0.14, doorH + 0.12, 0.28, darkWoodMat, -doorW / 2 - 0.07, (doorH + 0.12) / 2, zFront - 0.12);
    box(0.14, doorH + 0.12, 0.28, darkWoodMat, doorW / 2 + 0.07, (doorH + 0.12) / 2, zFront - 0.12);
    box(doorW + 0.28, 0.14, 0.28, darkWoodMat, 0, doorH + 0.07, zFront - 0.12);

    // Transom wall above door
    const topH = Math.max(0.2, roomH - doorH);
    box(doorW + 0.2, topH, 0.24, wallMat, 0, doorH + topH / 2, zFront);

    // Subtle green exit welcome mat on interior floor
    const matMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.7, 0.85)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 })),
    );
    matMesh.rotation.x = -Math.PI / 2;
    matMesh.position.set(0, 0.02, zFront - 0.65);
    group.add(matMesh);

    // Bengali "বাহির / EXIT" illuminated plaque above the door
    const exitSign = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#064e3b', '#34d399', '#ecfdf5', 'বাহির · EXIT', 'PRESS [E] TO GO OUTSIDE', 1.7, 0.48);
    exitSign.position.set(0, doorH + 0.42, zFront - 0.16);
    exitSign.rotation.y = Math.PI;
    group.add(exitSign);

    const pivot = new THREE.Group();
    pivot.position.set(-doorW / 2, 0, zFront - 0.08);
    const doorMat = isGlass
      ? trackMat(new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.42, roughness: 0.12, metalness: 0.15 }))
      : warmWoodMat;
    const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, doorH, 0.07)), doorMat);
    panel.position.set(doorW / 2, doorH / 2, 0);
    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.26, 0.12)), steelMat);
    handle.position.set(doorW - 0.18, 1.08, -0.05);
    pivot.add(panel, handle);
    if (isGlass) {
      const borderMat = darkMetalMat;
      const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, 0.1, 0.09)), borderMat);
      topBar.position.set(doorW / 2, doorH - 0.05, 0);
      const botBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(doorW, 0.14, 0.09)), borderMat);
      botBar.position.set(doorW / 2, 0.07, 0);
      pivot.add(topBar, botBar);
    }
    group.add(pivot);

    addInteractLocal({
      id: `interior_exit_${interiorId}`,
      type: 'interior_exit',
      labelBn: 'বাহির হন',
      labelEn: 'Exit Building',
      promptText: 'দরজা দিয়ে বাইরে যান · Exit',
      lx: 0,
      lz: zFront - 0.85,
      radius: 2.3,
      interiorId,
    });
    return pivot;
  };

  // Helper: 4 enclosing walls + floor + ceiling with doorway cutout & colliders
  const buildRoomShell = (
    roomW: number,
    roomD: number,
    roomH: number,
    floorMat: THREE.Material,
    wallMat: THREE.Material,
    ceilingMat: THREE.Material,
    baseboardColor = 0x334155,
    windowBack = true,
  ) => {
    const t = 0.24;
    // Floor
    box(roomW + 0.5, 0.2, roomD + 0.5, floorMat, 0, -0.1, 0, false, true);
    // Ceiling
    box(roomW + 0.5, 0.2, roomD + 0.5, ceilingMat, 0, roomH + 0.1, 0, false, false);
    // Back wall (-Z)
    box(roomW, roomH, t, wallMat, 0, roomH / 2, -roomD / 2, false, true);
    // Left wall (-X)
    box(t, roomH, roomD, wallMat, -roomW / 2, roomH / 2, 0, false, true);
    // Right wall (+X)
    box(t, roomH, roomD, wallMat, roomW / 2, roomH / 2, 0, false, true);
    // Front wall (+Z) split around central door opening (1.5m wide)
    const segW = (roomW - 1.5) / 2;
    box(segW, roomH, t, wallMat, -(1.5 / 2 + segW / 2), roomH / 2, roomD / 2, false, true);
    box(segW, roomH, t, wallMat, 1.5 / 2 + segW / 2, roomH / 2, roomD / 2, false, true);

    // Baseboards
    const bbMat = trackMat(new THREE.MeshStandardMaterial({ color: baseboardColor, roughness: 0.6 }));
    box(roomW - 0.2, 0.14, 0.05, bbMat, 0, 0.07, -roomD / 2 + 0.14);
    box(0.05, 0.14, roomD - 0.2, bbMat, -roomW / 2 + 0.14, 0.07, 0);
    box(0.05, 0.14, roomD - 0.2, bbMat, roomW / 2 - 0.14, 0.07, 0);

    // Bright daylight window panels on side/back walls for realistic Bangladeshi architecture
    if (windowBack) {
      const winGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x7dd3fc, emissiveIntensity: 0.52, roughness: 0.15 }));
      const addWin = (wx: number, wy: number, wz: number, rotY: number) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotY;
        const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 1.25, 0.05)), winGlassMat);
        const frameT = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.86, 0.1, 0.1)), darkWoodMat);
        frameT.position.y = 0.66;
        const frameB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.86, 0.1, 0.1)), darkWoodMat);
        frameB.position.y = -0.66;
        const barV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.28, 0.08)), darkMetalMat);
        const barH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.05, 0.08)), darkMetalMat);
        wg.add(pane, frameT, frameB, barV, barH);
        group.add(wg);
      };
      addWin(-roomW / 2 + 0.15, 1.85, -roomD * 0.16, Math.PI / 2);
      addWin(roomW / 2 - 0.15, 1.85, -roomD * 0.16, -Math.PI / 2);
    }

    // Perimeter box colliders
    addColliderLocal(0, -roomD / 2 - 0.2, roomW + 1, 0.5, roomH + 0.5);
    addColliderLocal(0, roomD / 2 + 0.2, roomW + 1, 0.5, roomH + 0.5);
    addColliderLocal(-roomW / 2 - 0.2, 0, 0.5, roomD + 1, roomH + 0.5);
    addColliderLocal(roomW / 2 + 0.2, 0, 0.5, roomD + 1, roomH + 0.5);
  };

  // Helper: Add balanced mobile-friendly indoor lighting rig (max 2 PointLights)
  const addIndoorLights = (
    hemiSky: number,
    hemiGround: number,
    hemiInt: number,
    keyCol: number,
    keyInt: number,
    ptA?: { col: number; int: number; dist: number; x: number; y: number; z: number },
    ptB?: { col: number; int: number; dist: number; x: number; y: number; z: number },
  ) => {
    const hemi = new THREE.HemisphereLight(hemiSky, hemiGround, hemiInt);
    hemi.position.set(0, 6, 0);
    group.add(hemi);
    lights.push(hemi);

    const key = new THREE.DirectionalLight(keyCol, keyInt);
    key.position.set(4, 9, 5);
    key.target.position.set(0, 0, 0);
    group.add(key, key.target);
    lights.push(key);

    if (ptA && !isSoftwareGl) {
      const p1 = new THREE.PointLight(ptA.col, ptA.int, ptA.dist, 1.6);
      p1.position.set(ptA.x, ptA.y, ptA.z);
      group.add(p1);
      lights.push(p1);
    }
    if (ptB && !isSoftwareGl) {
      const p2 = new THREE.PointLight(ptB.col, ptB.int, ptB.dist, 1.6);
      p2.position.set(ptB.x, ptB.y, ptB.z);
      group.add(p2);
      lights.push(p2);
    }
  };

  // ============================================================================
  // BUILD SPECIFIC INTERIOR BY KIND
  // ============================================================================
  let roomW = 12;
  let roomD = 10;
  let roomH = 3.9;
  let spawnX = 0;
  let spawnZ = 3.2;
  let spawnYaw = Math.PI;
  let exitDoorPivot: THREE.Group;
  let exitDoorIsGlass = false;
  let skyBgHex = 0x1e293b;

  if (kind === 'house') {
    // 1. MULTI-ROOM BANGLADESHI HOUSE: Living Room, Bedroom, Kitchen & Bathroom
    roomW = 14.5;
    roomD = 11.5;
    roomH = 3.8;
    skyBgHex = 0x26201a;
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: makeTileTexture(extraTex, maxAniso, '#f5f0e6', '#e6dccb', '#b5a898', 8, 6), roughness: 0.42 }));
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.86 }));
    const bathTileMat = trackMat(new THREE.MeshStandardMaterial({ map: makeTileTexture(extraTex, maxAniso, '#bae6fd', '#e0f2fe', '#7dd3fc', 4, 4), roughness: 0.3 }));
    const ceilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }));

    buildRoomShell(roomW, roomD, roomH, floorMat, wallMat, ceilMat, 0x5c3a21, true);
    addIndoorLights(0xfff1d6, 0x6b5340, 1.1, 0xffebd2, 0.9, { col: 0xffd29d, int: 1.8, dist: 14, x: -3.2, y: 3.1, z: 2.0 }, { col: 0xe0f2fe, int: 1.4, dist: 12, x: 3.5, y: 3.1, z: -2.4 });
    exitDoorPivot = buildExitDoor(roomD, roomH, false, wallMat);
    spawnX = 0;
    spawnZ = 3.9;

    // Half-partition walls with wide 2.2m doorways separating 4 rooms clearly
    const partMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.84 }));
    // Center divider N-S leaving walkway around z = 0..2.2
    box(0.2, 3.6, 4.2, partMat, 0, 1.8, -3.65);
    addColliderLocal(0, -3.65, 0.35, 4.2);
    // West divider E-W between Living (front-left) and Bedroom (back-left)
    box(3.4, 3.6, 0.2, partMat, -5.55, 1.8, 0.2);
    addColliderLocal(-5.55, 0.2, 3.4, 0.35);
    // East divider E-W between Kitchen (front-right) and Bathroom (back-right)
    box(3.6, 3.6, 0.2, partMat, 5.45, 1.8, -0.3);
    addColliderLocal(5.45, -0.3, 3.6, 0.35);

    // Room signs in Bengali
    const sLiving = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#065f46', '#34d399', '#ffffff', 'বসার ঘর · Living Room', `${PLAYER_NAME}'S HOME`, 2.0, 0.52);
    sLiving.position.set(-4.2, 2.85, 0.35);
    group.add(sLiving);
    const sBed = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#1e3a8a', '#60a5fa', '#ffffff', 'শোবার ঘর · Bedroom', 'REST & SAVE GAME', 2.0, 0.52);
    sBed.position.set(-4.0, 2.85, -5.55);
    group.add(sBed);
    const sKit = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#9a3412', '#fbbf24', '#ffffff', 'রান্নাঘর · Kitchen', 'HOME COOKING', 1.9, 0.5);
    sKit.position.set(4.1, 2.85, -0.15);
    group.add(sKit);
    const sBath = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#0369a1', '#7dd3fc', '#ffffff', 'বাথরুম · Bath', 'CLEAN & FRESH', 1.8, 0.48);
    sBath.position.set(4.1, 2.85, -5.55);
    group.add(sBath);

    // --- LIVING ROOM (Front-Left) ---
    const rugMat = trackMat(new THREE.MeshStandardMaterial({ map: makeRugTexture(extraTex, maxAniso), roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1 }));
    const rug = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 2.2)), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(-3.9, 0.02, 2.8);
    group.add(rug);
    // Sofa facing TV
    const sofaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.88 }));
    box(2.6, 0.44, 0.88, sofaMat, -3.9, 0.22, 4.15);
    box(2.6, 0.55, 0.2, sofaMat, -3.9, 0.68, 4.49);
    box(0.22, 0.4, 0.88, sofaMat, -5.1, 0.55, 4.15);
    box(0.22, 0.4, 0.88, sofaMat, -2.7, 0.55, 4.15);
    addColliderLocal(-3.9, 4.2, 2.7, 0.9);
    addInteractLocal({
      id: `home_sofa_${interiorId}`,
      type: 'bench',
      labelBn: 'সোফা',
      labelEn: 'Sofa',
      promptText: 'বসুন ও বিশ্রাম নিন · Sit',
      lx: -3.9,
      lz: 3.45,
      radius: 1.6,
      seatRotationY: Math.PI,
    });
    // Coffee table
    box(1.5, 0.42, 0.72, warmWoodMat, -3.9, 0.21, 2.85);
    addColliderLocal(-3.9, 2.85, 1.5, 0.72, 0.8);
    // TV stand & glowing LED TV
    box(1.8, 0.58, 0.5, darkWoodMat, -3.9, 0.29, 0.7);
    const tvMat = trackMat(new THREE.MeshStandardMaterial({ map: makeComputerScreenTexture(extraTex, maxAniso), emissive: 0x0ea5e9, emissiveIntensity: 0.35, roughness: 0.2 }));
    box(1.55, 0.9, 0.08, tvMat, -3.9, 1.15, 0.62);
    addColliderLocal(-3.9, 0.7, 1.85, 0.55);
    addInteractLocal({
      id: `home_tv_${interiorId}`,
      type: 'interior_object',
      interiorObjectKind: 'tv',
      labelBn: 'টিভি',
      labelEn: 'Television',
      promptText: 'টিভি দেখুন · Watch TV',
      lx: -3.9,
      lz: 1.55,
      radius: 1.8,
    });
    addCeilingFan(-3.9, roomH - 0.52, 2.6, 0x7c2d12);
    addPottedPlant(-6.3, 4.7);

    // --- BEDROOM (Back-Left) ---
    const quiltMat = trackMat(new THREE.MeshStandardMaterial({ map: makeNakshiQuiltTexture(extraTex, maxAniso), roughness: 0.9 }));
    box(2.1, 0.42, 2.4, darkWoodMat, -4.6, 0.21, -3.8);
    box(1.96, 0.26, 2.25, quiltMat, -4.6, 0.54, -3.8);
    box(2.1, 0.95, 0.14, darkWoodMat, -4.6, 0.7, -4.95);
    box(0.66, 0.16, 0.4, ceramicWhiteMat, -5.0, 0.72, -4.55);
    box(0.66, 0.16, 0.4, ceramicWhiteMat, -4.2, 0.72, -4.55);
    addColliderLocal(-4.6, -3.8, 2.15, 2.45);
    addInteractLocal({
      id: `home_bed_${interiorId}`,
      type: 'interior_object',
      interiorObjectKind: 'bed',
      labelBn: `${PLAYER_NAME}-এর বিছানা`,
      labelEn: 'Bed',
      promptText: 'বিশ্রাম নিন ও গেম সেভ করুন · Rest & Save',
      lx: -3.15,
      lz: -3.8,
      radius: 2.0,
    });
    // Wardrobe / Almirah (Interactive outfit changer!)
    const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.78, roughness: 0.25 }));
    const wardrobeMatCue = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 }));
    const wMirrorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.08 }));
    box(1.65, 2.2, 0.64, warmWoodMat, -1.65, 1.1, -5.1);
    box(0.03, 2.02, 0.02, darkWoodMat, -1.65, 1.1, -4.77); // Center door seam
    box(0.46, 1.15, 0.03, wMirrorMat, -2.08, 1.32, -4.77); // Door mirror panel
    box(0.055, 0.34, 0.05, brassMat, -1.75, 1.15, -4.74);
    box(0.055, 0.34, 0.05, brassMat, -1.55, 1.15, -4.74);
    const wMat = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.5, 0.75)), wardrobeMatCue);
    wMat.rotation.x = -Math.PI / 2;
    wMat.position.set(-1.65, 0.02, -4.35);
    group.add(wMat);
    addColliderLocal(-1.65, -5.1, 1.7, 0.68);
    addInteractLocal({
      id: `home_wardrobe_${interiorId}`,
      type: 'interior_object',
      interiorObjectKind: 'wardrobe',
      labelBn: 'আলমারি · পোশাক বদল',
      labelEn: 'Wardrobe · Change Outfit',
      promptText: 'Change Outfit',
      lx: -1.65,
      lz: -4.25,
      radius: 2.0,
    });
    addCeilingFan(-4.0, roomH - 0.52, -3.2, 0xf8fafc);

    // --- KITCHEN (Front-Right) ---
    const counterTopMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.25 }));
    box(3.4, 0.88, 0.75, ceramicWhiteMat, 4.9, 0.44, 0.35);
    box(3.5, 0.08, 0.82, counterTopMat, 4.9, 0.9, 0.35);
    // Gas stove
    box(0.9, 0.08, 0.54, steelMat, 4.1, 0.98, 0.35);
    box(0.22, 0.04, 0.22, darkMetalMat, 3.85, 1.04, 0.35);
    box(0.22, 0.04, 0.22, darkMetalMat, 4.35, 1.04, 0.35);
    addColliderLocal(4.9, 0.35, 3.5, 0.85);
    addInteractLocal({
      id: `home_stove_${interiorId}`,
      type: 'interior_object',
      interiorObjectKind: 'stove',
      labelBn: 'রান্নার চুলা',
      labelEn: 'Kitchen Stove',
      promptText: 'গরম চা / খাবার খান · Refresh',
      lx: 4.1,
      lz: 1.35,
      radius: 1.8,
    });
    // Refrigerator
    const fridgeMat = trackMat(new THREE.MeshPhysicalMaterial({ color: 0x0f766e, roughness: 0.22, metalness: 0.45, clearcoat: 0.7 }));
    box(0.88, 1.95, 0.78, fridgeMat, 6.55, 0.975, 2.2);
    addColliderLocal(6.55, 2.2, 0.92, 0.82);
    addInteractLocal({
      id: `home_fridge_${interiorId}`,
      type: 'interior_object',
      interiorObjectKind: 'fridge',
      labelBn: 'ফ্রিজ',
      labelEn: 'Refrigerator',
      promptText: 'ঠান্ডা পানি খান · Drink Water',
      lx: 5.5,
      lz: 2.2,
      radius: 1.7,
    });
    // Small dining table in kitchen corner
    box(1.5, 0.76, 0.95, warmWoodMat, 3.85, 0.38, 3.45);
    addColliderLocal(3.85, 3.45, 1.5, 0.95);
    addChair(3.85, 4.25, Math.PI, 0xdc2626, 'ডাইনিং চেয়ার');
    addChair(3.85, 2.65, 0, 0x2563eb, 'ডাইনিং চেয়ার');
    addTubeFixture(4.5, roomH - 0.12, 2.4);

    // --- BATHROOM (Back-Right) ---
    const bFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(7.0, 5.2)), bathTileMat);
    bFloor.rotation.x = -Math.PI / 2;
    bFloor.position.set(3.6, 0.015, -3.0);
    group.add(bFloor);
    // Commode / toilet
    box(0.55, 0.46, 0.72, ceramicWhiteMat, 6.0, 0.23, -4.7);
    box(0.52, 0.56, 0.26, ceramicWhiteMat, 6.0, 0.72, -5.0);
    addColliderLocal(6.0, -4.7, 0.65, 0.82);
    // Wash basin + mirror
    box(0.76, 0.85, 0.52, ceramicWhiteMat, 3.4, 0.425, -5.15);
    const mirrorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.08 }));
    box(0.84, 0.92, 0.05, mirrorMat, 3.4, 1.58, -5.52);
    addColliderLocal(3.4, -5.15, 0.82, 0.6);
    addInteractLocal({
      id: `home_sink_${interiorId}`,
      type: 'interior_object',
      interiorObjectKind: 'sink',
      labelBn: 'বেসিন ও আয়না',
      labelEn: 'Wash Basin',
      promptText: 'হাত-মুখ ধুয়ে সতেজ হন · Freshen Up',
      lx: 3.4,
      lz: -4.25,
      radius: 1.7,
    });
    // Shower head + classic Bangladeshi plastic bucket & mug
    box(0.18, 0.12, 0.35, steelMat, 6.5, 2.2, -2.5);
    const bucket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12)), trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })));
    bucket.position.set(6.25, 0.21, -2.3);
    group.add(bucket);
    addTubeFixture(3.6, roomH - 0.12, -3.0);

    // Friendly Green housemate NPC in living room
    addNpcLocal('citizen', 0, -2.15, 2.25, -Math.PI / 2, 'রাফি (ভাই)', [
      { bn: `স্বাগতম ঘরে, ${PLAYER_NAME}! একটু বিশ্রাম নিয়ে নাও।`, en: `Welcome home, ${PLAYER_NAME}! Take a little rest.` },
      { bn: 'শোবার ঘরের বিছানায় গিয়ে গেম সেভ করতে পারবে।', en: 'You can rest and save your game at the bed.' },
    ], { pose: 'wave' });

  } else if (kind === 'tea_stall') {
    // 2. TEA STALL — Cozy Bangladeshi Adda Tea Room
    roomW = 10.5;
    roomD = 8.8;
    roomH = 3.5;
    skyBgHex = 0x241a10;
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: makeTileTexture(extraTex, maxAniso, '#d6c7b2', '#c8b8a2', '#8c7a66', 6, 5), roughness: 0.72 }));
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.88 }));
    const ceilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 }));

    buildRoomShell(roomW, roomD, roomH, floorMat, wallMat, ceilMat, 0x0b5345, true);
    addIndoorLights(0xffe4b5, 0x5c3a21, 1.05, 0xffd599, 0.85, { col: 0xffb347, int: 2.3, dist: 14, x: 0, y: 2.75, z: -0.6 });
    exitDoorPivot = buildExitDoor(roomD, roomH, false, wallMat);
    spawnX = 0;
    spawnZ = 2.9;

    // Tea Counter along back wall
    box(5.6, 1.02, 1.0, warmWoodMat, 0, 0.51, -2.95);
    addColliderLocal(0, -2.95, 5.7, 1.1);
    // Boiling tea kettle & samovar + ceramic clay cups
    const kettle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.42, 12)), steelMat);
    kettle.position.set(-1.3, 1.24, -2.95);
    const jarGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.44, 12)), trackMat(new THREE.MeshPhysicalMaterial({ color: 0xfef08a, transparent: true, opacity: 0.65, roughness: 0.15 })));
    jarGlass.position.set(1.4, 1.24, -2.95);
    group.add(kettle, jarGlass);
    for (let i = 0; i < 6; i++) {
      const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.04, 0.1, 8)), ceramicWhiteMat);
      cup.position.set(-0.35 + i * 0.22, 1.07, -2.75);
      group.add(cup);
    }
    addInteractLocal({
      id: `tea_counter_${interiorId}`,
      type: 'shop',
      labelBn: nameBn,
      labelEn: nameEn,
      promptText: 'চা ও নাস্তা অর্ডার করুন · Order Cha',
      lx: 0,
      lz: -1.65,
      radius: 2.4,
      shopItems: ctx.shopItems ?? INDOOR_TEA_ITEMS,
      shopTitleBn: nameBn,
      shopTitleEn: nameEn,
    });

    // Hanging Bengali signs
    const teaBanner = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#0b5345', '#f59e0b', '#fef08a', 'মামার চায়ের দোকান · তাজা দুধ চা', 'HOT MILK CHA & SINGARA', 4.4, 0.96);
    teaBanner.position.set(0, 2.55, -4.22);
    const noCredit = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#fef08a', '#b91c1c', '#991b1b', 'বাকি চেয়ে লজ্জা দিবেন না', 'CASH ONLY · NO CREDIT', 2.4, 0.62);
    noCredit.position.set(-3.4, 2.05, -4.22);
    group.add(teaBanner, noCredit);

    // Warm hanging pendant bulb
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), warmBulbMat);
    bulb.position.set(0, 2.7, -0.5);
    group.add(bulb);
    addCeilingFan(0, roomH - 0.5, 0.8, 0x065f46);

    // Two classic tea adda tables + RFL red & blue chairs
    const addTeaTable = (tx: number, tz: number) => {
      box(1.5, 0.72, 1.0, warmWoodMat, tx, 0.36, tz);
      addColliderLocal(tx, tz, 1.5, 1.0);
      const cupA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.036, 0.09, 8)), ceramicWhiteMat);
      cupA.position.set(tx - 0.32, 0.765, tz);
      const cupB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.036, 0.09, 8)), ceramicWhiteMat);
      cupB.position.set(tx + 0.34, 0.765, tz + 0.12);
      group.add(cupA, cupB);
      addChair(tx, tz + 0.85, Math.PI, 0xdc2626, 'চায়ের চেয়ার');
      addChair(tx, tz - 0.85, 0, 0x2563eb, 'চায়ের চেয়ার');
    };
    addTeaTable(-2.8, 0.8);
    addTeaTable(2.8, 0.8);

    // Tea Mama behind counter + 2 seated customers sipping tea
    addNpcLocal('vendor', 0, -0.2, -3.72, 0, 'চা মামা', [
      { bn: `আরে ${PLAYER_NAME}! গরম মালাই চা নাকি আদা রং চা দিই?`, en: `Hey ${PLAYER_NAME}! Hot malai cha or ginger tea?` },
      { bn: 'বসে একটু জিরিয়ে নাও, সিঙ্গারা এখনই গরম নামছে।', en: 'Sit and relax, fresh singaras are coming right up.' },
    ], { pose: 'talking' });
    addNpcLocal('citizen', 1, -2.8, 0.05, 0, 'আড্ডার বন্ধু', [
      { bn: 'বৃষ্টির দিনে মামার চা সেরা!', en: 'Mama’s tea is the best on a rainy day!' },
      { bn: 'ক্রিকেট ম্যাচটা কেমন লাগল ভাই?', en: 'How did you like the cricket match, brother?' },
    ], { sitting: true, pose: 'drink' });
    addNpcLocal('office_worker', 2, 2.8, 1.55, Math.PI, 'নিয়মিত ক্রেতা', [
      { bn: 'কাজ শেষে এক কাপ চা না খেলে মনটা ভরে না।', en: 'After work, nothing beats a cup of hot cha.' },
    ], { sitting: true, pose: 'drink' });

  } else if (kind === 'grocery') {
    // 3. GROCERY SHOP — Stocked Shelves, Refrigerators & Cash Counter
    roomW = 12.6;
    roomD = 10.6;
    roomH = 3.8;
    skyBgHex = 0x1e293b;
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: makeTileTexture(extraTex, maxAniso, '#e2e8f0', '#f8fafc', '#94a3b8', 7, 6), roughness: 0.34 }));
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 }));
    const ceilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));

    buildRoomShell(roomW, roomD, roomH, floorMat, wallMat, ceilMat, 0x1e3a8a, true);
    addIndoorLights(0xeff6ff, 0x64748b, 1.25, 0xffffff, 0.8, { col: 0xf8fafc, int: 2.0, dist: 15, x: 0, y: 3.1, z: -1.0 });
    exitDoorPivot = buildExitDoor(roomD, roomH, true, wallMat);
    exitDoorIsGlass = true;
    spawnX = 0;
    spawnZ = 3.7;

    const shopSign = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#1e3a8a', '#fbbf24', '#ffffff', nameBn, nameEn, 4.6, 0.96);
    shopSign.position.set(0, 2.85, -5.12);
    group.add(shopSign);

    const prodCols = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0xec4899];
    const addShelfUnit = (sx: number, sz: number, w: number, rotY = 0) => {
      const sg = new THREE.Group();
      sg.position.set(sx, 0, sz);
      sg.rotation.y = rotY;
      const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 2.1, 0.55)), darkMetalMat);
      frame.position.y = 1.05;
      sg.add(frame);
      for (let tier = 0; tier < 3; tier++) {
        const y = 0.55 + tier * 0.62;
        const count = Math.max(3, Math.floor(w / 0.55));
        for (let i = 0; i < count; i++) {
          const pm = trackMat(new THREE.MeshStandardMaterial({ color: prodCols[(i + tier * 2) % prodCols.length], roughness: 0.42 }));
          const prod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.36, 0.38)), pm);
          prod.position.set(-w / 2 + 0.36 + i * ((w - 0.72) / Math.max(1, count - 1)), y, 0.14);
          sg.add(prod);
        }
      }
      group.add(sg);
      addColliderLocal(sx, sz, rotY === 0 ? w : 0.65, rotY === 0 ? 0.65 : w);
    };
    addShelfUnit(-3.5, -1.6, 3.2, 0);
    addShelfUnit(-3.5, 1.0, 3.2, 0);
    addShelfUnit(0.0, -4.65, 5.2, 0);
    // Glowing beverage refrigerators along right wall
    const fridgeGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.65, roughness: 0.12 }));
    for (const fz of [-2.4, -0.4, 1.6]) {
      box(0.82, 2.15, 1.35, ceramicWhiteMat, 5.65, 1.075, fz);
      box(0.06, 1.75, 1.15, fridgeGlassMat, 5.23, 1.1, fz);
      addColliderLocal(5.65, fz, 0.9, 1.4);
    }
    addInteractLocal({
      id: `groc_fridge_${interiorId}`,
      type: 'interior_object',
      interiorObjectKind: 'fridge',
      labelBn: 'পানীয় ফ্রিজ',
      labelEn: 'Beverage Fridge',
      promptText: 'ঠান্ডা পানীয় নিন · Cold Drinks',
      lx: 4.35,
      lz: -0.4,
      radius: 1.9,
    });

    // Cash counter at front-right
    box(2.8, 1.0, 0.85, warmWoodMat, 2.2, 0.5, -2.5);
    box(0.45, 0.3, 0.35, darkMetalMat, 2.5, 1.15, -2.5);
    addColliderLocal(2.2, -2.5, 2.85, 0.9);
    addInteractLocal({
      id: `groc_counter_${interiorId}`,
      type: 'shop',
      labelBn: nameBn,
      labelEn: nameEn,
      promptText: 'কেনাকাটা করুন · Shop Groceries',
      lx: 2.2,
      lz: -1.35,
      radius: 2.4,
      shopItems: ctx.shopItems ?? INDOOR_GROCERY_ITEMS,
      shopTitleBn: nameBn,
      shopTitleEn: nameEn,
    });

    addTubeFixture(-2.6, roomH - 0.12, 0);
    addTubeFixture(2.6, roomH - 0.12, 0);
    addCeilingFan(0, roomH - 0.5, 1.2);

    addNpcLocal('shopkeeper', 0, 2.2, -3.4, 0, 'দোকানদার ভাই', [
      { bn: `আসুন ${PLAYER_NAME}! কী কী লাগবে বলুন, সব ফ্রেশ মাল আছে।`, en: `Welcome ${PLAYER_NAME}! Everything is fresh — what do you need?` },
      { bn: 'ফ্রিজে ঠান্ডা ড্রিংক আর পানি রাখা আছে।', en: 'Chilled drinks and water are in the fridge.' },
    ], { pose: 'talking' });
    addNpcLocal('citizen', 3, -2.4, -0.3, Math.PI, 'ক্রেতা', [
      { bn: 'নিত্যপ্রয়োজনীয় সব জিনিস এক জায়গায় পাওয়া যায়।', en: 'You can find all daily essentials right here.' },
    ], { speed: 0.9, patrolOffset: 1.5, patrolAxis: 'x', patrolPhase: 0.5 });

  } else if (kind === 'restaurant') {
    // 4. RESTAURANT — Dining Area, Food Counter & Kitchen
    roomW = 14.0;
    roomD = 11.2;
    roomH = 4.0;
    skyBgHex = 0x261717;
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: makeTileTexture(extraTex, maxAniso, '#fef3c7', '#e7d5b8', '#9c8669', 7, 6), roughness: 0.36 }));
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.8 }));
    const ceilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.82 }));

    buildRoomShell(roomW, roomD, roomH, floorMat, wallMat, ceilMat, 0x991b1b, true);
    addIndoorLights(0xffe9cc, 0x5c3424, 1.15, 0xffdfb0, 0.9, { col: 0xf59e0b, int: 2.0, dist: 15, x: -2.0, y: 3.1, z: 1.2 }, { col: 0xfff1d6, int: 1.6, dist: 12, x: 3.0, y: 3.0, z: -2.8 });
    exitDoorPivot = buildExitDoor(roomD, roomH, true, wallMat);
    exitDoorIsGlass = true;
    spawnX = 0;
    spawnZ = 4.0;

    const restSign = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#991b1b', '#fbbf24', '#fef08a', nameBn, 'HOT BIRYANI · KEBAB · SWEETS', 5.2, 1.0);
    restSign.position.set(0, 2.95, -5.42);
    group.add(restSign);

    // Serving food counter with glowing glass display case + biryani handi pots
    box(6.4, 1.0, 1.05, darkWoodMat, 0, 0.5, -2.5);
    const glassCaseMat = trackMat(new THREE.MeshPhysicalMaterial({ color: 0xfef08a, transparent: true, opacity: 0.34, roughness: 0.1 }));
    box(2.6, 0.65, 0.68, glassCaseMat, -1.6, 1.32, -2.5);
    const handiA = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.3, 12, 10)), steelMat);
    handiA.position.set(1.2, 1.22, -2.5);
    const handiB = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.3, 12, 10)), steelMat);
    handiB.position.set(2.0, 1.22, -2.5);
    group.add(handiA, handiB);
    addColliderLocal(0, -2.5, 6.5, 1.1);

    // Back Kitchen area behind counter
    box(5.0, 0.9, 0.8, steelMat, -2.4, 0.45, -4.85);
    box(4.2, 0.55, 0.9, darkMetalMat, -2.4, 2.5, -4.85); // exhaust hood
    addColliderLocal(-2.4, -4.85, 5.1, 0.85);

    addInteractLocal({
      id: `rest_counter_${interiorId}`,
      type: 'shop',
      labelBn: nameBn,
      labelEn: nameEn,
      promptText: 'খাবার অর্ডার করুন · Order Food',
      lx: 0,
      lz: -1.25,
      radius: 2.5,
      shopItems: ctx.shopItems ?? INDOOR_RESTAURANT_ITEMS,
      shopTitleBn: nameBn,
      shopTitleEn: nameEn,
    });

    // Four dining tables with chairs
    const addDiningSet = (tx: number, tz: number) => {
      box(1.8, 0.76, 1.15, warmWoodMat, tx, 0.38, tz);
      // steel water jug + melamine plates
      const jug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.24, 10)), steelMat);
      jug.position.set(tx, 0.88, tz);
      const p1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.12, 0.02, 10)), ceramicWhiteMat);
      p1.position.set(tx - 0.5, 0.77, tz + 0.1);
      const p2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.12, 0.02, 10)), ceramicWhiteMat);
      p2.position.set(tx + 0.5, 0.77, tz - 0.1);
      group.add(jug, p1, p2);
      addColliderLocal(tx, tz, 1.82, 1.18);
      addChair(tx, tz + 0.95, Math.PI, 0x991b1b, 'খাবার টেবিলের চেয়ার');
      addChair(tx, tz - 0.95, 0, 0x991b1b, 'খাবার টেবিলের চেয়ার');
    };
    addDiningSet(-3.8, 1.4);
    addDiningSet(3.8, 1.4);
    addDiningSet(-3.8, 3.8);
    addDiningSet(3.8, 3.8);

    addCeilingFan(-3.5, roomH - 0.52, 2.2, 0xfbbf24);
    addCeilingFan(3.5, roomH - 0.52, 2.2, 0xfbbf24);
    addPottedPlant(-6.2, 4.7);
    addPottedPlant(6.2, 4.7);

    addNpcLocal('vendor', 1, 0.4, -3.55, 0, 'বাবুর্চি / ক্যাশিয়ার', [
      { bn: `সালাম ${PLAYER_NAME}! আজকের কাচ্চি বিরিয়ানি একদম দম থেকে নামছে।`, en: `Salam ${PLAYER_NAME}! Fresh kacchi biryani just came off the steam.` },
    ], { pose: 'talking' });
    addNpcLocal('citizen', 4, -3.8, 0.55, 0, 'অতিথি', [
      { bn: 'এখানের বোরহানি আর বিরিয়ানির স্বাদ দারুণ!', en: 'The borhani and biryani here taste amazing!' },
    ], { sitting: true, pose: 'drink' });
    addNpcLocal('citizen', 2, 3.8, 4.65, Math.PI, 'পরিবার', [
      { bn: 'পরিবার নিয়ে খেতে এসেছি, জায়গাটা খুব সুন্দর।', en: 'Having dinner with family — lovely place.' },
    ], { sitting: true, pose: 'talking' });

  } else if (kind === 'clothing') {
    // 5. CLOTHING SHOP — Racks, Mirrors, Displays & Fitting Booth
    roomW = 12.6;
    roomD = 10.6;
    roomH = 3.9;
    skyBgHex = 0x221b2e;
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: makeWoodTexture(extraTex, maxAniso, '#d6c1a5', '#a68964', 5, 5), roughness: 0.34 }));
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfaf5ff, roughness: 0.78 }));
    const ceilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }));

    buildRoomShell(roomW, roomD, roomH, floorMat, wallMat, ceilMat, 0x6d28d9, true);
    addIndoorLights(0xf5f3ff, 0x64546b, 1.25, 0xfff7ed, 0.85, { col: 0xffe4f5, int: 1.9, dist: 15, x: 0, y: 3.1, z: -0.6 });
    exitDoorPivot = buildExitDoor(roomD, roomH, true, wallMat);
    exitDoorIsGlass = true;
    spawnX = 0;
    spawnZ = 3.8;

    const cSign = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#6d28d9', '#fde047', '#ffffff', nameBn, 'PANJABI · SAREE · STREETWEAR', 5.0, 0.98);
    cSign.position.set(0, 2.9, -5.12);
    group.add(cSign);

    const clothColors = [0xdc2626, 0x16a34a, 0x2563eb, 0xf59e0b, 0x9333ea, 0xec4899, 0x0d9488];
    // Hanging garment racks
    const addRack = (rx: number, rz: number, rotY: number) => {
      const rg = new THREE.Group();
      rg.position.set(rx, 0, rz);
      rg.rotation.y = rotY;
      const barTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 8)), steelMat);
      barTop.rotation.z = Math.PI / 2;
      barTop.position.y = 1.65;
      const legL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.68, 8)), steelMat);
      legL.position.set(-1.35, 0.84, 0);
      const legR = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.68, 8)), steelMat);
      legR.position.set(1.35, 0.84, 0);
      rg.add(barTop, legL, legR);
      for (let i = 0; i < 6; i++) {
        const cm = trackMat(new THREE.MeshStandardMaterial({ color: clothColors[(i + Math.abs(Math.round(rx))) % clothColors.length], roughness: 0.86 }));
        const garment = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.82, 0.44)), cm);
        garment.position.set(-1.0 + i * 0.4, 1.18, 0);
        rg.add(garment);
      }
      group.add(rg);
      addColliderLocal(rx, rz, rotY === 0 ? 2.85 : 0.65, rotY === 0 ? 0.65 : 2.85);
    };
    addRack(-3.4, -2.0, 0);
    addRack(-3.4, 1.0, 0);
    addRack(3.4, 0.5, Math.PI / 2);

    // Tall Fitting Mirror & Dressing Curtain Corner
    const mirrorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.06 }));
    box(1.3, 2.3, 0.08, darkWoodMat, -5.85, 1.2, -3.5);
    box(1.12, 2.1, 0.1, mirrorMat, -5.85, 1.2, -3.46);
    const curtainMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.92 }));
    box(0.14, 2.4, 1.8, curtainMat, -4.7, 1.2, -4.1);
    addInteractLocal({
      id: `cloth_mirror_${interiorId}`,
      type: 'interior_object',
      interiorObjectKind: 'mirror',
      labelBn: 'ট্রায়াল আয়না',
      labelEn: 'Fitting Mirror',
      promptText: 'পোশাক মিলিয়ে দেখুন · Check Outfit',
      lx: -5.3,
      lz: -2.4,
      radius: 1.9,
    });

    // Folded fabric center island display
    box(2.4, 0.85, 1.4, ceramicWhiteMat, 0, 0.425, 0.5);
    for (let i = 0; i < 4; i++) {
      const fm = trackMat(new THREE.MeshStandardMaterial({ color: clothColors[i], roughness: 0.88 }));
      box(0.46, 0.24, 0.55, fm, -0.78 + i * 0.52, 0.96, 0.5);
    }
    addColliderLocal(0, 0.5, 2.45, 1.45);

    // Boutique counter
    box(3.0, 1.0, 0.85, darkWoodMat, 2.2, 0.5, -3.2);
    addColliderLocal(2.2, -3.2, 3.05, 0.9);
    addInteractLocal({
      id: `cloth_counter_${interiorId}`,
      type: 'shop',
      labelBn: nameBn,
      labelEn: nameEn,
      promptText: 'পাঞ্জাবি ও পোশাক কিনুন · Buy Clothes',
      lx: 2.2,
      lz: -2.0,
      radius: 2.4,
      shopItems: ctx.shopItems ?? INDOOR_CLOTHING_ITEMS,
      shopTitleBn: nameBn,
      shopTitleEn: nameEn,
    });

    addTubeFixture(-2.2, roomH - 0.12, -0.6);
    addTubeFixture(2.2, roomH - 0.12, -0.6);
    addPottedPlant(5.6, 4.3);

    addNpcLocal('shopkeeper', 1, 2.2, -4.05, 0, 'ফ্যাশন ম্যানেজার', [
      { bn: `স্বাগতম ${PLAYER_NAME}! ঈদের নতুন পাঞ্জাবি আর জ্যাকেট এসেছে।`, en: `Welcome ${PLAYER_NAME}! New panjabis and jackets just arrived.` },
      { bn: 'আয়নার সামনে গিয়ে পোশাক দেখে নিতে পারেন।', en: 'Feel free to check yourself at the fitting mirror.' },
    ], { pose: 'talking' });
    addNpcLocal('citizen', 5, -1.8, -0.35, -Math.PI / 2, 'ক্রেতা', [
      { bn: 'এই সুতির পাঞ্জাবির কাপড়টা খুব আরামদায়ক।', en: 'The cotton fabric on this panjabi feels great.' },
    ], { pose: 'browse_phone' });

  } else if (kind === 'office') {
    // 6. OFFICE — Reception, Executive Desks, Computers & Meeting Table
    roomW = 14.5;
    roomD = 11.4;
    roomH = 4.0;
    skyBgHex = 0x0f172a;
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: makeTileTexture(extraTex, maxAniso, '#cbd5e1', '#e2e8f0', '#94a3b8', 8, 6), roughness: 0.28, metalness: 0.06 }));
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 }));
    const ceilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));

    buildRoomShell(roomW, roomD, roomH, floorMat, wallMat, ceilMat, 0x0f172a, true);
    addIndoorLights(0xe0f2fe, 0x475569, 1.3, 0xffffff, 0.9, { col: 0xbae6fd, int: 1.9, dist: 16, x: 0, y: 3.3, z: 0 });
    exitDoorPivot = buildExitDoor(roomD, roomH, true, wallMat);
    exitDoorIsGlass = true;
    spawnX = 0;
    spawnZ = 4.1;

    const officeSign = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#0f172a', '#38bdf8', '#ffffff', nameBn, 'RECEPTION & CORPORATE FLOOR', 5.2, 1.0);
    officeSign.position.set(0, 2.95, -5.5);
    group.add(officeSign);

    const screenMat = trackMat(new THREE.MeshStandardMaterial({ map: makeComputerScreenTexture(extraTex, maxAniso), emissive: 0x0ea5e9, emissiveIntensity: 0.45, roughness: 0.2 }));

    // Reception desk near entrance
    box(3.4, 1.04, 0.88, darkMetalMat, -3.5, 0.52, 2.5);
    box(0.55, 0.36, 0.05, screenMat, -3.5, 1.28, 2.35);
    addColliderLocal(-3.5, 2.5, 3.45, 0.92);
    // Waiting sofa
    const wSofaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 }));
    box(2.5, 0.45, 0.85, wSofaMat, 4.4, 0.225, 3.2);
    box(2.5, 0.55, 0.18, wSofaMat, 4.4, 0.68, 3.55);
    addColliderLocal(4.4, 3.25, 2.55, 0.92);
    addInteractLocal({
      id: `office_wait_${interiorId}`,
      type: 'bench',
      labelBn: 'অভ্যর্থনা সোফা',
      labelEn: 'Waiting Sofa',
      promptText: 'বসে অপেক্ষা করুন · Sit',
      lx: 4.4,
      lz: 2.55,
      radius: 1.65,
      seatRotationY: Math.PI,
    });

    // Workstation desks with computers & office chairs
    const addWorkstation = (wx: number, wz: number, idx: number) => {
      box(1.9, 0.76, 0.9, warmWoodMat, wx, 0.38, wz);
      box(0.62, 0.38, 0.05, screenMat, wx, 1.05, wz - 0.18);
      box(0.1, 0.16, 0.08, darkMetalMat, wx, 0.82, wz - 0.18);
      box(0.45, 0.03, 0.18, darkMetalMat, wx, 0.775, wz + 0.16);
      addColliderLocal(wx, wz, 1.92, 0.94);
      addChair(wx, wz + 0.82, Math.PI, 0x1e293b, 'অফিস চেয়ার');
      addInteractLocal({
        id: `office_pc_${interiorId}_${idx}`,
        type: 'interior_object',
        interiorObjectKind: 'computer',
        labelBn: 'অফিস কম্পিউটার',
        labelEn: 'Workstation PC',
        promptText: 'ড্যাশবোর্ড দেখুন · Check PC',
        lx: wx,
        lz: wz + 1.05,
        radius: 1.8,
      });
    };
    addWorkstation(-3.8, -2.8, 1);
    addWorkstation(0, -2.8, 2);
    addWorkstation(3.8, -2.8, 3);

    // Filing cabinets & potted plants
    box(0.8, 1.8, 0.6, darkMetalMat, 6.45, 0.9, -4.6);
    addColliderLocal(6.45, -4.6, 0.85, 0.65);
    addPottedPlant(-6.3, 4.7);
    addPottedPlant(6.3, 4.7);
    addTubeFixture(-3.5, roomH - 0.12, -1.8);
    addTubeFixture(3.5, roomH - 0.12, -1.8);
    addCeilingFan(0, roomH - 0.52, 0.6);

    addNpcLocal('office_worker', 0, -3.5, 1.55, 0, 'রিসেপশনিস্ট', [
      { bn: `স্বাগতম ${PLAYER_NAME}! কোনো কাজ বা মিটিং আছে কি?`, en: `Welcome ${PLAYER_NAME}! Do you have an appointment today?` },
      { bn: 'সবার ডেস্ক পেছনের সারিতে রয়েছে।', en: 'The staff desks are located in the back row.' },
    ], { pose: 'talking' });
    addNpcLocal('office_worker', 1, 0, -1.95, Math.PI, 'ব্যাংক অফিসার', [
      { bn: 'আজকের হিসাব-নিকাশ কম্পিউটারে আপডেট করছি।', en: 'Updating today’s accounts on the computer.' },
    ], { sitting: true, pose: 'browse_phone' });
    addNpcLocal('office_worker', 2, 3.8, -1.95, Math.PI, 'ম্যানেজার', [
      { bn: 'শহরটা দিন দিন বড় হচ্ছে, ব্যবসাও ভালো চলছে।', en: 'The city is growing fast, and business is thriving.' },
    ], { sitting: true, pose: 'talking' });

  } else {
    // 7. SCHOOL — Corridor, Blackboards, Teacher Desk & Student Classrooms
    roomW = 15.6;
    roomD = 11.8;
    roomH = 4.1;
    skyBgHex = 0x1f2937;
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ map: makeTileTexture(extraTex, maxAniso, '#e5e0d8', '#d5cfc4', '#9e9589', 9, 7), roughness: 0.55 }));
    const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.88 }));
    const ceilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.88 }));

    buildRoomShell(roomW, roomD, roomH, floorMat, wallMat, ceilMat, 0x7f1d1d, true);
    addIndoorLights(0xfffbeb, 0x6b6052, 1.3, 0xfff3d1, 0.95, { col: 0xf8fafc, int: 1.9, dist: 16, x: 0, y: 3.4, z: -1.5 });
    exitDoorPivot = buildExitDoor(roomD, roomH, false, wallMat);
    spawnX = 0;
    spawnZ = 4.3;

    // Wide corridor runner stripe
    const corrStripe = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(roomW - 1.2, 2.2)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.9, opacity: 0.22, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 })),
    );
    corrStripe.rotation.x = -Math.PI / 2;
    corrStripe.position.set(0, 0.02, 3.8);
    group.add(corrStripe);

    // Center divider creating two bright classrooms with open front corridor
    box(0.24, 3.7, 7.6, wallMat, 0, 1.85, -2.0);
    addColliderLocal(0, -2.0, 0.35, 7.6);

    const bbTex = makeBlackboardTexture(extraTex, maxAniso);
    const bbMat = trackMat(new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.72 }));

    const buildClassroom = (centerX: number, labelBn: string) => {
      // Classroom chalkboard
      box(4.6, 1.85, 0.08, darkWoodMat, centerX, 2.0, -5.72);
      box(4.36, 1.62, 0.1, bbMat, centerX, 2.0, -5.68);
      // Teacher desk & chair
      box(1.7, 0.76, 0.85, warmWoodMat, centerX, 0.38, -4.15);
      addColliderLocal(centerX, -4.15, 1.75, 0.9);
      addInteractLocal({
        id: `school_bb_${interiorId}_${centerX < 0 ? 'l' : 'r'}`,
        type: 'interior_object',
        interiorObjectKind: 'blackboard',
        labelBn: `${labelBn} ব্ল্যাকবোর্ড`,
        labelEn: 'Blackboard',
        promptText: 'পাঠ পড়ুন · Read Lesson',
        lx: centerX,
        lz: -3.2,
        radius: 2.0,
      });

      const classSign = makeSignMesh(extraTex, extraMat, extraGeo, maxAniso, '#7f1d1d', '#fde047', '#ffffff', labelBn, 'CLASSROOM', 2.4, 0.56);
      classSign.position.set(centerX, 3.25, -5.72);
      group.add(classSign);

      // 2x2 grid of paired student wooden desks & benches
      for (const rx of [-1.75, 1.75]) {
        for (const rz of [-1.8, 0.4]) {
          box(1.9, 0.72, 0.55, warmWoodMat, centerX + rx, 0.36, rz);
          box(1.9, 0.44, 0.36, darkWoodMat, centerX + rx, 0.22, rz + 0.56);
          addColliderLocal(centerX + rx, rz + 0.18, 1.92, 0.95);
        }
      }
      addCeilingFan(centerX, roomH - 0.5, -1.2, 0xe2e8f0);
      addTubeFixture(centerX, roomH - 0.12, -3.2);
    };

    buildClassroom(-3.9, 'শ্রেণিকক্ষ ১ (বিজ্ঞান)');
    buildClassroom(3.9, 'শ্রেণিকক্ষ ২ (বাংলা)');

    // Teacher & Students
    addNpcLocal('office_worker', 0, -3.9, -4.95, 0, 'প্রধান শিক্ষক', [
      { bn: `এসো ${PLAYER_NAME}! পড়াশোনায় মনোযোগ দাও, ভালো মানুষ হও।`, en: `Come in ${PLAYER_NAME}! Study hard and build a bright future.` },
    ], { pose: 'talking' });
    addNpcLocal('student', 0, -5.65, -1.2, Math.PI, 'শিক্ষার্থী', [
      { bn: 'স্যার আজকের গণিতের সূত্রটা দারুণ বুঝিয়েছেন।', en: 'Sir explained today’s math formula really well.' },
    ], { sitting: true, pose: 'talking' });
    addNpcLocal('student', 1, 2.15, -1.2, Math.PI, 'শিক্ষার্থী', [
      { bn: 'পরীক্ষার প্রস্তুতি চলছে, একটু পড়তে দাও ভাই।', en: 'Preparing for exams — studying hard today!' },
    ], { sitting: true, pose: 'browse_phone' });
    addNpcLocal('student', 2, 5.65, 0.98, Math.PI, 'শিক্ষার্থী', [
      { bn: 'টিফিন ব্রেকে মাঠে ফুটবল খেলব!', en: 'We’re playing football on the field at recess!' },
    ], { sitting: true, pose: 'wave' });
  }

  return {
    group,
    spawnX: INTERIOR_ORIGIN_X + spawnX,
    spawnZ: INTERIOR_ORIGIN_Z + spawnZ,
    spawnYaw,
    exitDoorPivot,
    exitDoorIsGlass,
    roomBounds: {
      minX: INTERIOR_ORIGIN_X - roomW / 2 + 0.35,
      maxX: INTERIOR_ORIGIN_X + roomW / 2 - 0.35,
      minZ: INTERIOR_ORIGIN_Z - roomD / 2 + 0.35,
      maxZ: INTERIOR_ORIGIN_Z + roomD / 2 - 0.35,
      ceilingY: roomH,
    },
    colliders,
    interactables,
    npcs,
    ceilingFans,
    lights,
    skyBgHex,
    dispose: () => {
      extraTex.forEach((t) => t.dispose());
      extraMat.forEach((m) => m.dispose());
      extraGeo.forEach((g) => g.dispose());
      // Remove NPC rigs & lights cleanly
      group.clear();
    },
  };
}

export function updateInteriorActors(interior: BuiltInterior, elapsed: number, dt: number): void {
  for (let i = 0; i < interior.ceilingFans.length; i++) {
    interior.ceilingFans[i].rotation.y += dt * (4.2 + (i % 2) * 0.4);
  }
  for (let i = 0; i < interior.npcs.length; i++) {
    const npc = interior.npcs[i];
    if (npc.speed > 0.05 && npc.patrolOffset) {
      const p = Math.sin(elapsed * 0.65 + (npc.patrolPhase ?? 0)) * npc.patrolOffset;
      const prevX = npc.rig.group.position.x;
      const prevZ = npc.rig.group.position.z;
      if (npc.patrolAxis === 'z') npc.rig.group.position.z = npc.homeZ + p;
      else npc.rig.group.position.x = npc.homeX + p;
      const dx = npc.rig.group.position.x - prevX;
      const dz = npc.rig.group.position.z - prevZ;
      if (Math.hypot(dx, dz) > 0.001) {
        npc.rig.group.rotation.y = Math.atan2(dx, dz);
      }
      animateCharacterRig(npc.rig, npc.speed, true, false, elapsed, dt);
    } else {
      animateCharacterRig(npc.rig, 0, true, npc.sitting, elapsed, dt, 0, false, 0, npc.pose);
    }
  }
}
