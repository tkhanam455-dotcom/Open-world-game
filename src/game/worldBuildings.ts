import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import {
  InteractableTarget,
  ShopItem,
} from './types';
import { buildRealisticBangladeshRailway } from './railwaySet';

export interface BuildingBuilderContext {
  worldGroup: THREE.Group;
  mats: MaterialLibrary;
  extraMaterials: THREE.Material[];
  extraGeometries: THREE.BufferGeometry[];
  interactables: InteractableTarget[];
  nightLights: THREE.PointLight[];
  streetLampMeshes: THREE.Mesh[];
  isSoftwareGl: boolean;
  regCollider: (cx: number, cz: number, w: number, d: number, h?: number) => void;
  makeSign: (
    bg: string,
    border: string,
    text: string,
    bn: string,
    en: string,
    w: number,
    h: number,
  ) => THREE.Mesh;
}

export type SpecialtyShopKind =
  | 'mobile'
  | 'pharmacy'
  | 'restaurant'
  | 'bakery'
  | 'clothing'
  | 'barber'
  | 'electronics'
  | 'workshop'
  | 'fruit'
  | 'supermarket';

export const SPECIALTY_SHOP_ITEMS: Record<SpecialtyShopKind, ShopItem[]> = {
  mobile: [
    { id: 'sim_card', nameBn: '৪জি সিম ও ডাটা প্যাক', nameEn: '4G SIM & Data Pack', price: 150, energyGain: 15, hungerGain: 0, description: 'High-speed mobile data & talktime' },
    { id: 'power_bank', nameBn: 'পাওয়ার ব্যাংক রিচার্জ', nameEn: 'Fast Power Charge', price: 40, energyGain: 30, hungerGain: 0, description: 'Quick recharge & cold drink' },
  ],
  pharmacy: [
    { id: 'ors', nameBn: 'ওরস্যালাইন ও এনার্জি ড্রিংক', nameEn: 'Orsaline & Electrolytes', price: 25, energyGain: 45, hungerGain: 8, description: 'Instant hydration & stamina boost' },
    { id: 'first_aid', nameBn: 'ফার্স্ট এইড কিট', nameEn: 'First Aid Health Kit', price: 80, energyGain: 65, hungerGain: 0, description: 'Full recovery medicine pack' },
  ],
  restaurant: [
    { id: 'tehari', nameBn: 'বিফ তেহারি প্লেট', nameEn: 'Beef Tehari Plate', price: 160, energyGain: 48, hungerGain: 75, description: 'Fragrant mustard-oil beef tehari' },
    { id: 'morog_polao', nameBn: 'মোরগ পোলাও', nameEn: 'Morog Polao', price: 190, energyGain: 52, hungerGain: 82, description: 'Traditional Bangladeshi spiced chicken pilaf' },
    { id: 'borhani', nameBn: 'ঠান্ডা বোরহানি', nameEn: 'Chilled Borhani', price: 50, energyGain: 32, hungerGain: 18, description: 'Spiced mint yogurt drink' },
  ],
  bakery: [
    { id: 'cream_bun', nameBn: 'ক্রিম বান ও পেস্ট্রি', nameEn: 'Cream Bun & Pastry', price: 45, energyGain: 24, hungerGain: 34, description: 'Fresh oven-baked sweet pastry' },
    { id: 'cake_rusk', nameBn: 'বিস্কুট ও কেক রাস্ক', nameEn: 'Cake Rusk Pack', price: 60, energyGain: 20, hungerGain: 38, description: 'Crispy bakery toast & cake' },
  ],
  clothing: [
    { id: 'panjabi', nameBn: 'সাদা সুতি পাঞ্জাবি', nameEn: 'White Cotton Panjabi', price: 320, energyGain: 20, hungerGain: 0, description: 'Wearable traditional white panjabi outfit', itemKind: 'clothing', wardrobeSlot: 'outfit', equipValue: 'white_panjabi' },
    { id: 'royal_panjabi', nameBn: 'রয়েল নীল পাঞ্জাবি', nameEn: 'Royal Blue Panjabi', price: 380, energyGain: 20, hungerGain: 0, description: 'Festive royal blue panjabi & pajama', itemKind: 'clothing', wardrobeSlot: 'outfit', equipValue: 'royal_blue_panjabi' },
    { id: 'crimson_jersey', nameBn: 'লাল-সবুজ জার্সি', nameEn: 'Crimson Match Jersey', price: 240, energyGain: 18, hungerGain: 0, description: 'Breathable football & street jersey', itemKind: 'clothing', wardrobeSlot: 'outfit', equipValue: 'crimson_jersey' },
    { id: 'emerald_jersey', nameBn: 'টাইগার সবুজ জার্সি', nameEn: 'Emerald Tiger Jersey', price: 240, energyGain: 18, hungerGain: 0, description: 'Bangladesh green sports jersey', itemKind: 'clothing', wardrobeSlot: 'outfit', equipValue: 'emerald_jersey' },
    { id: 'denim_jacket', nameBn: 'ডেনিম জ্যাকেট', nameEn: 'Urban Denim Jacket', price: 360, energyGain: 20, hungerGain: 0, description: 'Stylish blue street denim', itemKind: 'clothing', wardrobeSlot: 'outfit', equipValue: 'denim_jacket' },
    { id: 'cricket_cap', nameBn: 'ক্রিকেট ক্যাপ', nameEn: 'Street Cricket Cap', price: 110, energyGain: 10, hungerGain: 0, description: 'Wearable green cricket cap', itemKind: 'accessory', wardrobeSlot: 'hat', equipValue: 'cricket_cap' },
    { id: 'white_topi', nameBn: 'সাদা টুপি', nameEn: 'White Prayer Topi', price: 90, energyGain: 12, hungerGain: 0, description: 'Classic embroidered white topi', itemKind: 'accessory', wardrobeSlot: 'hat', equipValue: 'white_topi' },
    { id: 'aviator_shades', nameBn: 'এভিয়েটর সানগ্লাস', nameEn: 'Aviator Sunglasses', price: 150, energyGain: 10, hungerGain: 0, description: 'Wearable dark aviator shades', itemKind: 'accessory', wardrobeSlot: 'eyewear', equipValue: 'aviator_shades' },
    { id: 'sports_pack', nameBn: 'স্পোর্টস ব্যাকপ্যাক', nameEn: 'Blue Sports Backpack', price: 220, energyGain: 12, hungerGain: 0, description: 'Wearable athletic backpack', itemKind: 'accessory', wardrobeSlot: 'backpack', equipValue: 'sports_pack' },
  ],
  barber: [
    { id: 'haircut', nameBn: 'হেয়ারকাট ও ফেসিয়াল', nameEn: 'Fresh Haircut & Grooming', price: 100, energyGain: 42, hungerGain: 0, description: 'Refreshing trim & cool towel', itemKind: 'consumable' },
  ],
  electronics: [
    { id: 'fan_battery', nameBn: 'রিচার্জেবল মিনি ফ্যান', nameEn: 'Pocket Mini Fan', price: 220, energyGain: 35, hungerGain: 0, description: 'Beat the city heat', itemKind: 'consumable' },
    { id: 'courier_bag', nameBn: 'কুরিয়ার স্লিং ব্যাগ', nameEn: 'Courier Sling Bag', price: 260, energyGain: 12, hungerGain: 0, description: 'Wearable orange delivery sling bag', itemKind: 'accessory', wardrobeSlot: 'backpack', equipValue: 'courier_bag' },
  ],
  workshop: [
    { id: 'racing_helmet', nameBn: 'রেসিং ফুল-ফেস হেলমেট', nameEn: 'Full-Face Racing Helmet', price: 340, energyGain: 15, hungerGain: 0, description: 'Protective red motorbike helmet', itemKind: 'accessory', wardrobeSlot: 'hat', equipValue: 'racing_helmet' },
    { id: 'fuel_jerrycan', nameBn: 'অকটেন ফুয়েল ক্যান (+Fuel)', nameEn: 'Octane Jerrycan (+Fuel)', price: 120, energyGain: 0, hungerGain: 0, description: 'Refills active vehicle fuel tank to 100%', itemKind: 'vehicle_part', vehicleBoost: 'fuel' },
    { id: 'repair_toolkit', nameBn: 'গাড়ি রিপেয়ার কিট (+Repair)', nameEn: 'Mechanic Repair Kit', price: 150, energyGain: 0, hungerGain: 0, description: 'Restores active vehicle condition to 100%', itemKind: 'vehicle_part', vehicleBoost: 'repair' },
    { id: 'energy_chai', nameBn: 'গ্যারেজ স্পেশাল রং চা', nameEn: 'Workshop Special Tea', price: 15, energyGain: 28, hungerGain: 10, description: 'Strong roadside mechanic tea', itemKind: 'consumable' },
    { id: 'water_bottle', nameBn: 'ঠান্ডা পানির বোতল', nameEn: 'Chilled Water Bottle', price: 20, energyGain: 26, hungerGain: 5, description: 'Refreshing cold water', itemKind: 'consumable' },
  ],
  fruit: [
    { id: 'mango', nameBn: 'টাটকা হিমসাগর আম', nameEn: 'Fresh Himsagar Mango', price: 70, energyGain: 34, hungerGain: 35, description: 'Juicy ripe Bangladeshi mangoes' },
    { id: 'coconut', nameBn: 'কচি ডাবের পানি', nameEn: 'Fresh Green Coconut', price: 60, energyGain: 45, hungerGain: 18, description: 'Natural chilled coconut water' },
  ],
  supermarket: [
    { id: 'snacks_combo', nameBn: 'সুপারশপ কম্বো প্যাক', nameEn: 'Supermarket Snack Combo', price: 110, energyGain: 38, hungerGain: 52, description: 'Juice, chips, and sandwich pack' },
    { id: 'cold_coffee', nameBn: 'কোল্ড কফি বোতল', nameEn: 'Iced Cold Coffee', price: 65, energyGain: 40, hungerGain: 15, description: 'Instant chilled caffeine boost' },
  ],
};

function trackGeo<T extends THREE.BufferGeometry>(ctx: BuildingBuilderContext, g: T): T {
  ctx.extraGeometries.push(g);
  return g;
}

function trackMat<T extends THREE.Material>(ctx: BuildingBuilderContext, m: T): T {
  ctx.extraMaterials.push(m);
  return m;
}

interface BuildingResourceCache {
  box: Map<string, THREE.BoxGeometry>;
  cyl: Map<string, THREE.CylinderGeometry>;
  torus: Map<string, THREE.TorusGeometry>;
  mat: Map<string, THREE.Material>;
}

const _ctxCache = new WeakMap<BuildingBuilderContext, BuildingResourceCache>();

function getCache(ctx: BuildingBuilderContext): BuildingResourceCache {
  let c = _ctxCache.get(ctx);
  if (!c) {
    c = { box: new Map(), cyl: new Map(), torus: new Map(), mat: new Map() };
    _ctxCache.set(ctx, c);
  }
  return c;
}

function getCachedBox(ctx: BuildingBuilderContext, w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  const c = getCache(ctx);
  let g = c.box.get(key);
  if (!g) {
    g = trackGeo(ctx, new THREE.BoxGeometry(w, h, d));
    c.box.set(key, g);
  }
  return g;
}

function getCachedCyl(
  ctx: BuildingBuilderContext,
  rt: number,
  rb: number,
  h: number,
  seg: number,
): THREE.CylinderGeometry {
  const key = `${rt.toFixed(3)}_${rb.toFixed(3)}_${h.toFixed(3)}_${seg}`;
  const c = getCache(ctx);
  let g = c.cyl.get(key);
  if (!g) {
    g = trackGeo(ctx, new THREE.CylinderGeometry(rt, rb, h, seg));
    c.cyl.set(key, g);
  }
  return g;
}

function getCachedTorus(
  ctx: BuildingBuilderContext,
  r: number,
  tube: number,
  rSeg: number,
  tSeg: number,
  arc = Math.PI * 2,
): THREE.TorusGeometry {
  const key = `${r.toFixed(3)}_${tube.toFixed(3)}_${rSeg}_${tSeg}_${arc.toFixed(3)}`;
  const c = getCache(ctx);
  let g = c.torus.get(key);
  if (!g) {
    g = trackGeo(ctx, new THREE.TorusGeometry(r, tube, rSeg, tSeg, arc));
    c.torus.set(key, g);
  }
  return g;
}

function getCachedMat<T extends THREE.Material>(
  ctx: BuildingBuilderContext,
  key: string,
  factory: () => T,
): T {
  const c = getCache(ctx);
  const existing = c.mat.get(key);
  if (existing) return existing as T;
  const created = trackMat(ctx, factory());
  c.mat.set(key, created);
  return created;
}

/**
 * Shared reusable architectural window with recessed backing, outer frame,
 * aluminum/wood mullions, iron security grill, sill ledge, and beveled chajja sunshade.
 */
export function addArchitecturalWindow(
  ctx: BuildingBuilderContext,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY: number,
  opts: {
    w?: number;
    h?: number;
    frameMat?: THREE.Material;
    sillMat?: THREE.Material;
    hasGrill?: boolean;
    hasChajja?: boolean;
    hasShutters?: boolean;
    shutterMat?: THREE.Material;
    litInterior?: boolean;
  } = {},
) {
  const w = opts.w ?? 1.36;
  const h = opts.h ?? 1.24;
  const frameMat = opts.frameMat ?? ctx.mats.concreteWall;
  const sillMat = opts.sillMat ?? ctx.mats.concreteDrain;

  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;
  parent.add(wg);

  const darkRecessMat = getCachedMat(
    ctx,
    opts.litInterior ? 'win_recess_lit' : 'win_recess_dark',
    () =>
      new THREE.MeshStandardMaterial({
        color: opts.litInterior ? 0x3b2f20 : 0x0f172a,
        emissive: opts.litInterior ? 0xd97706 : 0x000000,
        emissiveIntensity: opts.litInterior ? 0.22 : 0,
        roughness: 0.9,
      }),
  );

  // Outer perimeter jambs (top, bottom, left, right) creating true physical depth
  const jambT = 0.085;
  const jambD = 0.14;
  const topJamb = new THREE.Mesh(getCachedBox(ctx, w + jambT * 2, jambT, jambD), frameMat);
  topJamb.position.set(0, h / 2 + jambT / 2, 0.02);
  const botSill = new THREE.Mesh(getCachedBox(ctx, w + jambT * 2 + 0.12, 0.08, 0.24), sillMat);
  botSill.position.set(0, -h / 2 - 0.03, 0.06);
  const leftJamb = new THREE.Mesh(getCachedBox(ctx, jambT, h, jambD), frameMat);
  leftJamb.position.set(-w / 2 - jambT / 2, 0, 0.02);
  const rightJamb = new THREE.Mesh(getCachedBox(ctx, jambT, h, jambD), frameMat);
  rightJamb.position.set(w / 2 + jambT / 2, 0, 0.02);
  wg.add(topJamb, botSill, leftJamb, rightJamb);

  // Recessed interior cavity + reflective glass pane + central mullion
  const recess = new THREE.Mesh(getCachedBox(ctx, w, h, 0.04), darkRecessMat);
  recess.position.z = -0.02;
  const glass = new THREE.Mesh(getCachedBox(ctx, w - 0.04, h - 0.04, 0.025), ctx.mats.glassTinted);
  glass.position.z = 0.01;
  const centerMullion = new THREE.Mesh(getCachedBox(ctx, 0.055, h, 0.06), ctx.mats.ironMetal);
  centerMullion.position.z = 0.025;
  const transomBar = new THREE.Mesh(getCachedBox(ctx, w, 0.045, 0.055), ctx.mats.ironMetal);
  transomBar.position.set(0, h * 0.18, 0.025);
  wg.add(recess, glass, centerMullion, transomBar);

  if (opts.hasGrill !== false) {
    const barCount = Math.max(3, Math.round(w / 0.26));
    const barGeo = getCachedCyl(ctx, 0.015, 0.015, h - 0.04, 6);
    for (let i = 0; i < barCount; i++) {
      const gx = -w / 2 + 0.14 + (i / Math.max(1, barCount - 1)) * (w - 0.28);
      const bar = new THREE.Mesh(barGeo, ctx.mats.ironMetal);
      bar.position.set(gx, 0, 0.068);
      wg.add(bar);
    }
    const crossBar = new THREE.Mesh(getCachedBox(ctx, w - 0.06, 0.026, 0.026), ctx.mats.ironMetal);
    crossBar.position.set(0, -h * 0.12, 0.068);
    wg.add(crossBar);
  }

  if (opts.hasChajja !== false) {
    const chajja = new THREE.Mesh(getCachedBox(ctx, w + 0.34, 0.09, 0.44), frameMat);
    chajja.position.set(0, h / 2 + 0.11, 0.2);
    chajja.rotation.x = 0.08;
    wg.add(chajja);
  }

  if (opts.hasShutters) {
    const sMat = opts.shutterMat ?? ctx.mats.woodDark;
    const shutterGeo = getCachedBox(ctx, w * 0.42, h, 0.06);
    const slatGeo = getCachedBox(ctx, w * 0.34, 0.04, 0.02);
    for (const sx of [-1, 1]) {
      const shutter = new THREE.Mesh(shutterGeo, sMat);
      shutter.position.set(sx * (w / 2 + w * 0.24), 0, 0.05);
      shutter.rotation.y = sx * -0.18;
      wg.add(shutter);
      for (let ly = -h * 0.38; ly <= h * 0.38; ly += 0.18) {
        const slat = new THREE.Mesh(slatGeo, sMat);
        slat.position.set(sx * (w / 2 + w * 0.24), ly, 0.08);
        slat.rotation.x = 0.35;
        slat.rotation.y = sx * -0.18;
        wg.add(slat);
      }
    }
  }
}

/**
 * Adds a detailed recessed wooden/paneled entrance door with masonry steps,
 * lintel frame, brass handle, and porch light fixture.
 */
export function addPaneledDoorWithSteps(
  ctx: BuildingBuilderContext,
  parent: THREE.Object3D,
  x: number,
  yBase: number,
  z: number,
  rotY: number,
  trimMat: THREE.Material,
  isDouble = false,
) {
  const dg = new THREE.Group();
  dg.position.set(x, yBase, z);
  dg.rotation.y = rotY;
  parent.add(dg);

  const dw = isDouble ? 1.75 : 1.12;
  const dh = 2.18;

  // Frame posts + lintel
  const frameL = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.11, dh, 0.16)), trimMat);
  frameL.position.set(-dw / 2 - 0.05, dh / 2, 0.04);
  const frameR = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.11, dh, 0.16)), trimMat);
  frameR.position.set(dw / 2 + 0.05, dh / 2, 0.04);
  const lintel = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(dw + 0.32, 0.16, 0.28)), trimMat);
  lintel.position.set(0, dh + 0.06, 0.08);
  dg.add(frameL, frameR, lintel);

  // Carved wood door leaf + recessed relief panels + metallic handle
  const leaf = new THREE.Mesh(getCachedBox(ctx, dw, dh - 0.06, 0.09), ctx.mats.woodDark);
  leaf.position.set(0, dh / 2 - 0.02, 0.02);
  dg.add(leaf);

  const panelCols = isDouble ? [-dw * 0.24, dw * 0.24] : [0];
  const panelGeo = getCachedBox(ctx, dw * (isDouble ? 0.34 : 0.62), 0.62, 0.04);
  for (const px of panelCols) {
    for (const py of [0.62, 1.52]) {
      const panel = new THREE.Mesh(panelGeo, ctx.mats.woodWarm);
      panel.position.set(px, py, 0.06);
      dg.add(panel);
    }
  }
  const handle = new THREE.Mesh(getCachedBox(ctx, 0.04, 0.18, 0.05), ctx.mats.mosqueDomeGold);
  handle.position.set(isDouble ? 0.08 : dw * 0.36, 1.05, 0.085);
  dg.add(handle);

  // Two concrete entrance steps + porch light hood
  const step1 = new THREE.Mesh(getCachedBox(ctx, dw + 0.55, 0.16, 0.65), ctx.mats.concreteDrain);
  step1.position.set(0, -0.08, 0.32);
  const step2 = new THREE.Mesh(getCachedBox(ctx, dw + 0.72, 0.14, 0.38), ctx.mats.concreteWall);
  step2.position.set(0, -0.22, 0.62);
  const porchHood = new THREE.Mesh(getCachedBox(ctx, dw + 0.75, 0.1, 0.85), trimMat);
  porchHood.position.set(0, dh + 0.25, 0.42);
  const bulb = new THREE.Mesh(trackGeo(ctx, new THREE.SphereGeometry(0.09, 8, 8)), ctx.mats.warmBulb);
  bulb.position.set(0, dh + 0.15, 0.46);
  dg.add(step1, step2, porchHood, bulb);
}

/**
 * Adds a realistic Bangladeshi rooftop tank on raised brick/concrete pads,
 * supply manifold PVC piping, stairhead room with access door, and dish antenna.
 */
export function addRooftopEquipment(
  ctx: BuildingBuilderContext,
  parent: THREE.Object3D,
  w: number,
  d: number,
  roofY: number,
  wallMat: THREE.Material,
  hasDish = true,
) {
  const tankMat = getCachedMat(
    ctx,
    'rooftop_tank_black',
    () => new THREE.MeshPhysicalMaterial({ color: 0x16181c, roughness: 0.32, metalness: 0.08, clearcoat: 0.45 }),
  );
  const pvcMat = getCachedMat(
    ctx,
    'rooftop_pvc_pipe',
    () => new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42 }),
  );

  // Stairhead tower with metal access door & vent
  const stairW = Math.min(2.6, w * 0.34);
  const stairD = Math.min(2.6, d * 0.36);
  const stairX = -w * 0.2;
  const stairZ = -d * 0.15;
  const stairRoom = new THREE.Mesh(getCachedBox(ctx, stairW, 2.25, stairD), wallMat);
  stairRoom.position.set(stairX, roofY + 1.12, stairZ);
  stairRoom.castShadow = true;
  stairRoom.receiveShadow = true;
  const stairCap = new THREE.Mesh(getCachedBox(ctx, stairW + 0.28, 0.18, stairD + 0.28), ctx.mats.concreteDrain);
  stairCap.position.set(stairX, roofY + 2.3, stairZ);
  const stairDoor = new THREE.Mesh(getCachedBox(ctx, 0.85, 1.85, 0.08), ctx.mats.ironMetal);
  stairDoor.position.set(stairX, roofY + 0.94, stairZ + stairD / 2 + 0.02);
  parent.add(stairRoom, stairCap, stairDoor);

  // Raised concrete pad + ribbed black Gazi/RFL-style overhead water tank + plumbing pipes
  const tx = w * 0.24;
  const tz = d * 0.14;
  const pad = new THREE.Mesh(getCachedBox(ctx, 1.5, 0.24, 1.5), ctx.mats.concreteDrain);
  pad.position.set(tx, roofY + 0.12, tz);
  const tank = new THREE.Mesh(getCachedCyl(ctx, 0.62, 0.65, 1.32, 14), tankMat);
  tank.position.set(tx, roofY + 0.9, tz);
  const tankLid = new THREE.Mesh(getCachedCyl(ctx, 0.32, 0.34, 0.12, 10), tankMat);
  tankLid.position.set(tx, roofY + 1.6, tz);
  parent.add(pad, tank, tankLid);

  const ribGeo = getCachedTorus(ctx, 0.64, 0.025, 6, 14);
  for (const ry of [roofY + 0.56, roofY + 0.9, roofY + 1.24]) {
    const rib = new THREE.Mesh(ribGeo, tankMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(tx, ry, tz);
    parent.add(rib);
  }
  const outletPipe = new THREE.Mesh(getCachedCyl(ctx, 0.032, 0.032, 1.2, 6), pvcMat);
  outletPipe.rotation.z = Math.PI / 2;
  outletPipe.position.set(tx + 0.72, roofY + 0.34, tz);
  const dropPipe = new THREE.Mesh(getCachedCyl(ctx, 0.032, 0.032, 0.45, 6), pvcMat);
  dropPipe.position.set(tx + 1.25, roofY + 0.18, tz);
  parent.add(outletPipe, dropPipe);

  if (hasDish) {
    const pole = new THREE.Mesh(getCachedCyl(ctx, 0.028, 0.032, 0.9, 6), ctx.mats.ironMetal);
    pole.position.set(-w * 0.28, roofY + 0.45, d * 0.26);
    const dish = new THREE.Mesh(
      trackGeo(ctx, new THREE.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42)),
      ctx.mats.chromeMetal,
    );
    dish.rotation.x = 0.88;
    dish.position.set(-w * 0.28, roofY + 0.95, d * 0.26);
    parent.add(pole, dish);
  }
}

/**
 * Adds an exterior AC condenser unit with fan grille circle, louvered shroud,
 * mounting L-brackets, and insulated copper pipe drop.
 */
export function addDetailedAcUnit(
  ctx: BuildingBuilderContext,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  rotY = 0,
) {
  const acGroup = new THREE.Group();
  acGroup.position.set(x, y, z);
  acGroup.rotation.y = rotY;
  parent.add(acGroup);

  const body = new THREE.Mesh(getCachedBox(ctx, 0.76, 0.52, 0.3), ctx.mats.mosqueMarble);
  const fanCircle = new THREE.Mesh(getCachedCyl(ctx, 0.18, 0.18, 0.03, 12), ctx.mats.ironMetal);
  fanCircle.rotation.x = Math.PI / 2;
  fanCircle.position.set(-0.1, 0, 0.155);
  const fanRing = new THREE.Mesh(getCachedTorus(ctx, 0.185, 0.015, 6, 12), ctx.mats.concreteDrain);
  fanRing.position.set(-0.1, 0, 0.165);
  const labelPlate = new THREE.Mesh(getCachedBox(ctx, 0.18, 0.26, 0.02), ctx.mats.concreteDrain);
  labelPlate.position.set(0.22, 0.04, 0.155);
  const bracketGeo = getCachedBox(ctx, 0.05, 0.34, 0.36);
  const bracketL = new THREE.Mesh(bracketGeo, ctx.mats.ironMetal);
  bracketL.position.set(-0.28, -0.3, -0.02);
  const bracketR = new THREE.Mesh(bracketGeo, ctx.mats.ironMetal);
  bracketR.position.set(0.28, -0.3, -0.02);
  const copperPipe = new THREE.Mesh(getCachedCyl(ctx, 0.022, 0.022, 0.55, 6), ctx.mats.concreteWall);
  copperPipe.position.set(0.36, -0.1, -0.05);
  acGroup.add(body, fanCircle, fanRing, labelPlate, bracketL, bracketR, copperPipe);
}

/**
 * Adds exterior rainwater PVC downpipe with hopper + wall brackets and electrical meter box.
 */
export function addDownpipeAndMeter(
  ctx: BuildingBuilderContext,
  parent: THREE.Object3D,
  pipeX: number,
  pipeZ: number,
  height: number,
  meterX: number,
  meterZ: number,
) {
  const pvcMat = getCachedMat(
    ctx,
    'downpipe_pvc',
    () => new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45 }),
  );
  const pipe = new THREE.Mesh(getCachedCyl(ctx, 0.055, 0.055, height, 8), pvcMat);
  pipe.position.set(pipeX, height / 2, pipeZ);
  parent.add(pipe);

  const hopper = new THREE.Mesh(getCachedCyl(ctx, 0.12, 0.06, 0.2, 8), pvcMat);
  hopper.position.set(pipeX, height - 0.14, pipeZ);
  parent.add(hopper);

  const clampGeo = getCachedBox(ctx, 0.14, 0.04, 0.14);
  for (let cy = 1.2; cy < height - 0.6; cy += 2.2) {
    const clamp = new THREE.Mesh(clampGeo, ctx.mats.ironMetal);
    clamp.position.set(pipeX, cy, pipeZ);
    parent.add(clamp);
  }

  // DESCO/REB style exterior electric meter box + vertical conduit
  const meterBox = new THREE.Mesh(getCachedBox(ctx, 0.38, 0.5, 0.16), ctx.mats.concreteDrain);
  meterBox.position.set(meterX, 1.55, meterZ);
  const meterWindow = new THREE.Mesh(getCachedBox(ctx, 0.18, 0.16, 0.03), ctx.mats.glassTinted);
  meterWindow.position.set(meterX, 1.62, meterZ + 0.08);
  const conduit = new THREE.Mesh(getCachedCyl(ctx, 0.02, 0.02, Math.max(1.8, height - 1.5), 6), ctx.mats.ironMetal);
  conduit.position.set(meterX, 1.55 + (height - 1.5) * 0.5, meterZ + 0.02);
  parent.add(meterBox, meterWindow, conduit);
}

/**
 * Adds a detailed 1-2 story Bangladeshi Small House with raised stepped plinth,
 * paneled entrance door + steps, recessed grilled windows, balcony side walls & pickets,
 * rainwater downpipe, electric meter, rooftop tank/stairhead, and brick gate pillars.
 */
export function addSmallHouse(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
  rotY: number,
  floors: 1 | 2,
  wallColor: number,
  trimColor = 0xe7e5e4,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const w = 7.4;
  const d = 6.2;
  const h = floors * 3.15;

  const wallMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      map: ctx.mats.concreteWall.map,
      normalMap: ctx.mats.concreteWall.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: wallColor,
      roughness: 0.86,
    }),
  );
  const trimMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.74 }));

  // Stepped concrete plinth + damp base band
  const plinth = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(w + 0.54, 0.38, d + 0.54)), ctx.mats.concreteDrain);
  plinth.position.y = 0.19;
  plinth.receiveShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(w, h, d)), wallMat);
  body.position.y = h / 2 + 0.36;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Mid floor cornice & roof drip-edge slab + parapet coping
  for (let f = 1; f <= floors; f++) {
    const slab = new THREE.Mesh(getCachedBox(ctx, w + 0.42, 0.22, d + 0.42), trimMat);
    slab.position.y = 0.36 + f * 3.15;
    slab.receiveShadow = true;
    g.add(slab);
  }

  const parapetH = 0.65;
  const roofY = h + 0.47;
  const pFront = new THREE.Mesh(getCachedBox(ctx, w + 0.28, parapetH, 0.2), wallMat);
  pFront.position.set(0, roofY + parapetH / 2, d / 2 + 0.04);
  const pBack = new THREE.Mesh(getCachedBox(ctx, w + 0.28, parapetH, 0.2), wallMat);
  pBack.position.set(0, roofY + parapetH / 2, -d / 2 - 0.04);
  const pLeft = new THREE.Mesh(getCachedBox(ctx, 0.2, parapetH, d + 0.28), wallMat);
  pLeft.position.set(-w / 2 - 0.04, roofY + parapetH / 2, 0);
  const pRight = new THREE.Mesh(getCachedBox(ctx, 0.2, parapetH, d + 0.28), wallMat);
  pRight.position.set(w / 2 + 0.04, roofY + parapetH / 2, 0);
  g.add(pFront, pBack, pLeft, pRight);

  addRooftopEquipment(ctx, g, w, d, roofY, wallMat, floors === 2);

  // Paneled wood door + concrete steps on front (+Z)
  addPaneledDoorWithSteps(ctx, g, -1.5, 0.38, d / 2 + 0.02, 0, trimMat, false);

  // Recessed grilled windows on all 4 facades
  for (let f = 0; f < floors; f++) {
    const wy = 1.9 + f * 3.15;
    addArchitecturalWindow(ctx, g, 1.55, wy, d / 2 + 0.02, 0, {
      w: 1.42,
      h: 1.24,
      frameMat: trimMat,
      litInterior: f === 0,
    });
    if (f > 0) {
      addArchitecturalWindow(ctx, g, -1.5, wy, d / 2 + 0.02, 0, {
        w: 1.28,
        h: 1.24,
        frameMat: trimMat,
      });
    }
    addArchitecturalWindow(ctx, g, w / 2 + 0.02, wy, 0.8, Math.PI / 2, {
      w: 1.32,
      h: 1.18,
      frameMat: trimMat,
    });
    addArchitecturalWindow(ctx, g, -w / 2 - 0.02, wy, -0.6, -Math.PI / 2, {
      w: 1.32,
      h: 1.18,
      frameMat: trimMat,
    });
    addArchitecturalWindow(ctx, g, 0, wy, -d / 2 - 0.02, Math.PI, {
      w: 1.4,
      h: 1.18,
      frameMat: trimMat,
    });
  }

  // Front enclosed balcony on 2-story small houses
  if (floors === 2) {
    const by = 3.55;
    const balc = new THREE.Mesh(getCachedBox(ctx, 3.4, 0.14, 1.05), trimMat);
    balc.position.set(1.45, by, d / 2 + 0.52);
    const wingL = new THREE.Mesh(getCachedBox(ctx, 0.14, 0.96, 1.05), wallMat);
    wingL.position.set(-0.18, by + 0.52, d / 2 + 0.52);
    const wingR = new THREE.Mesh(getCachedBox(ctx, 0.14, 0.96, 1.05), wallMat);
    wingR.position.set(3.08, by + 0.52, d / 2 + 0.52);
    const railTop = new THREE.Mesh(getCachedBox(ctx, 3.3, 0.06, 0.08), ctx.mats.ironMetal);
    railTop.position.set(1.45, by + 0.96, d / 2 + 1.0);
    g.add(balc, wingL, wingR, railTop);
    const postGeo = getCachedBox(ctx, 0.035, 0.88, 0.035);
    for (let rx = -0.05; rx <= 2.95; rx += 0.35) {
      const post = new THREE.Mesh(postGeo, ctx.mats.ironMetal);
      post.position.set(rx, by + 0.5, d / 2 + 1.0);
      g.add(post);
    }
    addDetailedAcUnit(ctx, g, -2.5, by + 1.15, d / 2 + 0.16, 0);
  }

  addDownpipeAndMeter(ctx, g, w / 2 + 0.06, d / 2 - 0.25, h + 0.3, -w / 2 + 0.45, d / 2 + 0.08);

  // Compound Boundary Wall with Capped Brick Pillars & Double-Leaf Iron Gate
  const gateZ = d / 2 + 2.3;
  const wallLeft = new THREE.Mesh(getCachedBox(ctx, 2.55, 1.55, 0.22), wallMat);
  wallLeft.position.set(-2.65, 0.78, gateZ);
  const wallRight = new THREE.Mesh(getCachedBox(ctx, 2.55, 1.55, 0.22), wallMat);
  wallRight.position.set(2.65, 0.78, gateZ);
  g.add(wallLeft, wallRight);

  const pillarGeo = getCachedBox(ctx, 0.36, 1.82, 0.36);
  const capGeo = getCachedBox(ctx, 0.46, 0.12, 0.46);
  for (const px of [-3.85, -1.32, 1.32, 3.85]) {
    const pillar = new THREE.Mesh(pillarGeo, trimMat);
    pillar.position.set(px, 0.91, gateZ);
    const cap = new THREE.Mesh(capGeo, ctx.mats.concreteDrain);
    cap.position.set(px, 1.88, gateZ);
    g.add(pillar, cap);
  }

  // Twin grilled gate leaves
  const gateFrameTop = new THREE.Mesh(getCachedBox(ctx, 2.34, 0.06, 0.07), ctx.mats.ironMetal);
  gateFrameTop.position.set(0, 1.48, gateZ);
  const gateFrameBot = new THREE.Mesh(getCachedBox(ctx, 2.34, 0.06, 0.07), ctx.mats.ironMetal);
  gateFrameBot.position.set(0, 0.22, gateZ);
  const gateMid = new THREE.Mesh(getCachedBox(ctx, 2.34, 0.32, 0.05), ctx.mats.ironMetal);
  gateMid.position.set(0, 0.5, gateZ);
  g.add(gateFrameTop, gateFrameBot, gateMid);
  const picketGeo = getCachedCyl(ctx, 0.018, 0.018, 1.34, 6);
  for (let gx = -1.05; gx <= 1.05; gx += 0.21) {
    const picket = new THREE.Mesh(picketGeo, ctx.mats.ironMetal);
    picket.position.set(gx, 0.88, gateZ);
    g.add(picket);
  }

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const ww = Math.abs(w * cos) + Math.abs((d + 2.6) * sin);
  const dd = Math.abs(w * sin) + Math.abs((d + 2.6) * cos);
  ctx.regCollider(cx + 1.1 * sin, cz + 1.1 * cos, ww, dd, h + 1);
}

/**
 * Adds a contemporary Modern Bangladeshi House / Duplex with glass-railing balconies,
 * individual framed multi-pane windows, louver fins, AC condenser units, and rooftop pergola.
 */
export function addModernHouse(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
  rotY: number,
  floors = 3,
  accentColor = 0xb45309,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const w = 9.4;
  const d = 8.0;
  const h = floors * 3.25;

  const baseMat = getCachedMat(
    ctx,
    'modern_house_base',
    () =>
      new THREE.MeshStandardMaterial({
        map: ctx.mats.concreteWall.map,
        normalMap: ctx.mats.concreteWall.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        color: 0xe7e2d8,
        roughness: 0.74,
      }),
  );
  const accentMat = getCachedMat(
    ctx,
    `modern_accent_${accentColor.toString(16)}`,
    () =>
      new THREE.MeshStandardMaterial({
        map: ctx.mats.exposedBrick.map,
        normalMap: ctx.mats.exposedBrick.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        color: accentColor,
        roughness: 0.72,
      }),
  );
  const darkSlateMat = getCachedMat(
    ctx,
    'modern_dark_slate',
    () => new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.62, metalness: 0.15 }),
  );

  const plinth = new THREE.Mesh(getCachedBox(ctx, w + 0.5, 0.3, d + 0.5), darkSlateMat);
  plinth.position.y = 0.15;
  plinth.receiveShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(getCachedBox(ctx, w, h, d), baseMat);
  body.position.y = h / 2 + 0.25;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Architectural brick/timber vertical accent wing + horizontal privacy slats
  const fin = new THREE.Mesh(getCachedBox(ctx, 2.85, h + 0.8, d + 0.36), accentMat);
  fin.position.set(-w * 0.28, (h + 0.8) / 2 + 0.25, 0);
  fin.castShadow = true;
  fin.receiveShadow = true;
  g.add(fin);

  // Vertical wood louver blades along stair core
  const bladeGeo = getCachedBox(ctx, 0.06, h - 0.6, 0.18);
  for (let lx = -3.75; lx <= -1.45; lx += 0.32) {
    const blade = new THREE.Mesh(bladeGeo, ctx.mats.woodDark);
    blade.position.set(lx, h / 2 + 0.35, d / 2 + 0.22);
    g.add(blade);
  }

  // Ground-floor double glass-and-wood entrance lobby door
  addPaneledDoorWithSteps(ctx, g, w * 0.18, 0.3, d / 2 + 0.02, 0, darkSlateMat, true);

  for (let f = 0; f < floors; f++) {
    const fy = 0.25 + f * 3.25;
    const slab = new THREE.Mesh(getCachedBox(ctx, w + 0.48, 0.24, d + 0.48), darkSlateMat);
    slab.position.y = fy + 3.25;
    g.add(slab);

    if (f > 0) {
      // Framed multi-pane sliding balcony window
      addArchitecturalWindow(ctx, g, w * 0.18, fy + 1.55, d / 2 + 0.02, 0, {
        w: 3.15,
        h: 1.95,
        frameMat: darkSlateMat,
        sillMat: darkSlateMat,
        hasGrill: false,
        hasChajja: false,
        litInterior: f === 1,
      });

      // Cantilevered balcony with side privacy fins, glass balustrade & stainless handrail
      const bFloor = new THREE.Mesh(getCachedBox(ctx, 4.2, 0.16, 1.3), darkSlateMat);
      bFloor.position.set(w * 0.18, fy + 0.14, d / 2 + 0.64);
      const sideFinL = new THREE.Mesh(getCachedBox(ctx, 0.14, 1.0, 1.28), baseMat);
      sideFinL.position.set(w * 0.18 - 2.04, fy + 0.64, d / 2 + 0.64);
      const sideFinR = new THREE.Mesh(getCachedBox(ctx, 0.14, 1.0, 1.28), baseMat);
      sideFinR.position.set(w * 0.18 + 2.04, fy + 0.64, d / 2 + 0.64);
      const bGlass = new THREE.Mesh(getCachedBox(ctx, 3.96, 0.92, 0.06), ctx.mats.glassTinted);
      bGlass.position.set(w * 0.18, fy + 0.66, d / 2 + 1.24);
      const bRail = new THREE.Mesh(getCachedBox(ctx, 4.12, 0.06, 0.09), ctx.mats.chromeMetal);
      bRail.position.set(w * 0.18, fy + 1.15, d / 2 + 1.24);
      g.add(bFloor, sideFinL, sideFinR, bGlass, bRail);

      addDetailedAcUnit(ctx, g, -w * 0.28, fy + 1.25, d / 2 + 0.36, 0);
    }

    // Side & rear architectural windows
    addArchitecturalWindow(ctx, g, w / 2 + 0.02, fy + 1.75, 1.3, Math.PI / 2, {
      w: 1.55,
      h: 1.35,
      frameMat: darkSlateMat,
      hasGrill: true,
    });
    addArchitecturalWindow(ctx, g, w / 2 + 0.02, fy + 1.75, -1.8, Math.PI / 2, {
      w: 1.55,
      h: 1.35,
      frameMat: darkSlateMat,
      hasGrill: true,
    });
    addArchitecturalWindow(ctx, g, -w / 2 - 0.02, fy + 1.75, 0, -Math.PI / 2, {
      w: 1.75,
      h: 1.35,
      frameMat: darkSlateMat,
      hasGrill: true,
    });
  }

  addDownpipeAndMeter(ctx, g, w / 2 + 0.08, d / 2 - 0.32, h + 0.25, w * 0.38, d / 2 + 0.08);

  // Rooftop parapet, wooden pergola rafters & tank/stairhead equipment
  const roofY = h + 0.37;
  const parapet = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(w + 0.32, 0.72, d + 0.32)), baseMat);
  parapet.position.y = roofY + 0.34;
  g.add(parapet);

  // Pergola timber beams over front roof deck
  const rafterGeo = getCachedBox(ctx, 0.12, 0.16, 3.2);
  for (let rx = -0.2; rx <= 3.4; rx += 0.72) {
    const rafter = new THREE.Mesh(rafterGeo, ctx.mats.woodDark);
    rafter.position.set(rx, roofY + 2.35, 1.4);
    g.add(rafter);
  }
  const pPostGeo = getCachedBox(ctx, 0.22, 2.3, 0.22);
  for (const px of [-0.2, 3.4]) {
    const pPost = new THREE.Mesh(pPostGeo, darkSlateMat);
    pPost.position.set(px, roofY + 1.15, 2.8);
    g.add(pPost);
  }

  addRooftopEquipment(ctx, g, w, d, roofY + 0.4, accentMat, true);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const ww = Math.abs((w + 0.5) * cos) + Math.abs((d + 0.8) * sin);
  const dd = Math.abs((w + 0.5) * sin) + Math.abs((d + 0.8) * cos);
  ctx.regCollider(cx, cz, ww, dd, h);
}

/**
 * Adds an Old Heritage Bangladeshi Building with weathered mossy plaster,
 * arched window pediments, wooden louvered shutters, wrought-iron veranda, and brick pilasters.
 */
export function addOldHeritageBuilding(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
  rotY: number,
  floors = 2,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const w = 10.2;
  const d = 7.4;
  const h = floors * 3.45;

  const agedPlasterMat = getCachedMat(
    ctx,
    'heritage_aged_plaster',
    () =>
      new THREE.MeshStandardMaterial({
        map: ctx.mats.concreteDrain.map,
        normalMap: ctx.mats.concreteDrain.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        color: 0xb69c78,
        roughness: 0.94,
      }),
  );
  const shutterMat = getCachedMat(
    ctx,
    'heritage_shutter_green',
    () => new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.82 }),
  );
  const rustMat = ctx.mats.tinRoofRust;

  const plinth = new THREE.Mesh(getCachedBox(ctx, w + 0.38, 0.72, d + 0.38), ctx.mats.concreteDrain);
  plinth.position.y = 0.36;
  plinth.receiveShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(getCachedBox(ctx, w, h, d), agedPlasterMat);
  body.position.y = h / 2 + 0.4;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Decorative brick corner pilasters & capitals
  const pilGeo = getCachedBox(ctx, 0.48, h, 0.28);
  const capGeo = getCachedBox(ctx, 0.62, 0.22, 0.36);
  for (const px of [-w / 2 + 0.35, -1.75, 1.75, w / 2 - 0.35]) {
    const pilaster = new THREE.Mesh(pilGeo, ctx.mats.exposedBrick);
    pilaster.position.set(px, h / 2 + 0.4, d / 2 + 0.08);
    const cap = new THREE.Mesh(capGeo, agedPlasterMat);
    cap.position.set(px, h + 0.28, d / 2 + 0.08);
    g.add(pilaster, cap);
  }

  addPaneledDoorWithSteps(ctx, g, 0, 0.48, d / 2 + 0.04, 0, ctx.mats.exposedBrick, true);

  for (let f = 0; f < floors; f++) {
    const fy = 0.4 + f * 3.45;
    const cornice = new THREE.Mesh(getCachedBox(ctx, w + 0.52, 0.28, d + 0.52), agedPlasterMat);
    cornice.position.y = fy + 3.45;
    g.add(cornice);

    // Tall wooden-shuttered heritage windows with arched plaster pediments
    const wxList = f === 0 ? [-3.35, 3.35] : [-3.35, 0, 3.35];
    for (const wx of wxList) {
      addArchitecturalWindow(ctx, g, wx, fy + 1.85, d / 2 + 0.04, 0, {
        w: 1.24,
        h: 1.78,
        frameMat: agedPlasterMat,
        sillMat: ctx.mats.exposedBrick,
        hasGrill: true,
        hasChajja: false,
        hasShutters: true,
        shutterMat,
      });
      const archFan = new THREE.Mesh(
        trackGeo(ctx, new THREE.CylinderGeometry(0.66, 0.66, 0.16, 10, 1, false, 0, Math.PI)),
        ctx.mats.exposedBrick,
      );
      archFan.rotation.z = Math.PI / 2;
      archFan.rotation.y = Math.PI / 2;
      archFan.position.set(wx, fy + 2.74, d / 2 + 0.06);
      g.add(archFan);
    }

    // Side shuttered windows
    for (const sx of [-w / 2 - 0.03, w / 2 + 0.03]) {
      addArchitecturalWindow(ctx, g, sx, fy + 1.85, 0, sx > 0 ? Math.PI / 2 : -Math.PI / 2, {
        w: 1.18,
        h: 1.65,
        frameMat: agedPlasterMat,
        hasShutters: true,
        shutterMat,
      });
    }

    if (f === 1) {
      // Rusted wrought-iron upper veranda with decorative vertical balusters
      const verFloor = new THREE.Mesh(getCachedBox(ctx, w * 0.72, 0.16, 1.1), agedPlasterMat);
      verFloor.position.set(0, fy + 0.12, d / 2 + 0.54);
      const verRail = new THREE.Mesh(getCachedBox(ctx, w * 0.72, 0.07, 0.08), rustMat);
      verRail.position.set(0, fy + 1.08, d / 2 + 1.04);
      g.add(verFloor, verRail);
      const barGeo = getCachedBox(ctx, 0.04, 0.92, 0.04);
      for (let bx = -w * 0.34; bx <= w * 0.34; bx += 0.36) {
        const bar = new THREE.Mesh(barGeo, rustMat);
        bar.position.set(bx, fy + 0.6, d / 2 + 1.04);
        g.add(bar);
      }
    }
  }

  addDownpipeAndMeter(ctx, g, w / 2 + 0.08, d / 2 - 0.35, h + 0.4, -w / 2 + 0.55, d / 2 + 0.08);

  // Ornate stepped rooftop parapet crest + corner urn finials
  const roofY = h + 0.54;
  const crest = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(4.1, 1.15, 0.38)), agedPlasterMat);
  crest.position.set(0, roofY + 0.58, d / 2 + 0.06);
  const crestCap = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(4.4, 0.2, 0.46)), ctx.mats.exposedBrick);
  crestCap.position.set(0, roofY + 1.2, d / 2 + 0.06);
  g.add(crest, crestCap);

  for (const fx of [-w / 2 + 0.3, w / 2 - 0.3]) {
    const finial = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.14, 0.22, 0.85, 8)), agedPlasterMat);
    finial.position.set(fx, roofY + 0.42, d / 2 + 0.06);
    g.add(finial);
  }

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  ctx.regCollider(cx, cz, Math.abs(w * cos) + Math.abs(d * sin), Math.abs(w * sin) + Math.abs(d * cos), h);
}

/**
 * Adds a distinct enterable/interactive Bangladeshi Specialty Shop with interior props
 * (shelves, glass showcase, fridge, hanging sign, rolled shutter, awning).
 */
export function addSpecialtyShop(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  opts: {
    id: string;
    kind: SpecialtyShopKind;
    cx: number;
    cz: number;
    rotY: number;
    titleBn: string;
    titleEn: string;
    bannerBg: string;
    wallHex?: number;
  },
) {
  const { id, kind, cx, cz, rotY, titleBn, titleEn, bannerBg } = opts;
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const w = 8.4;
  const d = 7.4;
  const wallHex = opts.wallHex ?? 0xded9cf;
  const wallMat = getCachedMat(
    ctx,
    `shop_wall_${wallHex}`,
    () =>
      new THREE.MeshStandardMaterial({
        map: ctx.mats.concreteWall.map,
        color: wallHex,
        roughness: 0.85,
      }),
  );
  const tileLightMat = getCachedMat(
    ctx,
    'shop_tile_light',
    () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.28,
        metalness: 0.04,
        clearcoat: 0.45,
      }),
  );
  const tileAccentMat = getCachedMat(
    ctx,
    'shop_tile_accent',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.36,
      }),
  );
  const moldingMat = getCachedMat(
    ctx,
    'shop_molding',
    () => new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 }),
  );
  const tubeGlowMat = getCachedMat(
    ctx,
    'shop_tube_glow',
    () =>
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xe0f2fe,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
  );

  const floor = new THREE.Mesh(getCachedBox(ctx, w, 0.16, d), tileLightMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  g.add(floor);

  const tileStripGeo = getCachedBox(ctx, w - 0.6, 0.012, 0.05);
  for (let tz = -d / 2 + 1.1; tz < d / 2 - 0.4; tz += 1.2) {
    const strip = new THREE.Mesh(tileStripGeo, tileAccentMat);
    strip.position.set(0, 0.165, tz);
    g.add(strip);
  }

  const back = new THREE.Mesh(getCachedBox(ctx, w, 3.6, 0.28), wallMat);
  back.position.set(0, 1.8, -d / 2 + 0.14);
  back.castShadow = true;
  back.receiveShadow = true;
  const sideWallGeo = getCachedBox(ctx, 0.28, 3.6, d);
  const left = new THREE.Mesh(sideWallGeo, wallMat);
  left.position.set(-w / 2 + 0.14, 1.8, 0);
  left.castShadow = true;
  left.receiveShadow = true;
  const right = new THREE.Mesh(sideWallGeo, wallMat);
  right.position.set(w / 2 - 0.14, 1.8, 0);
  right.castShadow = true;
  right.receiveShadow = true;
  const roof = new THREE.Mesh(getCachedBox(ctx, w + 0.4, 0.34, d + 0.4), ctx.mats.concreteWall);
  roof.position.y = 3.72;
  roof.castShadow = true;
  const parapet = new THREE.Mesh(getCachedBox(ctx, w + 0.45, 0.32, d + 0.45), ctx.mats.concreteDrain);
  parapet.position.y = 4.02;
  g.add(back, left, right, roof, parapet);

  const baseBack = new THREE.Mesh(getCachedBox(ctx, w - 0.56, 0.14, 0.06), moldingMat);
  baseBack.position.set(0, 0.23, -d / 2 + 0.3);
  const baseSideGeo = getCachedBox(ctx, 0.06, 0.14, d - 0.56);
  const baseL = new THREE.Mesh(baseSideGeo, moldingMat);
  baseL.position.set(-w / 2 + 0.3, 0.23, 0);
  const baseR = new THREE.Mesh(baseSideGeo, moldingMat);
  baseR.position.set(w / 2 - 0.3, 0.23, 0);
  g.add(baseBack, baseL, baseR);

  const shutterBox = new THREE.Mesh(getCachedBox(ctx, w - 0.4, 0.46, 0.46), ctx.mats.ironMetal);
  shutterBox.position.set(0, 3.22, d / 2 - 0.15);
  const shutterApron = new THREE.Mesh(getCachedBox(ctx, w - 0.6, 0.38, 0.07), ctx.mats.tinRoofSilver);
  shutterApron.position.set(0, 2.82, d / 2 - 0.12);
  g.add(shutterBox, shutterApron);
  const channelGeo = getCachedBox(ctx, 0.1, 2.95, 0.12);
  const strutGeo = getCachedCyl(ctx, 0.03, 0.03, 1.55, 6);
  for (const sx of [-w / 2 + 0.34, w / 2 - 0.34]) {
    const channel = new THREE.Mesh(channelGeo, ctx.mats.ironMetal);
    channel.position.set(sx, 1.62, d / 2 - 0.12);
    const strut = new THREE.Mesh(strutGeo, ctx.mats.ironMetal);
    strut.rotation.x = 0.85;
    strut.position.set(sx * 0.92, 2.55, d / 2 + 0.58);
    g.add(channel, strut);
  }

  const awning = new THREE.Mesh(
    getCachedBox(ctx, w + 0.2, 0.08, 1.85),
    kind === 'pharmacy' || kind === 'fruit' ? ctx.mats.tinRoofBlue : ctx.mats.tinRoofRust,
  );
  awning.position.set(0, 2.75, d / 2 + 0.85);
  awning.rotation.x = 0.22;
  g.add(awning);

  const fanRod = new THREE.Mesh(getCachedCyl(ctx, 0.03, 0.03, 0.42, 6), ctx.mats.chromeMetal);
  fanRod.position.set(0, 3.36, 0.7);
  const fanHub = new THREE.Mesh(getCachedCyl(ctx, 0.14, 0.14, 0.1, 10), tileLightMat);
  fanHub.position.set(0, 3.16, 0.7);
  g.add(fanRod, fanHub);
  const bladeGeo = getCachedBox(ctx, 0.68, 0.018, 0.13);
  for (let b = 0; b < 3; b++) {
    const ang = (b * Math.PI * 2) / 3;
    const blade = new THREE.Mesh(bladeGeo, tileLightMat);
    blade.position.set(Math.cos(ang) * 0.42, 3.16, 0.7 + Math.sin(ang) * 0.42);
    blade.rotation.y = -ang;
    blade.rotation.x = 0.12;
    g.add(blade);
  }
  const tubeBody = new THREE.Mesh(getCachedBox(ctx, 1.5, 0.08, 0.12), ctx.mats.chromeMetal);
  tubeBody.position.set(0, 3.5, -1.25);
  const tubeLamp = new THREE.Mesh(getCachedCyl(ctx, 0.025, 0.025, 1.42, 8), tubeGlowMat);
  tubeLamp.rotation.z = Math.PI / 2;
  tubeLamp.position.set(0, 3.44, -1.25);
  g.add(tubeBody, tubeLamp);

  const counterMat = getCachedMat(
    ctx,
    'shop_counter_mat',
    () => new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52 }),
  );
  const counterTopMat = getCachedMat(
    ctx,
    'shop_counter_top_mat',
    () => new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.25, clearcoat: 0.5 }),
  );
  const counter = new THREE.Mesh(getCachedBox(ctx, 4.4, 0.94, 0.78), counterMat);
  counter.position.set(0, 0.55, -0.4);
  const counterTop = new THREE.Mesh(getCachedBox(ctx, 4.52, 0.07, 0.86), counterTopMat);
  counterTop.position.set(0, 1.05, -0.4);
  const glassTop = new THREE.Mesh(getCachedBox(ctx, 2.6, 0.44, 0.7), ctx.mats.glassTinted);
  glassTop.position.set(-0.65, 1.3, -0.4);
  const showcaseFrame = new THREE.Mesh(getCachedBox(ctx, 2.64, 0.04, 0.72), ctx.mats.chromeMetal);
  showcaseFrame.position.set(-0.65, 1.53, -0.4);
  const cashRegister = new THREE.Mesh(getCachedBox(ctx, 0.55, 0.34, 0.42), ctx.mats.ironMetal);
  cashRegister.position.set(1.45, 1.25, -0.42);
  g.add(counter, counterTop, glassTop, showcaseFrame, cashRegister);

  const shelfFrame = new THREE.Mesh(getCachedBox(ctx, 6.6, 2.3, 0.1), ctx.mats.woodDark);
  shelfFrame.position.set(0, 1.32, -d / 2 + 0.42);
  g.add(shelfFrame);
  const shelfPostGeo = getCachedBox(ctx, 0.08, 2.3, 0.56);
  for (const sx of [-3.25, -1.1, 1.1, 3.25]) {
    const post = new THREE.Mesh(shelfPostGeo, ctx.mats.woodDark);
    post.position.set(sx, 1.32, -d / 2 + 0.66);
    g.add(post);
  }
  const paletteByKind: Record<SpecialtyShopKind, number[]> = {
    pharmacy: [0xef4444, 0x22c55e, 0x3b82f6, 0xf8fafc],
    bakery: [0xd97706, 0xfbbf24, 0x92400e, 0xfde68a],
    mobile: [0x1e293b, 0x0ea5e9, 0x6366f1, 0xe2e8f0],
    fruit: [0xef4444, 0x22c55e, 0xf97316, 0xfacc15],
    clothing: [0xbe123c, 0x1d4ed8, 0x047857, 0xf59e0b],
    restaurant: [0xb91c1c, 0xf59e0b, 0xf8fafc, 0x15803d],
    barber: [0xe2e8f0, 0x0284c7, 0x0f172a, 0x38bdf8],
    electronics: [0x0f172a, 0x0284c7, 0x64748b, 0x38bdf8],
    supermarket: [0xef4444, 0x16a34a, 0x2563eb, 0xf59e0b],
    workshop: [0x334155, 0xb91c1c, 0xf59e0b, 0x64748b],
  };
  const prodPalette = paletteByKind[kind];
  const prodMetal = kind === 'restaurant' ? 0.35 : 0.06;
  const prodMats = prodPalette.map((hex) =>
    getCachedMat(
      ctx,
      `prod_${hex}_${prodMetal}`,
      () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.42, metalness: prodMetal }),
    ),
  );
  const plankGeo = getCachedBox(ctx, 6.55, 0.06, 0.54);
  const prodCylGeo = getCachedCyl(ctx, 0.11, 0.12, 0.28, 8);
  const prodBoxGeo = getCachedBox(ctx, 0.34, kind === 'clothing' ? 0.18 : 0.32, 0.28);
  const shelfYLevels = [0.55, 1.12, 1.68, 2.22];
  for (let ti = 0; ti < shelfYLevels.length; ti++) {
    const sy = shelfYLevels[ti];
    const plank = new THREE.Mesh(plankGeo, ctx.mats.woodWarm);
    plank.position.set(0, sy, -d / 2 + 0.66);
    g.add(plank);
    for (let px = -2.85; px <= 2.85; px += 0.58) {
      if (Math.abs(px + 1.1) < 0.16 || Math.abs(px - 1.1) < 0.16) continue;
      const pMat = prodMats[(ti + Math.abs(Math.round(px * 3))) % prodMats.length];
      const itemMesh =
        kind === 'fruit' || (ti % 2 === 1 && kind !== 'clothing' && kind !== 'mobile')
          ? new THREE.Mesh(prodCylGeo, pMat)
          : new THREE.Mesh(prodBoxGeo, pMat);
      itemMesh.position.set(px, sy + 0.18, -d / 2 + 0.68);
      g.add(itemMesh);
    }
  }

  const dispItemGeo = getCachedBox(ctx, 0.28, 0.16, 0.34);
  for (let cxPos = -1.7; cxPos <= 0.45; cxPos += 0.42) {
    const pMat = prodMats[Math.abs(Math.round(cxPos * 5)) % prodMats.length];
    const dispItem = new THREE.Mesh(dispItemGeo, pMat);
    dispItem.position.set(cxPos, 1.18, -0.4);
    g.add(dispItem);
  }

  const fridgeCabinet = new THREE.Mesh(getCachedBox(ctx, 1.12, 2.15, 0.92), counterMat);
  fridgeCabinet.position.set(w / 2 - 0.95, 1.18, -d / 2 + 1.25);
  const fridgeDoor = new THREE.Mesh(getCachedBox(ctx, 0.92, 1.75, 0.06), ctx.mats.glassTinted);
  fridgeDoor.position.set(w / 2 - 0.95, 1.22, -d / 2 + 1.74);
  const fridgeHeader = new THREE.Mesh(getCachedBox(ctx, 1.06, 0.22, 0.08), tubeGlowMat);
  fridgeHeader.position.set(w / 2 - 0.95, 2.15, -d / 2 + 1.72);
  g.add(fridgeCabinet, fridgeDoor, fridgeHeader);
  const drinkColors = [0xef4444, 0x22c55e, 0x38bdf8];
  const bottleGeo = getCachedCyl(ctx, 0.05, 0.06, 0.24, 8);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const bHex = drinkColors[(row + col) % 3];
      const bMat = getCachedMat(
        ctx,
        `bottle_${bHex}`,
        () => new THREE.MeshPhysicalMaterial({ color: bHex, roughness: 0.2, clearcoat: 0.8 }),
      );
      const bottle = new THREE.Mesh(bottleGeo, bMat);
      bottle.position.set(w / 2 - 1.18 + col * 0.22, 0.65 + row * 0.48, -d / 2 + 1.52);
      g.add(bottle);
    }
  }

  if (kind === 'restaurant' || kind === 'bakery') {
    const tblTopGeo = getCachedBox(ctx, 1.32, 0.06, 0.92);
    const tblLegGeo = getCachedCyl(ctx, 0.08, 0.1, 0.72, 8);
    const plateGeo = getCachedCyl(ctx, 0.14, 0.1, 0.03, 10);
    const chairSeatGeo = getCachedBox(ctx, 0.42, 0.06, 0.42);
    const chairLegGeo = getCachedBox(ctx, 0.36, 0.44, 0.36);
    for (const tx of [-2.1, 2.1]) {
      const tblTop = new THREE.Mesh(tblTopGeo, counterTopMat);
      tblTop.position.set(tx, 0.82, 1.65);
      const tblLeg = new THREE.Mesh(tblLegGeo, ctx.mats.ironMetal);
      tblLeg.position.set(tx, 0.44, 1.65);
      const plate = new THREE.Mesh(plateGeo, counterTopMat);
      plate.position.set(tx - 0.28, 0.87, 1.65);
      g.add(tblTop, tblLeg, plate);
      for (const czOff of [-0.62, 0.62]) {
        const chairSeat = new THREE.Mesh(chairSeatGeo, prodMats[0]);
        chairSeat.position.set(tx, 0.48, 1.65 + czOff);
        const chairLeg = new THREE.Mesh(chairLegGeo, ctx.mats.ironMetal);
        chairLeg.position.set(tx, 0.26, 1.65 + czOff);
        g.add(chairSeat, chairLeg);
      }
    }
  } else if (kind === 'barber') {
    const mirrorGlass = getCachedMat(
      ctx,
      'barber_mirror',
      () => new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, metalness: 0.88, roughness: 0.08, clearcoat: 1.0 }),
    );
    const mirror = new THREE.Mesh(getCachedBox(ctx, 0.05, 1.35, 3.6), mirrorGlass);
    mirror.position.set(-w / 2 + 0.32, 1.75, 0.6);
    const mirrorFrame = new THREE.Mesh(getCachedBox(ctx, 0.03, 1.44, 3.7), ctx.mats.chromeMetal);
    mirrorFrame.position.set(-w / 2 + 0.3, 1.75, 0.6);
    g.add(mirror, mirrorFrame);
    const pedGeo = getCachedCyl(ctx, 0.24, 0.3, 0.42, 12);
    const seatGeo = getCachedBox(ctx, 0.62, 0.14, 0.58);
    const backRestGeo = getCachedBox(ctx, 0.14, 0.68, 0.58);
    for (const bz of [-0.35, 1.45]) {
      const ped = new THREE.Mesh(pedGeo, ctx.mats.chromeMetal);
      ped.position.set(-w / 2 + 1.45, 0.35, bz);
      const seat = new THREE.Mesh(seatGeo, counterMat);
      seat.position.set(-w / 2 + 1.45, 0.62, bz);
      const backRest = new THREE.Mesh(backRestGeo, counterMat);
      backRest.position.set(-w / 2 + 1.7, 0.96, bz);
      g.add(ped, seat, backRest);
    }
  }

  const bulb = new THREE.Mesh(trackGeo(ctx, new THREE.SphereGeometry(0.11, 8, 8)), ctx.mats.warmBulb);
  bulb.position.set(0, 3.38, 2.25);
  g.add(bulb);

  const sign = ctx.makeSign(bannerBg, '#fde047', '#ffffff', titleBn, titleEn, 7.2, 1.28);
  sign.position.set(0, 3.95, d / 2 + 0.16);
  g.add(sign);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  // World-space wall colliders (back, left, right, counter)
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const addLocalCol = (lx: number, lz: number, cw: number, cd: number) => {
    const wx = cx + lx * cos + lz * sin;
    const wz = cz - lx * sin + lz * cos;
    ctx.regCollider(wx, wz, Math.abs(cw * cos) + Math.abs(cd * sin), Math.abs(cw * sin) + Math.abs(cd * cos), 3.7);
  };
  addLocalCol(0, -d / 2 + 0.14, w, 0.4);
  addLocalCol(-w / 2 + 0.14, 0, 0.4, d);
  addLocalCol(w / 2 - 0.14, 0, 0.4, d);
  addLocalCol(0, -0.4, 4.4, 0.85);

  const ix = cx + 1.5 * sin;
  const iz = cz + 1.5 * cos;
  ctx.interactables.push({
    id: `shop_${id}`,
    type: 'shop',
    labelBn: titleBn,
    labelEn: titleEn,
    promptText: `Enter ${titleEn}`,
    position: new THREE.Vector3(ix, 0, iz),
    radius: 3.8,
    shopItems: SPECIALTY_SHOP_ITEMS[kind],
    shopTitleBn: titleBn,
    shopTitleEn: titleEn,
    landmarkId: id,
  });
}

/**
 * Adds a Bangladeshi Petrol & CNG Filling Station with overhead canopy, fuel pumps, and signage.
 */
export function addPetrolPumpStation(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
  rotY = 0,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const apron = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(20.6, 0.14, 15.6)), ctx.mats.concreteDrain);
  apron.position.y = 0.07;
  apron.receiveShadow = true;
  const curbBorder = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(20.9, 0.18, 0.32)), ctx.mats.concreteWall);
  curbBorder.position.set(0, 0.09, -7.75);
  g.add(apron, curbBorder);

  const canopyGreen = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.42, metalness: 0.25 }));
  const canopyWhite = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.38 }));
  const canopyDark = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 }));
  const pumpOrange = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.28 }));
  const lcdMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x052e16, emissive: 0x22c55e, emissiveIntensity: 0.45, roughness: 0.25 }));
  const yellowBollard = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4, metalness: 0.15 }));

  // Multi-tier illuminated canopy fascia & recessed under-ceiling LED panels
  const canopyTop = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(16.4, 0.52, 9.8)), canopyGreen);
  canopyTop.position.set(0, 4.92, 0);
  canopyTop.castShadow = true;
  const canopyBand = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(16.65, 0.18, 10.05)), pumpOrange);
  canopyBand.position.set(0, 4.62, 0);
  const canopyCeiling = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(15.8, 0.14, 9.2)), canopyWhite);
  canopyCeiling.position.set(0, 4.46, 0);
  g.add(canopyTop, canopyBand, canopyCeiling);

  for (const lx of [-5.2, 0, 5.2]) {
    for (const lz of [-2.2, 2.2]) {
      const led = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(1.1, 0.04, 0.7)), ctx.mats.warmBulb);
      led.position.set(lx, 4.38, lz);
      g.add(led);
    }
  }

  for (const px of [-5.2, 0, 5.2]) {
    // Structural steel column + concrete base bumper collar
    const colBase = new THREE.Mesh(getCachedBox(ctx, 0.74, 0.55, 0.74), yellowBollard);
    colBase.position.set(px, 0.34, 0);
    const col = new THREE.Mesh(getCachedBox(ctx, 0.48, 4.45, 0.48), canopyWhite);
    col.position.set(px, 2.25, 0);
    g.add(colBase, col);

    // Raised concrete dispenser island with yellow crash bollards
    const island = new THREE.Mesh(getCachedBox(ctx, 2.1, 0.24, 1.45), ctx.mats.concreteWall);
    island.position.set(px, 0.18, 0);
    island.receiveShadow = true;
    g.add(island);

    for (const bx of [-0.9, 0.9]) {
      for (const bz of [-0.55, 0.55]) {
        const bollard = new THREE.Mesh(getCachedCyl(ctx, 0.065, 0.065, 0.85, 8), yellowBollard);
        bollard.position.set(px + bx, 0.55, bz);
        const cap = new THREE.Mesh(getCachedCyl(ctx, 0.068, 0.068, 0.14, 8), canopyDark);
        cap.position.set(px + bx, 0.92, bz);
        g.add(bollard, cap);
      }
    }

    // Twin-hose digital fuel dispenser pump
    const pumpX = px + 0.58;
    const pumpLower = new THREE.Mesh(getCachedBox(ctx, 0.74, 1.05, 0.52), canopyDark);
    pumpLower.position.set(pumpX, 0.8, 0);
    const pumpUpper = new THREE.Mesh(getCachedBox(ctx, 0.7, 0.62, 0.48), pumpOrange);
    pumpUpper.position.set(pumpX, 1.56, 0);
    const pumpHood = new THREE.Mesh(getCachedBox(ctx, 0.84, 0.12, 0.58), canopyGreen);
    pumpHood.position.set(pumpX, 1.92, 0);
    g.add(pumpLower, pumpUpper, pumpHood);

    // Dual LCD displays + nozzle holsters + rubber hose loops
    for (const side of [-1, 1]) {
      const screen = new THREE.Mesh(getCachedBox(ctx, 0.42, 0.24, 0.04), lcdMat);
      screen.position.set(pumpX, 1.56, side * 0.25);
      const nozzleBoot = new THREE.Mesh(getCachedBox(ctx, 0.1, 0.28, 0.08), ctx.mats.ironMetal);
      nozzleBoot.position.set(pumpX + side * 0.39, 1.12, 0);
      const hoseCurve = new THREE.Mesh(trackGeo(ctx, new THREE.TorusGeometry(0.24, 0.025, 6, 12, Math.PI * 1.15)), ctx.mats.rubberTire);
      hoseCurve.rotation.z = Math.PI;
      hoseCurve.position.set(pumpX + side * 0.42, 0.95, 0);
      g.add(screen, nozzleBoot, hoseCurve);
    }
  }

  // Pump Mart & Office behind pumps with glazed storefront, mullions, shelves inside, and rooftop AC
  const office = new THREE.Mesh(getCachedBox(ctx, 9.0, 3.4, 4.4), ctx.mats.facades[2]);
  office.position.set(0, 1.78, -5.2);
  office.castShadow = true;
  office.receiveShadow = true;
  const officePlinth = new THREE.Mesh(getCachedBox(ctx, 9.2, 0.35, 4.6), ctx.mats.concreteDrain);
  officePlinth.position.set(0, 0.18, -5.2);
  const officeCornice = new THREE.Mesh(getCachedBox(ctx, 9.35, 0.24, 4.75), canopyGreen);
  officeCornice.position.set(0, 3.55, -5.2);
  g.add(office, officePlinth, officeCornice);

  // Storefront glazed bay + aluminum mullions + double glass door
  const glassFront = new THREE.Mesh(getCachedBox(ctx, 5.6, 2.35, 0.12), ctx.mats.glassTinted);
  glassFront.position.set(-0.6, 1.45, -2.98);
  g.add(glassFront);
  const mullionGeo = getCachedBox(ctx, 0.08, 2.42, 0.18);
  for (const mx of [-3.4, -2.0, -0.6, 0.8, 2.2]) {
    const mullion = new THREE.Mesh(mullionGeo, ctx.mats.chromeMetal);
    mullion.position.set(mx, 1.45, -2.96);
    g.add(mullion);
  }
  addArchitecturalWindow(ctx, g, 3.3, 1.85, -2.98, 0, { w: 1.35, h: 1.2, hasGrill: false, litInterior: true });
  addDetailedAcUnit(ctx, g, 4.58, 2.3, -5.2, Math.PI / 2);
  addRooftopEquipment(ctx, g, 8.6, 4.0, 3.68, ctx.mats.concreteWall, false);

  const pSign = ctx.makeSign('#065f46', '#facc15', '#ffffff', 'পদ্মা পেট্রোল ও সিএনজি পাম্প', 'HIGHWAY PETROL & CNG STATION', 9.8, 1.18);
  pSign.position.set(0, 4.95, 5.05);
  g.add(pSign);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  for (const px of [-5.2, 0, 5.2]) {
    ctx.regCollider(cx + px * cos, cz - px * sin, 2.0, 1.5, 4.4);
  }
  ctx.regCollider(cx - 5.2 * sin, cz - 5.2 * cos, Math.abs(9.0 * cos) + Math.abs(4.4 * sin), Math.abs(9.0 * sin) + Math.abs(4.4 * cos), 3.6);

  ctx.interactables.push(
    {
      id: 'shop_petrol_station',
      type: 'shop',
      labelBn: 'পেট্রোল ও সিএনজি পাম্প',
      labelEn: 'Highway Petrol & CNG Pump',
      promptText: 'Visit Filling Station Mart',
      position: new THREE.Vector3(cx + 3.2 * sin, 0, cz + 3.2 * cos),
      radius: 4.5,
      shopItems: SPECIALTY_SHOP_ITEMS.workshop,
      shopTitleBn: 'পাম্প মার্ট ও চা কর্নার',
      shopTitleEn: 'Filling Station Mart',
      landmarkId: 'petrol_pump',
    },
    {
      id: 'service_petrol_refuel',
      type: 'service',
      serviceKind: 'refuel',
      labelBn: 'ফুয়েল রিফিল (৳৮০)',
      labelEn: 'Refuel Vehicle (৳80)',
      promptText: 'Refuel Tank (100%)',
      position: new THREE.Vector3(cx - 2.5 * sin, 0, cz - 2.5 * cos),
      radius: 7.5,
      landmarkId: 'petrol_pump',
    },
  );
}

/**
 * Adds an Automobile Showroom & Garage Workshop (with mullioned curtain-wall facade,
 * display podium inside, steel truss bay, twin-post lift, and spare tires).
 */
export function addAutoShowroomWorkshop(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
  rotY = 0,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const floor = new THREE.Mesh(getCachedBox(ctx, 22.4, 0.16, 15.6), ctx.mats.concreteDrain);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  g.add(floor);

  const claddingMat = getCachedMat(ctx, 'showroom_cladding', () => new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.45 }));
  const accentBlue = getCachedMat(ctx, 'showroom_accent_blue', () => new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.3 }));
  const podiumTileMat = getCachedMat(ctx, 'showroom_podium_tile', () => new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.2, clearcoat: 0.7 }));

  // Showroom building shell on left with recessed interior bay
  const showBackWall = new THREE.Mesh(getCachedBox(ctx, 11.6, 4.5, 0.35), ctx.mats.facades[3]);
  showBackWall.position.set(-4.2, 2.25, -6.1);
  showBackWall.castShadow = true;
  showBackWall.receiveShadow = true;
  const showSideWallGeo = getCachedBox(ctx, 0.35, 4.5, 9.6);
  const showLeftWall = new THREE.Mesh(showSideWallGeo, ctx.mats.facades[3]);
  showLeftWall.position.set(-9.85, 2.25, -1.4);
  const showRightWall = new THREE.Mesh(showSideWallGeo, ctx.mats.facades[3]);
  showRightWall.position.set(1.45, 2.25, -1.4);
  const showRoof = new THREE.Mesh(getCachedBox(ctx, 12.2, 0.38, 10.2), claddingMat);
  showRoof.position.set(-4.2, 4.68, -1.4);
  showRoof.castShadow = true;
  const fasciaTrim = new THREE.Mesh(getCachedBox(ctx, 12.3, 0.26, 0.25), accentBlue);
  fasciaTrim.position.set(-4.2, 4.5, 3.68);
  g.add(showBackWall, showLeftWall, showRightWall, showRoof, fasciaTrim);

  // Polished showroom interior floor + raised circular display turntable
  const showFloor = new THREE.Mesh(getCachedBox(ctx, 11.0, 0.08, 9.2), podiumTileMat);
  showFloor.position.set(-4.2, 0.18, -1.4);
  const turntable = new THREE.Mesh(getCachedCyl(ctx, 2.2, 2.3, 0.14, 24), podiumTileMat);
  turntable.position.set(-4.2, 0.27, -0.5);
  const receptionDesk = new THREE.Mesh(getCachedBox(ctx, 2.6, 1.05, 0.8), claddingMat);
  receptionDesk.position.set(-7.6, 0.72, -3.5);
  g.add(showFloor, turntable, receptionDesk);

  // Structural aluminum curtain-wall glass facade with vertical mullions + sliding glass doors
  const showGlass = new THREE.Mesh(getCachedBox(ctx, 10.9, 3.85, 0.1), ctx.mats.glassTinted);
  showGlass.position.set(-4.2, 2.15, 3.25);
  g.add(showGlass);
  const showMullionGeo = getCachedBox(ctx, 0.11, 3.95, 0.2);
  for (let mx = -9.6; mx <= 1.25; mx += 1.8) {
    const mullion = new THREE.Mesh(showMullionGeo, ctx.mats.chromeMetal);
    mullion.position.set(mx, 2.15, 3.28);
    g.add(mullion);
  }
  const transom = new THREE.Mesh(getCachedBox(ctx, 11.1, 0.1, 0.18), ctx.mats.chromeMetal);
  transom.position.set(-4.2, 2.75, 3.28);
  const canopyOverhang = new THREE.Mesh(getCachedBox(ctx, 4.4, 0.12, 1.45), claddingMat);
  canopyOverhang.position.set(-4.2, 2.86, 3.95);
  g.add(transom, canopyOverhang);

  addDetailedAcUnit(ctx, g, -9.95, 3.2, -1.2, -Math.PI / 2);
  addDetailedAcUnit(ctx, g, -9.95, 3.2, -3.4, -Math.PI / 2);

  // Steel-truss service workshop bay on right with hydraulic lift & stacked tires
  const bayBack = new THREE.Mesh(getCachedBox(ctx, 8.8, 4.1, 0.32), ctx.mats.concreteWall);
  bayBack.position.set(6.2, 2.05, -5.8);
  const bayRoof = new THREE.Mesh(getCachedBox(ctx, 9.4, 0.16, 9.4), ctx.mats.tinRoofBlue);
  bayRoof.position.set(6.2, 4.35, -1.4);
  bayRoof.rotation.x = 0.04;
  bayRoof.castShadow = true;
  g.add(bayBack, bayRoof);

  const bayColGeo = getCachedBox(ctx, 0.24, 4.2, 0.24);
  const trussBeamGeo = getCachedBox(ctx, 0.16, 0.28, 8.4);
  for (const bx of [2.1, 6.2, 10.3]) {
    for (const bz of [-5.5, 2.6]) {
      const col = new THREE.Mesh(bayColGeo, ctx.mats.ironMetal);
      col.position.set(bx, 2.1, bz);
      g.add(col);
    }
    const trussBeam = new THREE.Mesh(trussBeamGeo, ctx.mats.ironMetal);
    trussBeam.position.set(bx, 4.05, -1.4);
    g.add(trussBeam);
  }

  // Twin-post hydraulic car lift inside service bay
  const liftPostGeo = getCachedBox(ctx, 0.26, 2.9, 0.34);
  const liftArmGeo = getCachedBox(ctx, 0.85, 0.1, 0.14);
  for (const lx of [4.8, 7.6]) {
    const post = new THREE.Mesh(liftPostGeo, accentBlue);
    post.position.set(lx, 1.45, -1.2);
    const arm = new THREE.Mesh(liftArmGeo, ctx.mats.ironMetal);
    arm.position.set(lx + (lx < 6 ? 0.45 : -0.45), 0.72, -1.2);
    g.add(post, arm);
  }
  // Stacked spare tires + steel workbench + oil drums
  const spareTireGeo = getCachedTorus(ctx, 0.32, 0.12, 8, 16);
  for (let t = 0; t < 3; t++) {
    const tire = new THREE.Mesh(spareTireGeo, ctx.mats.rubberTire);
    tire.rotation.x = Math.PI / 2;
    tire.position.set(9.4, 0.24 + t * 0.24, -4.6);
    g.add(tire);
  }
  const workbench = new THREE.Mesh(getCachedBox(ctx, 2.8, 0.9, 0.85), claddingMat);
  workbench.position.set(6.2, 0.45, -5.1);
  g.add(workbench);

  const sSign = ctx.makeSign('#0f172a', '#38bdf8', '#ffffff', 'রয়্যাল অটো শোরুম ও ওয়ার্কশপ', 'ROYAL AUTO SHOWROOM & WORKSHOP', 10.6, 1.35);
  sSign.position.set(0.5, 5.2, 3.6);
  g.add(sSign);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  ctx.regCollider(cx - 4.2 * cos - 1.5 * sin, cz + 4.2 * sin - 1.5 * cos, 11.8, 9.6, 4.6);
  ctx.regCollider(cx + 6.2 * cos - 5.8 * sin, cz - 6.2 * sin - 5.8 * cos, 8.8, 0.6, 4.2);

  ctx.interactables.push(
    {
      id: 'shop_auto_workshop',
      type: 'shop',
      labelBn: 'অটো শোরুম ও গ্যারেজ',
      labelEn: 'Auto Showroom & Workshop',
      promptText: 'Visit Auto Workshop',
      position: new THREE.Vector3(cx + 5.8 * cos + 3.2 * sin, 0, cz - 5.8 * sin + 3.2 * cos),
      radius: 4.5,
      shopItems: SPECIALTY_SHOP_ITEMS.workshop,
      shopTitleBn: 'অটো ওয়ার্কশপ কর্নার',
      shopTitleEn: 'Royal Auto Workshop',
      landmarkId: 'auto_showroom',
    },
    {
      id: 'service_auto_repair',
      type: 'service',
      serviceKind: 'repair',
      labelBn: 'গাড়ি সার্ভিসিং ও মেরামত (৳১০০)',
      labelEn: 'Repair & Service Vehicle (৳100)',
      promptText: 'Full Body & Engine Repair',
      position: new THREE.Vector3(cx - 8.5 * sin, 0, cz - 8.5 * cos),
      radius: 8.5,
      landmarkId: 'auto_showroom',
    },
  );
}

/**
 * Adds a City General Hospital complex with granite base, individual mullioned window bays,
 * ambulance portico with sliding glass doors & reception counter, 3D illuminated cross, and HVAC units.
 */
export function addHospitalComplex(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
  rotY = 0,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const whiteMat = getCachedMat(ctx, 'hosp_white', () => new THREE.MeshStandardMaterial({ map: ctx.mats.concreteWall.map, color: 0xf8fafc, roughness: 0.62 }));
  const graniteMat = getCachedMat(ctx, 'hosp_granite', () => new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.15 }));
  const tealAccent = getCachedMat(ctx, 'hosp_teal', () => new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48 }));
  const redMat = getCachedMat(ctx, 'hosp_red_cross', () => new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.35, roughness: 0.35 }));

  const main = new THREE.Mesh(getCachedBox(ctx, 20, 12.6, 11), whiteMat);
  main.position.set(0, 6.3, -1.5);
  main.castShadow = true;
  main.receiveShadow = true;
  const plinth = new THREE.Mesh(getCachedBox(ctx, 20.4, 0.9, 11.4), graniteMat);
  plinth.position.set(0, 0.45, -1.5);
  plinth.receiveShadow = true;
  g.add(main, plinth);

  // Floor cornice bands & parapet wall
  const slabGeo = getCachedBox(ctx, 20.45, 0.24, 11.45);
  for (const fy of [3.5, 6.9, 10.3, 12.6]) {
    const slab = new THREE.Mesh(slabGeo, graniteMat);
    slab.position.set(0, fy, -1.5);
    g.add(slab);
  }
  const parapet = new THREE.Mesh(getCachedBox(ctx, 20.45, 0.72, 11.45), whiteMat);
  parapet.position.set(0, 13.0, -1.5);
  g.add(parapet);

  // Vertical corner pilasters & central entrance tower reveal
  const pilasterGeo = getCachedBox(ctx, 0.65, 12.6, 0.28);
  for (const px of [-9.7, -4.4, 4.4, 9.7]) {
    const pilaster = new THREE.Mesh(pilasterGeo, tealAccent);
    pilaster.position.set(px, 6.3, 4.08);
    g.add(pilaster);
  }

  // Grand multi-tier ambulance entrance portico + automatic glass sliding doors + wheel ramp rails
  const portico = new THREE.Mesh(getCachedBox(ctx, 9.2, 0.52, 4.8), whiteMat);
  portico.position.set(0, 3.65, 6.1);
  portico.castShadow = true;
  const porticoFascia = new THREE.Mesh(getCachedBox(ctx, 9.35, 0.22, 4.95), tealAccent);
  porticoFascia.position.set(0, 3.88, 6.1);
  const porticoRoofLight = new THREE.Mesh(getCachedBox(ctx, 3.2, 0.05, 1.8), ctx.mats.warmBulb);
  porticoRoofLight.position.set(0, 3.38, 6.1);
  g.add(portico, porticoFascia, porticoRoofLight);

  const colBaseGeo = getCachedBox(ctx, 0.75, 0.65, 0.75);
  const portColGeo = getCachedBox(ctx, 0.5, 3.55, 0.5);
  for (const px of [-3.9, 3.9]) {
    const colBase = new THREE.Mesh(colBaseGeo, graniteMat);
    colBase.position.set(px, 0.32, 7.9);
    const col = new THREE.Mesh(portColGeo, whiteMat);
    col.position.set(px, 1.85, 7.9);
    g.add(colBase, col);
  }

  // Automatic glass doors + wheelchair ramp + stainless rails
  const lobbyDoorGlass = new THREE.Mesh(getCachedBox(ctx, 3.4, 2.65, 0.14), ctx.mats.glassTinted);
  lobbyDoorGlass.position.set(0, 1.48, 4.02);
  g.add(lobbyDoorGlass);
  const doorFrameGeo = getCachedBox(ctx, 0.1, 2.7, 0.2);
  for (const dx of [-1.72, -0.02, 1.72]) {
    const doorFrame = new THREE.Mesh(doorFrameGeo, ctx.mats.chromeMetal);
    doorFrame.position.set(dx, 1.48, 4.04);
    g.add(doorFrame);
  }
  const ramp = new THREE.Mesh(getCachedBox(ctx, 4.2, 0.2, 3.2), ctx.mats.concreteDrain);
  ramp.position.set(0, 0.1, 5.5);
  ramp.receiveShadow = true;
  g.add(ramp);

  // Sculpted 3D glowing Red Cross inside dark housing medallion
  const crossBack = new THREE.Mesh(getCachedBox(ctx, 3.0, 3.0, 0.22), whiteMat);
  crossBack.position.set(0, 8.85, 4.06);
  const crossV = new THREE.Mesh(getCachedBox(ctx, 0.68, 2.35, 0.22), redMat);
  crossV.position.set(0, 8.85, 4.18);
  const crossH = new THREE.Mesh(getCachedBox(ctx, 2.35, 0.68, 0.22), redMat);
  crossH.position.set(0, 8.85, 4.18);
  g.add(crossBack, crossV, crossH);

  // Individual framed grilled/mullioned hospital window bays across floors 1..3 and sides
  for (let f = 0; f < 3; f++) {
    const wy = 2.15 + f * 3.4;
    for (const wx of [-7.6, -5.8, -2.6, 2.6, 5.8, 7.6]) {
      if (f === 0 && Math.abs(wx) < 3.0) continue; // skip portico door center
      addArchitecturalWindow(ctx, g, wx, wy, 4.02, 0, {
        w: 1.45,
        h: 1.5,
        frameMat: graniteMat,
        hasGrill: false,
        hasChajja: true,
        litInterior: f < 2,
      });
    }
    for (const wz of [-4.6, -1.5, 1.6]) {
      addArchitecturalWindow(ctx, g, -10.02, wy, wz, -Math.PI / 2, { w: 1.7, h: 1.4, frameMat: graniteMat, hasGrill: false });
      addArchitecturalWindow(ctx, g, 10.02, wy, wz, Math.PI / 2, { w: 1.7, h: 1.4, frameMat: graniteMat, hasGrill: false });
    }
  }

  // Rooftop HVAC chiller array + penthouse + stairhead + tank
  addRooftopEquipment(ctx, g, 19.0, 10.2, 12.75, whiteMat, false);
  const hvacGeo = getCachedBox(ctx, 2.1, 1.2, 1.6);
  const fanRingGeo = getCachedCyl(ctx, 0.55, 0.55, 0.14, 14);
  for (const hx of [2.5, 5.4]) {
    const hvac = new THREE.Mesh(hvacGeo, graniteMat);
    hvac.position.set(hx, 13.35, -2.5);
    const fanRing = new THREE.Mesh(fanRingGeo, ctx.mats.ironMetal);
    fanRing.position.set(hx, 14.0, -2.5);
    g.add(hvac, fanRing);
  }
  addDownpipeAndMeter(ctx, g, 9.75, 3.85, 12.6, 8.95, 3.85);
  addDownpipeAndMeter(ctx, g, -9.75, 3.85, 12.6, -8.95, 3.85);

  const hSign = ctx.makeSign('#991b1b', '#ffffff', '#ffffff', 'সিটি জেনারেল হাসপাতাল · ২৪ ঘণ্টা জরুরি', 'CITY GENERAL HOSPITAL · 24H EMERGENCY', 9.8, 1.38);
  hSign.position.set(0, 4.42, 8.42);
  g.add(hSign);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  ctx.regCollider(cx - 1.5 * sin, cz - 1.5 * cos, Math.abs(20 * cos) + Math.abs(11 * sin), Math.abs(20 * sin) + Math.abs(11 * cos), 12.6);

  ctx.interactables.push({
    id: 'shop_hospital_pharmacy',
    type: 'shop',
    labelBn: 'হাসপাতাল ফার্মেসি ও জরুরি সেবা',
    labelEn: 'Hospital Pharmacy & Aid',
    promptText: 'Use Hospital Pharmacy',
    position: new THREE.Vector3(cx + 6.5 * sin, 0, cz + 6.5 * cos),
    radius: 4.5,
    shopItems: SPECIALTY_SHOP_ITEMS.pharmacy,
    shopTitleBn: 'হাসপাতাল ফার্মেসি',
    shopTitleEn: 'Hospital Pharmacy',
    landmarkId: 'city_hospital',
  });
}

/**
 * Adds a Bangladeshi Football & Cricket Playground with turf, goalposts, and boundary trees/fencing.
 */
export function addPlayground(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  parent.add(g);

  const fieldMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x3b7a35, roughness: 0.92 }));
  const lineMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 }));

  const turf = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(36, 0.08, 24)), fieldMat);
  turf.position.y = 0.04;
  turf.receiveShadow = true;
  g.add(turf);

  // White pitch markings + perimeter touchlines + goalposts with nets + corner flags + floodlight towers
  const centerLine = new THREE.Mesh(trackGeo(ctx, new THREE.PlaneGeometry(0.25, 22)), lineMat);
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.y = 0.095;
  const centerCircle = new THREE.Mesh(trackGeo(ctx, new THREE.RingGeometry(2.8, 3.05, 24)), lineMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.095;
  const topLine = new THREE.Mesh(trackGeo(ctx, new THREE.PlaneGeometry(32.5, 0.22)), lineMat);
  topLine.rotation.x = -Math.PI / 2;
  topLine.position.set(0, 0.095, -11);
  const botLine = new THREE.Mesh(trackGeo(ctx, new THREE.PlaneGeometry(32.5, 0.22)), lineMat);
  botLine.rotation.x = -Math.PI / 2;
  botLine.position.set(0, 0.095, 11);
  g.add(centerLine, centerCircle, topLine, botLine);

  const netMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, wireframe: true, transparent: true, opacity: 0.72 }));
  const flagMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xef4444, side: THREE.DoubleSide, roughness: 0.7 }));

  // Two football goalposts with depth nets
  for (const gx of [-15.8, 15.8]) {
    const dir = gx < 0 ? -1 : 1;
    const p1 = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8)), lineMat);
    p1.position.set(gx, 1.2, -2.5);
    const p2 = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8)), lineMat);
    p2.position.set(gx, 1.2, 2.5);
    const cross = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.07, 0.07, 5.1, 8)), lineMat);
    cross.rotation.x = Math.PI / 2;
    cross.position.set(gx, 2.4, 0);
    const netBox = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(1.4, 2.35, 5.0, 4, 4, 6)), netMat);
    netBox.position.set(gx + dir * 0.72, 1.18, 0);
    g.add(p1, p2, cross, netBox);
  }

  // Four corner flags + 4 stadium floodlight poles
  for (const fx of [-16.1, 16.1]) {
    for (const fz of [-11.0, 11.0]) {
      const fPole = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6)), lineMat);
      fPole.position.set(fx, 0.6, fz);
      const pennant = new THREE.Mesh(trackGeo(ctx, new THREE.PlaneGeometry(0.32, 0.22)), flagMat);
      pennant.position.set(fx + 0.16, 1.08, fz);
      g.add(fPole, pennant);
    }
  }
  for (const [lx, lz] of [[-17.2, -11.8], [17.2, -11.8], [-17.2, 11.8], [17.2, 11.8]]) {
    const mast = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.11, 0.16, 8.2, 8)), ctx.mats.ironMetal);
    mast.position.set(lx, 4.1, lz);
    const lampBank = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(1.1, 0.45, 0.28)), ctx.mats.warmBulb);
    lampBank.position.set(lx, 8.2, lz);
    lampBank.lookAt(0, 0, 0);
    g.add(mast, lampBank);
  }

  const pSign = ctx.makeSign('#14532d', '#fde047', '#ffffff', 'সবুজ মাঠ · খেলার মাঠ', 'EAST RESIDENTIAL PLAYGROUND', 5.8, 1.05);
  pSign.position.set(0, 2.4, 12.6);
  g.add(pSign);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });
}

/**
 * Adds a Bangladeshi Intercity Locomotive + Passenger Coaches beside the railway station.
 */
export function addRailwayTrainSet(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
) {
  buildRealisticBangladeshRailway(ctx, parent, cx, cz);
}

/**
 * Adds an interactive Cumilla Action Gear & Tactical Armory Shop with glass display,
 * neon canopy, rolled metal shutter, and walk-in counter.
 */
export function addWeaponGearShop(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
  rotY: number,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const wallMat = getCachedMat(ctx, 'wshop_wall', () =>
    new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.52, metalness: 0.25 }),
  );
  const trimMat = getCachedMat(ctx, 'wshop_trim', () =>
    new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.72 }),
  );
  const floorMat = getCachedMat(ctx, 'wshop_floor', () =>
    new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.28, metalness: 0.22 }),
  );
  const tubeMat = getCachedMat(ctx, 'wshop_tube', () =>
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf5d07a, emissiveIntensity: 1.15 }),
  );
  const glassFrontMat = getCachedMat(ctx, 'wshop_glass', () =>
    new THREE.MeshStandardMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      metalness: 0.2,
      depthWrite: false,
    }),
  );
  const slatMat = getCachedMat(ctx, 'wshop_slat', () =>
    new THREE.MeshStandardMaterial({ color: 0x4f3422, roughness: 0.62, metalness: 0.06 }),
  );

  const floor = new THREE.Mesh(getCachedBox(ctx, 8.2, 0.18, 7.2), floorMat);
  floor.position.y = 0.09;
  floor.receiveShadow = true;
  g.add(floor);

  const back = new THREE.Mesh(getCachedBox(ctx, 8.2, 3.6, 0.32), wallMat);
  back.position.set(0, 1.8, -3.45);
  const backPanel = new THREE.Mesh(getCachedBox(ctx, 7.6, 2.7, 0.08), slatMat);
  backPanel.position.set(0, 1.65, -3.26);
  const left = new THREE.Mesh(getCachedBox(ctx, 0.32, 3.6, 7.2), wallMat);
  left.position.set(-3.95, 1.8, 0);
  const right = new THREE.Mesh(getCachedBox(ctx, 0.32, 3.6, 7.2), wallMat);
  right.position.set(3.95, 1.8, 0);
  const roof = new THREE.Mesh(getCachedBox(ctx, 8.7, 0.36, 7.8), wallMat);
  roof.position.set(0, 3.72, 0);
  const accentBand = new THREE.Mesh(getCachedBox(ctx, 8.86, 0.14, 7.96), trimMat);
  accentBand.position.set(0, 3.94, 0);
  g.add(back, backPanel, left, right, roof, accentBand);

  const awning = new THREE.Mesh(getCachedBox(ctx, 8.4, 0.12, 1.85), wallMat);
  awning.position.set(0, 2.92, 4.35);
  const awningTrim = new THREE.Mesh(getCachedBox(ctx, 8.46, 0.06, 0.08), trimMat);
  awningTrim.position.set(0, 2.92, 5.26);
  const lightStrip = new THREE.Mesh(getCachedBox(ctx, 6.8, 0.07, 0.1), tubeMat);
  lightStrip.position.set(0, 2.78, 3.55);
  g.add(awning, awningTrim, lightStrip);

  for (const px of [-3.65, 3.65]) {
    const col = new THREE.Mesh(getCachedBox(ctx, 0.16, 2.86, 0.16), wallMat);
    col.position.set(px, 1.43, 4.85);
    const colTrim = new THREE.Mesh(getCachedBox(ctx, 0.19, 0.08, 0.19), trimMat);
    colTrim.position.set(px, 0.18, 4.85);
    g.add(col, colTrim);
  }

  // Modern transparent storefront side glass windows
  for (const gx of [-2.45, 2.45]) {
    const winGlass = new THREE.Mesh(getCachedBox(ctx, 2.4, 2.4, 0.06), glassFrontMat);
    winGlass.position.set(gx, 1.4, 3.4);
    g.add(winGlass);
  }

  // Interior glass display counter & illuminated back shelves
  const counter = new THREE.Mesh(getCachedBox(ctx, 4.4, 0.96, 0.88), wallMat);
  counter.position.set(0, 0.54, -0.45);
  const counterTrim = new THREE.Mesh(getCachedBox(ctx, 4.46, 0.06, 0.94), trimMat);
  counterTrim.position.set(0, 1.04, -0.45);
  const caseGlass = new THREE.Mesh(getCachedBox(ctx, 4.0, 0.42, 0.72), glassFrontMat);
  caseGlass.position.set(0, 1.26, -0.45);
  const rack = new THREE.Mesh(getCachedBox(ctx, 5.4, 0.08, 0.55), wallMat);
  rack.position.set(0, 1.55, -2.95);
  const rackTop = new THREE.Mesh(getCachedBox(ctx, 5.4, 0.08, 0.55), wallMat);
  rackTop.position.set(0, 2.25, -2.95);
  const shelfLed = new THREE.Mesh(getCachedBox(ctx, 5.2, 0.05, 0.06), tubeMat);
  shelfLed.position.set(0, 2.6, -3.12);
  g.add(counter, counterTrim, caseGlass, rack, rackTop, shelfLed);

  const sign = ctx.makeSign(
    '#0b1018',
    '#d4af37',
    '#f6e4aa',
    'স্ট্রিটভার্স আর্মরি',
    'STREETVERSE ARMORY',
    6.6,
    1.18,
  );
  sign.position.set(0, 3.58, 4.02);
  g.add(sign);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const addLocalCol = (lx: number, lz: number, w: number, d: number) => {
    const wx = cx + lx * cos + lz * sin;
    const wz = cz - lx * sin + lz * cos;
    ctx.regCollider(wx, wz, Math.abs(w * cos) + Math.abs(d * sin), Math.abs(w * sin) + Math.abs(d * cos), 3.8);
  };
  addLocalCol(0, -3.45, 8.2, 0.45);
  addLocalCol(-3.95, 0, 0.45, 7.2);
  addLocalCol(3.95, 0, 0.45, 7.2);
  addLocalCol(0, -0.45, 4.4, 0.9);

  ctx.interactables.push({
    id: 'interact_weapon_shop',
    type: 'weapon_shop',
    labelBn: 'স্ট্রিটভার্স আর্মরি (গান শপ)',
    labelEn: 'STREETVERSE Armory',
    promptText: 'Enter STREETVERSE Armory',
    position: new THREE.Vector3(cx + 2.2 * sin, 0, cz + 2.2 * cos),
    radius: 4.5,
    landmarkId: 'weapon_shop',
  });
}

/**
 * Adds Sadar Police Outpost / Thana (সদর পুলিশ ফাঁড়ি) with blue-white police architectural styling,
 * porch pillars, roof beacon, and colliders.
 */
export function addPoliceOutpost(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
  rotY: number,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  const wallMat = getCachedMat(ctx, 'pol_wall', () =>
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 }),
  );
  const blueMat = getCachedMat(ctx, 'pol_blue', () =>
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5, metalness: 0.15 }),
  );
  const beaconMat = getCachedMat(ctx, 'pol_beacon', () =>
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 1.0 }),
  );

  const plinth = new THREE.Mesh(getCachedBox(ctx, 11.4, 0.28, 8.8), ctx.mats.concreteDrain);
  plinth.position.y = 0.14;
  plinth.receiveShadow = true;
  const body = new THREE.Mesh(getCachedBox(ctx, 10.6, 4.6, 7.8), wallMat);
  body.position.set(0, 2.58, -0.2);
  body.castShadow = true;
  body.receiveShadow = true;
  const stripe = new THREE.Mesh(getCachedBox(ctx, 10.74, 0.45, 7.94), blueMat);
  stripe.position.set(0, 2.5, -0.2);
  const roof = new THREE.Mesh(getCachedBox(ctx, 11.2, 0.34, 8.4), blueMat);
  roof.position.set(0, 5.05, -0.2);
  const canopy = new THREE.Mesh(getCachedBox(ctx, 5.2, 0.24, 2.6), blueMat);
  canopy.position.set(0, 3.15, 4.7);
  g.add(plinth, body, stripe, roof, canopy);

  for (const px of [-2.2, 2.2]) {
    const col = new THREE.Mesh(getCachedCyl(ctx, 0.16, 0.18, 3.0, 10), wallMat);
    col.position.set(px, 1.65, 5.6);
    g.add(col);
  }

  const door = new THREE.Mesh(getCachedBox(ctx, 2.1, 2.45, 0.14), ctx.mats.glassTinted);
  door.position.set(0, 1.5, 3.72);
  const beacon = new THREE.Mesh(getCachedCyl(ctx, 0.22, 0.26, 0.36, 10), beaconMat);
  beacon.position.set(0, 5.42, 3.4);
  g.add(door, beacon);

  for (const wx of [-3.6, 3.6]) {
    addArchitecturalWindow(ctx, g, wx, 2.6, 3.72, 0, {
      w: 1.5,
      h: 1.35,
      frameMat: blueMat,
      litInterior: true,
    });
  }

  const sign = ctx.makeSign(
    '#0f172a',
    '#3b82f6',
    '#f8fafc',
    'কুমিল্লা সদর পুলিশ ফাঁড়ি · থানা',
    'CUMILLA SADAR POLICE STATION · 24H',
    7.6,
    1.28,
  );
  sign.position.set(0, 4.18, 3.84);
  g.add(sign);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  ctx.regCollider(
    cx - 0.2 * sin,
    cz - 0.2 * cos,
    Math.abs(10.8 * cos) + Math.abs(8.0 * sin),
    Math.abs(10.8 * sin) + Math.abs(8.0 * cos),
    5.2,
  );
}
