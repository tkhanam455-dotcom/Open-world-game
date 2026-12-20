import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { createVehicleModel, VehicleModel } from './models';
import { getDefaultCustomization, getVehicleCatalogEntry } from './vehicleCatalog';
import {
  BoxCollider,
  InteractableTarget,
  PersonalGarageBayHud,
  PersonalGarageHudState,
  PersonalGarageSlotVehicle,
  PLAYER_NAME,
  SavedPersonalGarageState,
  VehicleCustomization,
  VehicleVariantName,
} from './types';

export const PERSONAL_GARAGE_STORAGE_KEY = 'streetverse_personal_garage_v1';
export const PERSONAL_GARAGE_BAY_COUNT = 2 as const;

/**
 * Coordinates for KAIRO's residential compound right inside the starting neighborhood
 * (East side of central boulevard x=0, clear of Mama's Tea Stall, Boro Dighi Park & Ma-Babar Doa Store).
 * Both structures face West (-X) directly toward the main road for smooth drive-in access.
 */
export const KAIRO_HOME_BUILDING_POS = { x: 21.8, z: 30.8, rotY: -Math.PI / 2 } as const;
export const KAIRO_HOME_DOOR_POS = { x: 17.1, z: 30.8 } as const;

export const PERSONAL_GARAGE_POS = { x: 22.0, z: 20.8, rotY: -Math.PI / 2 } as const;
/** Local bay offsets inside the two-car garage (local +Z points toward the front rolling door / driveway) */
const BAY_LOCAL_X: readonly [number, number] = [-1.92, 1.92];
const BAY_LOCAL_Z = -0.15;

export interface GarageWorldPlacement {
  x: number;
  z: number;
  yaw: number;
}

function getDefaultStarterBays(): [PersonalGarageSlotVehicle, PersonalGarageSlotVehicle] {
  const civicEntry = getVehicleCatalogEntry('honda_civic');
  const premioEntry = getVehicleCatalogEntry('premio');

  return [
    {
      variantName: 'honda_civic',
      kind: civicEntry.kind,
      custom: {
        ...getDefaultCustomization('honda_civic'),
        paintColor: '#b91c1c',
        wheelStyle: 'sport5',
        headlightStyle: 'hid',
        accessory: 'spoiler',
        interiorColor: 'charcoal',
        plateText: 'KAIRO-01',
      },
      labelBn: civicEntry.nameBn,
      labelEn: civicEntry.nameEn,
      storedAt: Date.now(),
    },
    {
      variantName: 'premio',
      kind: premioEntry.kind,
      custom: {
        ...getDefaultCustomization('premio'),
        paintColor: '#f4f4f1',
        wheelStyle: 'luxury10',
        headlightStyle: 'hid',
        accessory: 'none',
        interiorColor: 'tan',
        plateText: 'KAIRO-02',
      },
      labelBn: premioEntry.nameBn,
      labelEn: premioEntry.nameEn,
      storedAt: Date.now(),
    },
  ];
}

function sanitizeSlotVehicle(raw: unknown): PersonalGarageSlotVehicle | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<PersonalGarageSlotVehicle>;
  if (typeof r.variantName !== 'string') return null;
  const entry = getVehicleCatalogEntry(r.variantName as VehicleVariantName);
  if (!entry) return null;
  const defCustom = getDefaultCustomization(entry.variantName);
  const rawCustom = r.custom && typeof r.custom === 'object' ? (r.custom as Partial<VehicleCustomization>) : {};
  const custom: VehicleCustomization = {
    paintColor: typeof rawCustom.paintColor === 'string' ? rawCustom.paintColor : defCustom.paintColor,
    wheelStyle: rawCustom.wheelStyle ?? defCustom.wheelStyle,
    headlightStyle: rawCustom.headlightStyle ?? defCustom.headlightStyle,
    plateText: typeof rawCustom.plateText === 'string' ? rawCustom.plateText.slice(0, 20) : defCustom.plateText,
    accessory: rawCustom.accessory ?? defCustom.accessory,
    interiorColor: rawCustom.interiorColor ?? defCustom.interiorColor,
  };
  return {
    variantName: entry.variantName,
    kind: entry.kind,
    custom,
    labelBn: typeof r.labelBn === 'string' ? r.labelBn : entry.nameBn,
    labelEn: typeof r.labelEn === 'string' ? r.labelEn : entry.nameEn,
    storedAt: typeof r.storedAt === 'number' ? r.storedAt : Date.now(),
  };
}

/**
 * Manages KAIRO's personal two-car garage:
 * - Strictly 2 storage bays (index 0 and 1).
 * - Persists permanently in localStorage + syncs with save slots.
 * - Prevents duplicate vehicles across bays or simultaneous outside+inside cloning.
 * - Controls animated rolling garage shutter door and realistic 3D display models inside each bay.
 */
export class PersonalGarageManager {
  private bays: [PersonalGarageSlotVehicle | null, PersonalGarageSlotVehicle | null] = [null, null];
  private outVehicleIds: [string | null, string | null] = [null, null];

  private rootGroup: THREE.Group | null = null;
  private doorGroup: THREE.Group | null = null;
  private doorSlats: THREE.Mesh[] = [];
  private bayDisplayAnchors: [THREE.Group | null, THREE.Group | null] = [null, null];
  private bayDisplayModels: [VehicleModel | null, VehicleModel | null] = [null, null];
  private bayDisplayKeys: [string, string] = ['', ''];
  private matsRef: MaterialLibrary | null = null;
  private nightLight: THREE.PointLight | null = null;
  private bayLights: THREE.PointLight[] = [];

  private doorOpenProgress = 0; // 0 = closed, 1 = fully rolled up
  private doorKeepOpenTimer = 0;
  private disposed = false;

  constructor() {
    this.loadFromLocalStorageOrSeed();
  }

  private loadFromLocalStorageOrSeed(): void {
    try {
      const raw = localStorage.getItem(PERSONAL_GARAGE_STORAGE_KEY);
      if (!raw) {
        this.bays = getDefaultStarterBays();
        this.persist();
        return;
      }
      const parsed = JSON.parse(raw) as Partial<SavedPersonalGarageState>;
      const rawBays = Array.isArray(parsed.bays) ? parsed.bays : [];
      const b0 = sanitizeSlotVehicle(rawBays[0]);
      let b1 = sanitizeSlotVehicle(rawBays[1]);
      // Guarantee no duplicate variant stored simultaneously in both bays
      if (b0 && b1 && b0.variantName === b1.variantName) {
        b1 = null;
      }
      this.bays = [b0, b1];
      this.persist();
    } catch {
      this.bays = getDefaultStarterBays();
      this.persist();
    }
  }

  public persist(): void {
    try {
      const payload: SavedPersonalGarageState = {
        version: 1,
        bays: [this.bays[0], this.bays[1]],
      };
      localStorage.setItem(PERSONAL_GARAGE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues safely
    }
  }

  public serialize(): SavedPersonalGarageState {
    return {
      version: 1,
      bays: [
        this.bays[0] ? { ...this.bays[0], custom: { ...this.bays[0].custom } } : null,
        this.bays[1] ? { ...this.bays[1], custom: { ...this.bays[1].custom } } : null,
      ],
    };
  }

  public loadFromSave(saved?: SavedPersonalGarageState): void {
    if (!saved || !Array.isArray(saved.bays)) {
      this.loadFromLocalStorageOrSeed();
    } else {
      const b0 = sanitizeSlotVehicle(saved.bays[0]);
      let b1 = sanitizeSlotVehicle(saved.bays[1]);
      if (b0 && b1 && b0.variantName === b1.variantName) {
        b1 = null;
      }
      this.bays = [b0, b1];
      this.persist();
    }
    this.outVehicleIds = [null, null];
    this.refreshBayModels();
  }

  public getStoredVariants(): VehicleVariantName[] {
    const out: VehicleVariantName[] = [];
    if (this.bays[0]) out.push(this.bays[0].variantName);
    if (this.bays[1]) out.push(this.bays[1].variantName);
    return out;
  }

  public getBayVehicle(index: 0 | 1): PersonalGarageSlotVehicle | null {
    return this.bays[index];
  }

  public getBayLiveVehicleId(index: 0 | 1): string | null {
    return this.outVehicleIds[index];
  }

  public getBayIndexForLiveVehicleId(vehicleId: string): 0 | 1 | null {
    if (this.outVehicleIds[0] === vehicleId) return 0;
    if (this.outVehicleIds[1] === vehicleId) return 1;
    return null;
  }

  public findFirstOpenBay(): 0 | 1 | null {
    if (!this.bays[0]) return 0;
    if (!this.bays[1]) return 1;
    return null;
  }

  public isVariantInOtherBay(variantName: VehicleVariantName, targetBay: 0 | 1): boolean {
    const otherBay: 0 | 1 = targetBay === 0 ? 1 : 0;
    return this.bays[otherBay]?.variantName === variantName;
  }

  public setBayVehicle(
    index: 0 | 1,
    variantName: VehicleVariantName,
    custom?: Partial<VehicleCustomization>,
  ): { ok: boolean; reason?: string; replacedOutVehicleId?: string | null } {
    if (this.isVariantInOtherBay(variantName, index)) {
      return {
        ok: false,
        reason: 'This vehicle is already stored in the other bay.',
      };
    }
    const entry = getVehicleCatalogEntry(variantName);
    const baseCustom = getDefaultCustomization(variantName);
    const mergedCustom: VehicleCustomization = {
      ...baseCustom,
      ...(custom ?? {}),
    };
    const prevOutId = this.outVehicleIds[index];
    this.outVehicleIds[index] = null;
    this.bays[index] = {
      variantName: entry.variantName,
      kind: entry.kind,
      custom: mergedCustom,
      labelBn: entry.nameBn,
      labelEn: entry.nameEn,
      storedAt: Date.now(),
    };
    this.persist();
    this.refreshBayModels();
    return { ok: true, replacedOutVehicleId: prevOutId };
  }

  public markBayTakenOut(index: 0 | 1, liveVehicleId: string): void {
    this.outVehicleIds[index] = liveVehicleId;
    this.doorKeepOpenTimer = 3.2;
    this.refreshBayModels();
  }

  public markBayReturned(index: 0 | 1): void {
    this.outVehicleIds[index] = null;
    this.doorKeepOpenTimer = 2.6;
    this.refreshBayModels();
  }

  public triggerDoorOpen(seconds = 3.2): void {
    this.doorKeepOpenTimer = Math.max(this.doorKeepOpenTimer, seconds);
  }

  public getDoorOpenProgress(): number {
    return this.doorOpenProgress;
  }

  /** World pose inside the selected bay (facing straight out the front rolling door) */
  public getBayWorldPose(index: 0 | 1): GarageWorldPlacement {
    const lx = BAY_LOCAL_X[index];
    const lz = BAY_LOCAL_Z;
    const rotY = PERSONAL_GARAGE_POS.rotY;
    const sin = Math.sin(rotY);
    const cos = Math.cos(rotY);
    return {
      x: PERSONAL_GARAGE_POS.x + lx * cos + lz * sin,
      z: PERSONAL_GARAGE_POS.z - lx * sin + lz * cos,
      yaw: rotY,
    };
  }

  /** World pose on the driveway apron right outside the garage door (facing the main street) */
  public getDrivewayPose(index: 0 | 1): GarageWorldPlacement {
    const lx = BAY_LOCAL_X[index];
    const lz = 6.2;
    const rotY = PERSONAL_GARAGE_POS.rotY;
    const sin = Math.sin(rotY);
    const cos = Math.cos(rotY);
    return {
      x: PERSONAL_GARAGE_POS.x + lx * cos + lz * sin,
      z: PERSONAL_GARAGE_POS.z - lx * sin + lz * cos,
      yaw: rotY,
    };
  }

  /** Safe foot drop-off point on the driveway facing the garage door */
  public getFootExitPose(): GarageWorldPlacement {
    return {
      x: PERSONAL_GARAGE_POS.x - 5.4,
      z: PERSONAL_GARAGE_POS.z + 3.2,
      yaw: -Math.PI / 2,
    };
  }

  public getHudState(isOpen: boolean, activeVehicleVariant: VehicleVariantName | null): PersonalGarageHudState {
    const bays: PersonalGarageBayHud[] = ([0, 1] as const).map((index) => {
      const v = this.bays[index];
      return {
        index,
        label: `BAY ${index + 1}`,
        vehicle: v ? { ...v, custom: { ...v.custom } } : null,
        isOutOnRoad: Boolean(this.outVehicleIds[index]),
      };
    });
    return {
      open: isOpen,
      bays,
      activeVehicleVariant,
      storedCount: (this.bays[0] ? 1 : 0) + (this.bays[1] ? 1 : 0),
    };
  }

  /**
   * Builds the realistic Bangladeshi-modern 2-car garage exterior + illuminated interior,
   * driveway pad, animated rolling shutter door, and live 3D vehicle models in each bay.
   */
  public mountWorldGarage(
    scene: THREE.Scene,
    mats: MaterialLibrary,
    colliders: BoxCollider[],
    interactables: InteractableTarget[],
    makeSign: (
      bg: string,
      border: string,
      text: string,
      bn: string,
      en: string,
      w: number,
      h: number,
    ) => THREE.Mesh,
    isSoftwareGl: boolean,
  ): void {
    if (this.rootGroup) {
      scene.remove(this.rootGroup);
    }
    this.matsRef = mats;

    const root = new THREE.Group();
    root.position.set(PERSONAL_GARAGE_POS.x, 0, PERSONAL_GARAGE_POS.z);
    root.rotation.y = PERSONAL_GARAGE_POS.rotY;
    scene.add(root);
    this.rootGroup = root;

    const W = 7.8; // Wide enough for exactly 2 realistic parking bays
    const D = 6.8;
    const H = 3.6;
    const wallT = 0.28;

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.84 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.65 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.08 });
    const driveMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.85 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const whiteLineMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const slatMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.36, metalness: 0.62 });
    const slatDarkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.65 });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfffbeb,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const chestRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.5 });

    // Concrete driveway apron connecting front opening straight out to the central boulevard
    const driveway = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.09, 10.0), driveMat);
    driveway.position.set(0, 0.045, D / 2 + 5.0);
    driveway.receiveShadow = true;
    root.add(driveway);

    // Subtle driveway guide curbs
    const curbGeo = new THREE.BoxGeometry(0.22, 0.14, 9.6);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, plinthMat);
      curb.position.set(side * (W / 2 + 0.22), 0.07, D / 2 + 4.8);
      curb.receiveShadow = true;
      root.add(curb);
    }

    // Epoxy interior floor slab
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, D), floorMat);
    floor.position.set(0, 0.06, 0);
    floor.receiveShadow = true;
    root.add(floor);

    // Two clearly painted parking bays inside the garage
    const bayBorderGeo = new THREE.PlaneGeometry(0.08, 4.9);
    for (const bx of BAY_LOCAL_X) {
      for (const side of [-1, 1]) {
        const line = new THREE.Mesh(bayBorderGeo, whiteLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(bx + side * 1.38, 0.128, -0.1);
        root.add(line);
      }
      const wheelStop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.09, 0.18), stripeMat);
      wheelStop.position.set(bx, 0.16, -2.15);
      root.add(wheelStop);
    }

    // Subtle amber threshold strip right under the rolling shutter
    const threshold = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.8, 0.16), stripeMat);
    threshold.rotation.x = -Math.PI / 2;
    threshold.position.set(0, 0.128, D / 2 - 0.06);
    root.add(threshold);

    // Back wall, Left wall, Right wall, Front header & side piers
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, wallT), wallMat);
    backWall.position.set(0, H / 2, -D / 2 + wallT / 2);
    backWall.castShadow = !isSoftwareGl;
    backWall.receiveShadow = true;

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, H, D), wallMat);
    leftWall.position.set(-W / 2 + wallT / 2, H / 2, 0);
    leftWall.castShadow = !isSoftwareGl;
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, H, D), wallMat);
    rightWall.position.set(W / 2 - wallT / 2, H / 2, 0);
    rightWall.castShadow = !isSoftwareGl;
    rightWall.receiveShadow = true;

    // Front side pillars flanking the wide double-car rolling door opening (6.8m clear opening!)
    const pierW = 0.5;
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(pierW, H, wallT + 0.08), trimMat);
      pier.position.set(side * (W / 2 - pierW / 2), H / 2, D / 2 - wallT / 2);
      pier.castShadow = !isSoftwareGl;
      pier.receiveShadow = true;
      root.add(pier);

      // Exterior wall sconce light beside garage door
      const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), ledMat);
      sconce.position.set(side * (W / 2 - 0.25), 2.35, D / 2 + 0.08);
      root.add(sconce);

      // Metal shutter side guide rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.75, 0.14), mats.ironMetal);
      rail.position.set(side * (W / 2 - pierW - 0.02), 1.4, D / 2 - 0.12);
      root.add(rail);
    }

    // Front header beam + shutter housing box
    const header = new THREE.Mesh(new THREE.BoxGeometry(W, 0.88, wallT + 0.1), wallMat);
    header.position.set(0, H - 0.44, D / 2 - wallT / 2);
    const shutterBox = new THREE.Mesh(new THREE.BoxGeometry(W - 0.88, 0.36, 0.38), mats.ironMetal);
    shutterBox.position.set(0, 2.72, D / 2 - 0.16);
    root.add(backWall, leftWall, rightWall, header, shutterBox);

    // Base plinth band around exterior
    const backPlinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.46, wallT + 0.16), plinthMat);
    backPlinth.position.set(0, 0.23, -D / 2 + wallT / 2);
    const leftPlinth = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.16, 0.46, D + 0.12), plinthMat);
    leftPlinth.position.set(-W / 2 + wallT / 2, 0.23, 0);
    const rightPlinth = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.16, 0.46, D + 0.12), plinthMat);
    rightPlinth.position.set(W / 2 - wallT / 2, 0.23, 0);
    root.add(backPlinth, leftPlinth, rightPlinth);

    // Flat concrete roof with overhanging emerald fascia eaves & parapet
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.7, 0.26, D + 0.9), mats.concreteWall);
    roof.position.set(0, H + 0.13, 0.2);
    roof.castShadow = !isSoftwareGl;
    roof.receiveShadow = true;
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(W + 0.76, 0.22, D + 0.96), trimMat);
    fascia.position.set(0, H + 0.32, 0.2);
    root.add(roof, fascia);

    // Crisp signboard above rolling shutter
    const sign = makeSign(
      '#064e3b',
      '#34d399',
      '#ecfdf5',
      `${PLAYER_NAME}-এর গ্যারেজ · ২টি গাড়ি`,
      `${PLAYER_NAME}'S 2-CAR GARAGE`,
      5.4,
      0.86,
    );
    sign.position.set(0, H - 0.12, D / 2 + 0.28);
    root.add(sign);

    // Interior bay plaques ("BAY 1", "BAY 2")
    const bay1Sign = makeSign('#0f172a', '#fbbf24', '#fef3c7', 'বে ১ · Honda Bay', 'BAY 1', 1.85, 0.46);
    bay1Sign.position.set(BAY_LOCAL_X[0], 2.2, -D / 2 + wallT + 0.05);
    const bay2Sign = makeSign('#0f172a', '#38bdf8', '#e0f2fe', 'বে ২ · Slot 2', 'BAY 2', 1.85, 0.46);
    bay2Sign.position.set(BAY_LOCAL_X[1], 2.2, -D / 2 + wallT + 0.05);
    root.add(bay1Sign, bay2Sign);

    // Interior workshop details: red rolling tool chest & spare tire rack on back wall
    const toolChest = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.92, 0.48), chestRedMat);
    toolChest.position.set(0, 0.52, -D / 2 + wallT + 0.26);
    const chestTop = new THREE.Mesh(new THREE.BoxGeometry(1.19, 0.06, 0.52), mats.ironMetal);
    chestTop.position.set(0, 0.99, -D / 2 + wallT + 0.26);
    root.add(toolChest, chestTop);

    // Overhead LED strips inside ceiling illuminating both bays
    for (const bx of BAY_LOCAL_X) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 3.6), ledMat);
      strip.position.set(bx, H - 0.06, -0.1);
      root.add(strip);
    }

    // Subtle interior point lights (skipped on software WebGL for high FPS)
    this.bayLights = [];
    if (!isSoftwareGl) {
      const l1 = new THREE.PointLight(0xfffbeb, 1.35, 11);
      l1.position.set(BAY_LOCAL_X[0], H - 0.45, 0.2);
      const l2 = new THREE.PointLight(0xf0f9ff, 1.35, 11);
      l2.position.set(BAY_LOCAL_X[1], H - 0.45, 0.2);
      root.add(l1, l2);
      this.bayLights.push(l1, l2);
      this.nightLight = l1;
    }

    // Animated sectional rolling shutter door (10 horizontal slatted panels)
    const doorGroup = new THREE.Group();
    doorGroup.position.set(0, 0.12, D / 2 - 0.1);
    root.add(doorGroup);
    this.doorGroup = doorGroup;
    this.doorSlats = [];

    const slatCount = 10;
    const totalDoorH = 2.6;
    const slatH = totalDoorH / slatCount;
    const slatW = W - 1.04;
    const slatGeo = new THREE.BoxGeometry(slatW, slatH - 0.025, 0.06);
    for (let i = 0; i < slatCount; i++) {
      const mesh = new THREE.Mesh(slatGeo, i % 2 === 0 ? slatMat : slatDarkMat);
      mesh.position.set(0, i * slatH + slatH / 2, 0);
      mesh.castShadow = !isSoftwareGl;
      doorGroup.add(mesh);
      this.doorSlats.push(mesh);
    }

    // Anchor groups holding the actual realistic 3D models inside each bay
    const anchor0 = new THREE.Group();
    anchor0.position.set(BAY_LOCAL_X[0], 0.12, BAY_LOCAL_Z);
    const anchor1 = new THREE.Group();
    anchor1.position.set(BAY_LOCAL_X[1], 0.12, BAY_LOCAL_Z);
    root.add(anchor0, anchor1);
    this.bayDisplayAnchors = [anchor0, anchor1];
    this.bayDisplayKeys = ['', ''];

    // Solid building shell colliders (back, left, right walls only — interior stays visually clean)
    // Because rotY = -Math.PI/2: local X maps to world +Z, local +Z maps to world -X
    const gx = PERSONAL_GARAGE_POS.x;
    const gz = PERSONAL_GARAGE_POS.z;
    // Back wall (East side, x ~ 25.4)
    colliders.push({
      minX: gx + D / 2 - 0.35,
      maxX: gx + D / 2 + 0.35,
      minZ: gz - W / 2 - 0.2,
      maxZ: gz + W / 2 + 0.2,
      maxY: H,
    });
    // North wall (z ~ 16.9)
    colliders.push({
      minX: gx - D / 2 - 0.1,
      maxX: gx + D / 2 + 0.1,
      minZ: gz - W / 2 - 0.35,
      maxZ: gz - W / 2 + 0.35,
      maxY: H,
    });
    // South wall (z ~ 24.7)
    colliders.push({
      minX: gx - D / 2 - 0.1,
      maxX: gx + D / 2 + 0.1,
      minZ: gz + W / 2 - 0.35,
      maxZ: gz + W / 2 + 0.35,
      maxY: H,
    });

    // Interactable trigger right on the driveway outside the double door (works on foot OR in a vehicle!)
    interactables.push({
      id: 'personal_garage_kairo',
      type: 'personal_garage',
      labelBn: `${PLAYER_NAME}-এর গ্যারেজ`,
      labelEn: `${PLAYER_NAME}'s 2-Car Garage`,
      promptText: 'Open Garage',
      position: new THREE.Vector3(gx - 5.2, 0, gz),
      radius: 6.2,
      landmarkId: 'personal_garage',
    });

    this.refreshBayModels();
  }

  public refreshBayModels(): void {
    if (!this.matsRef || this.disposed) return;
    for (const idx of [0, 1] as const) {
      const anchor = this.bayDisplayAnchors[idx];
      if (!anchor) continue;

      const slot = this.bays[idx];
      const shouldShow = Boolean(slot && !this.outVehicleIds[idx]);
      const desiredKey = shouldShow && slot
        ? `${slot.variantName}|${slot.custom.paintColor}|${slot.custom.wheelStyle}|${slot.custom.headlightStyle}|${slot.custom.accessory}|${slot.custom.interiorColor}|${slot.custom.plateText}`
        : '';

      if (desiredKey === this.bayDisplayKeys[idx]) continue;

      // Clear previous model in this bay
      const prevModel = this.bayDisplayModels[idx];
      if (prevModel) {
        anchor.remove(prevModel.group);
        this.bayDisplayModels[idx] = null;
      }
      this.bayDisplayKeys[idx] = desiredKey;

      if (shouldShow && slot) {
        const model = createVehicleModel(this.matsRef, slot.kind, idx, slot.variantName, slot.custom);
        if (model.driverGroup) model.driverGroup.visible = false;
        // Slightly lower headlight intensity while parked indoors
        if (model.headlightMats) {
          for (const hm of model.headlightMats) {
            hm.emissiveIntensity = 0.22;
          }
        }
        anchor.add(model.group);
        this.bayDisplayModels[idx] = model;
      }
    }
  }

  public update(dt: number, playerX: number, playerZ: number, forceOpen: boolean): void {
    if (!this.doorGroup || this.doorSlats.length === 0) return;

    if (this.doorKeepOpenTimer > 0) {
      this.doorKeepOpenTimer = Math.max(0, this.doorKeepOpenTimer - dt);
    }

    const dx = playerX - (PERSONAL_GARAGE_POS.x - 4.0);
    const dz = playerZ - PERSONAL_GARAGE_POS.z;
    const distSq = dx * dx + dz * dz;
    const nearDoor = distSq <= 10.5 * 10.5;
    const wantOpen = forceOpen || this.doorKeepOpenTimer > 0 || nearDoor;

    const target = wantOpen ? 1 : 0;
    this.doorOpenProgress = THREE.MathUtils.damp(this.doorOpenProgress, target, 4.2, dt);

    // Smooth vertical rolling shutter animation (slats fold/hide into the overhead shutter box)
    const slatCount = this.doorSlats.length;
    const totalDoorH = 2.6;
    const slatH = totalDoorH / slatCount;
    const liftY = this.doorOpenProgress * (totalDoorH - 0.14);

    for (let i = 0; i < slatCount; i++) {
      const mesh = this.doorSlats[i];
      const y = i * slatH + slatH / 2 + liftY;
      mesh.position.y = Math.min(totalDoorH + 0.05, y);
      mesh.visible = y < totalDoorH + 0.02;
    }
  }

  public setVisible(visible: boolean): void {
    if (this.rootGroup) this.rootGroup.visible = visible;
  }

  public dispose(): void {
    this.disposed = true;
    this.rootGroup = null;
    this.doorGroup = null;
    this.doorSlats = [];
    this.bayDisplayAnchors = [null, null];
    this.bayDisplayModels = [null, null];
    this.bayLights = [];
    this.nightLight = null;
  }
}
