import * as THREE from 'three';
import {
  BoxCollider,
  InteractableTarget,
  InteriorHudState,
  InteriorKind,
  PLAYER_NAME,
} from './types';
import { MaterialLibrary } from './materials';
import { DhakaAudioEngine } from './audio';
import {
  BuiltInterior,
  buildInteriorScene,
  updateInteriorActors,
} from './interiorBuilders';

export interface ExteriorDoorDef {
  id: string;
  kind: InteriorKind;
  nameBn: string;
  nameEn: string;
  subtitleBn: string;
  x: number;
  z: number;
  rotY: number; // Direction door faces outward (+Z at rotY=0)
  isGlass?: boolean;
}

interface ExteriorDoorRuntime {
  def: ExteriorDoorDef;
  group: THREE.Group;
  pivot: THREE.Group;
  openAngle: number;
  targetAngle: number;
  interactable: InteractableTarget;
}

type TransitionPhase = 'idle' | 'fade_in_enter' | 'fade_out_enter' | 'fade_in_exit' | 'fade_out_exit';

export interface InteriorCallbacks {
  onBeforeEnterWorldHide: () => void;
  onAfterEnterInterior: (spawnX: number, spawnZ: number, spawnYaw: number, skyBgHex: number) => void;
  onBeforeExitInterior: () => void;
  onAfterExitRestoreWorld: (returnX: number, returnZ: number, returnYaw: number, returnCamYaw: number) => void;
  onToast: (msg: string) => void;
  onSaveHome: () => void;
}

// ============================================================================
// REAL STREETVERSE DOOR REGISTRY (ALL 7 BUILDING TYPES)
// Coordinates align with worldBuilder.ts, worldExpansion.ts, and worldOuterExpansion.ts
// ============================================================================
function buildDefaultDoorDefs(worldInteractables: readonly InteractableTarget[]): ExteriorDoorDef[] {
  const defs: ExteriorDoorDef[] = [
    // 2. TEA STALL
    {
      id: 'int_tea_mama',
      kind: 'tea_stall',
      nameBn: 'মামার চায়ের দোকান',
      nameEn: "Mama's Tea Stall",
      subtitleBn: 'চা · সিঙ্গারা · আড্ডা',
      x: 13.0,
      z: 11.4,
      rotY: -Math.PI / 2,
      isGlass: false,
    },
    // 3. GROCERY SHOPS
    {
      id: 'int_arif_store',
      kind: 'grocery',
      nameBn: 'আরিফ জেনারেল স্টোর',
      nameEn: 'Arif General Store',
      subtitleBn: 'মুদি ও নিত্যপণ্য',
      x: -18.0,
      z: 10.6,
      rotY: Math.PI,
      isGlass: true,
    },
    {
      id: 'int_amtoli_store',
      kind: 'grocery',
      nameBn: 'আমতলী ডিপার্টমেন্টাল স্টোর',
      nameEn: 'Amtoli Departmental Store',
      subtitleBn: 'সুপার শপ ও ফ্রেশ পণ্য',
      x: 19.0,
      z: -10.6,
      rotY: 0,
      isGlass: true,
    },
    {
      id: 'int_mababar_store',
      kind: 'grocery',
      nameBn: 'মা-বাবার দোয়া স্টোর',
      nameEn: 'Ma-Babar Doa Store',
      subtitleBn: 'মুদি ও স্ন্যাকস',
      x: 24.0,
      z: 38.6,
      rotY: Math.PI,
      isGlass: true,
    },
    {
      id: 'int_mishti_bhandar',
      kind: 'restaurant',
      nameBn: 'খাঁটি মিষ্টি ভাণ্ডার',
      nameEn: 'Authentic Mishti Bhandar',
      subtitleBn: 'রসমালাই ও মিষ্টি',
      x: 32.0,
      z: -10.6,
      rotY: 0,
      isGlass: true,
    },
    // 4. RESTAURANTS
    {
      id: 'int_dhaka_restaurant',
      kind: 'restaurant',
      nameBn: 'নবাবী বিরিয়ানি ও রেস্তোরাঁ',
      nameEn: 'Nawabi Biryani Restaurant',
      subtitleBn: 'কাচ্চি বিরিয়ানি ও কাবাব',
      x: -30.0,
      z: -119.5,
      rotY: 0,
      isGlass: true,
    },
    {
      id: 'int_golden_bakery',
      kind: 'restaurant',
      nameBn: 'গোল্ডেন বেকারি ও পেস্ট্রি',
      nameEn: 'Golden Bakery & Pastry',
      subtitleBn: 'কেক, রুটি ও চা',
      x: 34.0,
      z: -119.5,
      rotY: 0,
      isGlass: true,
    },
    // 5. CLOTHING SHOP
    {
      id: 'int_fashion_house',
      kind: 'clothing',
      nameBn: 'উৎসব পাঞ্জাবি ও ফ্যাশন',
      nameEn: 'Utshob Fashion House',
      subtitleBn: 'পাঞ্জাবি · শাড়ি · স্ট্রিটওয়্যার',
      x: -30.0,
      z: -92.5,
      rotY: Math.PI,
      isGlass: true,
    },
    // 6. CORPORATE OFFICE / BANK
    {
      id: 'int_city_bank',
      kind: 'office',
      nameBn: 'পদ্মা ব্যাংক ও কর্পোরেট অফিস',
      nameEn: 'City Bank & Corporate Office',
      subtitleBn: 'অভ্যর্থনা ও অফিস ফ্লোর',
      x: -30.0,
      z: -169.3,
      rotY: 0,
      isGlass: true,
    },
    // 7. SCHOOLS
    {
      id: 'int_high_school',
      kind: 'school',
      nameBn: 'সরকারি উচ্চ বিদ্যালয়',
      nameEn: 'Govt. High School',
      subtitleBn: 'শ্রেণিকক্ষ ও করিডোর',
      x: -38.0,
      z: -30.5,
      rotY: 0,
      isGlass: false,
    },
    {
      id: 'int_model_college',
      kind: 'school',
      nameBn: 'সরকারি মডেল কলেজ',
      nameEn: 'Govt. Model College',
      subtitleBn: 'ক্লাসরুম ও লাইব্রেরি করিডোর',
      x: -84.0,
      z: -26.5,
      rotY: 0,
      isGlass: false,
    },
  ];

  // 1. HOUSES — Bind directly to real Safe House coordinates so markers never drift
  const safeHouseMappings: { targetId: string; id: string; nameBn: string; nameEn: string; rotY: number }[] = [
    {
      targetId: 'safehouse_home_kairo',
      id: 'int_home_kairo',
      nameBn: `${PLAYER_NAME}-এর বাড়ি`,
      nameEn: `${PLAYER_NAME}'s Home`,
      rotY: -Math.PI / 2,
    },
    {
      targetId: 'safehouse_north_safehouse',
      id: 'int_north_house',
      nameBn: 'উত্তর আবাসিক বাড়ি',
      nameEn: 'North Safe House',
      rotY: 0,
    },
    {
      targetId: 'safehouse_east_safehouse',
      id: 'int_east_house',
      nameBn: 'পূর্ব আবাসিক বাড়ি',
      nameEn: 'East Safe House',
      rotY: Math.PI / 2,
    },
    {
      targetId: 'safehouse_west_safehouse',
      id: 'int_west_house',
      nameBn: 'পশ্চিম গ্রামের বাড়ি',
      nameEn: 'West Village House',
      rotY: Math.PI / 2,
    },
  ];

  for (const m of safeHouseMappings) {
    const found = worldInteractables.find((it) => it.id === m.targetId);
    if (found) {
      defs.push({
        id: m.id,
        kind: 'house',
        nameBn: m.nameBn,
        nameEn: m.nameEn,
        subtitleBn: 'বসার ঘর · শোবার ঘর · রান্নাঘর · বাথরুম',
        x: found.position.x + (m.id === 'int_home_kairo' ? -1.4 : 0),
        z: found.position.z + (m.id === 'int_home_kairo' ? 0 : 1.5),
        rotY: m.rotY,
        isGlass: false,
      });
    }
  }

  return defs;
}

export class InteriorSystem {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private mats: MaterialLibrary;
  private audio: DhakaAudioEngine;
  private isSoftwareGl: boolean;
  private callbacks: InteriorCallbacks;

  private exteriorGroup = new THREE.Group();
  private doors: ExteriorDoorRuntime[] = [];
  private sharedGeo: THREE.BufferGeometry[] = [];
  private sharedMat: THREE.Material[] = [];

  private activeInterior: BuiltInterior | null = null;
  private activeDef: ExteriorDoorDef | null = null;
  private activeDoorRuntime: ExteriorDoorRuntime | null = null;

  private transitionPhase: TransitionPhase = 'idle';
  private transitionOpacity = 0;
  private transitionLabelBn = '';
  private pendingDef: ExteriorDoorDef | null = null;
  private pendingDoorRuntime: ExteriorDoorRuntime | null = null;

  private returnPose = { x: 0, z: 0, yaw: 0, camYaw: 0 };
  private exitDoorTargetAngle = 0;
  private exitDoorCurrentAngle = 0;

  constructor(opts: {
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    mats: MaterialLibrary;
    audio: DhakaAudioEngine;
    isSoftwareGl: boolean;
    worldInteractables: readonly InteractableTarget[];
    callbacks: InteriorCallbacks;
  }) {
    this.scene = opts.scene;
    this.renderer = opts.renderer;
    this.mats = opts.mats;
    this.audio = opts.audio;
    this.isSoftwareGl = opts.isSoftwareGl;
    this.callbacks = opts.callbacks;

    this.scene.add(this.exteriorGroup);
    this.buildExteriorDoorMarkers(buildDefaultDoorDefs(opts.worldInteractables));
  }

  private buildExteriorDoorMarkers(defs: ExteriorDoorDef[]): void {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.72 });
    const woodDoorMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.6 });
    const glassDoorMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.55,
      roughness: 0.14,
      metalness: 0.25,
    });
    const metalHandleMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });
    const thresholdMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.35,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedMat.push(frameMat, woodDoorMat, glassDoorMat, metalHandleMat, thresholdMat);

    const postGeo = new THREE.BoxGeometry(0.11, 2.28, 0.14);
    const lintelGeo = new THREE.BoxGeometry(1.48, 0.14, 0.16);
    const panelGeo = new THREE.BoxGeometry(1.18, 2.18, 0.06);
    const handleGeo = new THREE.BoxGeometry(0.06, 0.24, 0.1);
    const matGeo = new THREE.PlaneGeometry(1.5, 0.72);
    this.sharedGeo.push(postGeo, lintelGeo, panelGeo, handleGeo, matGeo);

    for (const def of defs) {
      const grp = new THREE.Group();
      grp.position.set(def.x, 0, def.z);
      grp.rotation.y = def.rotY;

      // Subtle glowing threshold mat in front of door
      const mat = new THREE.Mesh(matGeo, thresholdMat);
      mat.rotation.x = -Math.PI / 2;
      mat.position.set(0, 0.035, 0.55);
      grp.add(mat);

      // Door frame jambs & lintel
      const pL = new THREE.Mesh(postGeo, frameMat);
      pL.position.set(-0.65, 1.14, 0);
      const pR = new THREE.Mesh(postGeo, frameMat);
      pR.position.set(0.65, 1.14, 0);
      const top = new THREE.Mesh(lintelGeo, frameMat);
      top.position.set(0, 2.28, 0);
      grp.add(pL, pR, top);

      // Hinged door panel (pivots from left jamb)
      const pivot = new THREE.Group();
      pivot.position.set(-0.59, 0, 0.02);
      const panel = new THREE.Mesh(panelGeo, def.isGlass ? glassDoorMat : woodDoorMat);
      panel.position.set(0.59, 1.09, 0);
      const handle = new THREE.Mesh(handleGeo, metalHandleMat);
      handle.position.set(1.02, 1.05, 0.05);
      pivot.add(panel, handle);
      grp.add(pivot);

      this.exteriorGroup.add(grp);

      const promptX = def.x + Math.sin(def.rotY) * 0.95;
      const promptZ = def.z + Math.cos(def.rotY) * 0.95;

      const interactable: InteractableTarget = {
        id: `door_enter_${def.id}`,
        type: 'door',
        labelBn: def.nameBn,
        labelEn: def.nameEn,
        promptText: 'ভিতরে প্রবেশ করুন · Enter',
        position: new THREE.Vector3(promptX, 0, promptZ),
        radius: 2.8,
        interiorId: def.id,
      };

      this.doors.push({
        def,
        group: grp,
        pivot,
        openAngle: 0,
        targetAngle: 0,
        interactable,
      });
    }
  }

  public isInside(): boolean {
    return this.activeInterior !== null;
  }

  public isTransitioning(): boolean {
    return this.transitionPhase !== 'idle';
  }

  public getInteractables(): InteractableTarget[] {
    if (this.activeInterior) return this.activeInterior.interactables;
    return this.doors.map((d) => d.interactable);
  }

  public getColliders(): readonly BoxCollider[] {
    return this.activeInterior ? this.activeInterior.colliders : [];
  }

  public setExteriorVisible(visible: boolean): void {
    this.exteriorGroup.visible = visible;
  }

  public beginEnter(interiorId: string, curX: number, curZ: number, curYaw: number, curCamYaw: number): boolean {
    if (this.activeInterior || this.transitionPhase !== 'idle') return false;
    const rt = this.doors.find((d) => d.def.id === interiorId);
    if (!rt) return false;

    this.returnPose = { x: curX, z: curZ, yaw: curYaw, camYaw: curCamYaw };
    this.pendingDef = rt.def;
    this.pendingDoorRuntime = rt;
    rt.targetAngle = 1.48;
    this.transitionPhase = 'fade_in_enter';
    this.transitionLabelBn = `${rt.def.nameBn}-এ প্রবেশ করছেন...`;
    this.audio.playDoorSound('open', Boolean(rt.def.isGlass));
    return true;
  }

  public beginExit(): boolean {
    if (!this.activeInterior || this.transitionPhase !== 'idle') return false;
    this.exitDoorTargetAngle = 1.48;
    this.transitionPhase = 'fade_in_exit';
    this.transitionLabelBn = 'বাইরে বের হচ্ছেন...';
    this.audio.playDoorSound('open', this.activeInterior.exitDoorIsGlass);
    return true;
  }

  public forceExitImmediate(): void {
    if (!this.activeInterior) return;
    this.callbacks.onBeforeExitInterior();
    this.disposeActiveInterior();
    this.exteriorGroup.visible = true;
    this.transitionPhase = 'idle';
    this.transitionOpacity = 0;
    this.callbacks.onAfterExitRestoreWorld(
      this.returnPose.x,
      this.returnPose.z,
      this.returnPose.yaw,
      this.returnPose.camYaw,
    );
  }

  private disposeActiveInterior(): void {
    if (this.activeInterior) {
      this.scene.remove(this.activeInterior.group);
      this.activeInterior.dispose();
      this.activeInterior = null;
    }
    this.activeDef = null;
    this.exitDoorCurrentAngle = 0;
    this.exitDoorTargetAngle = 0;
  }

  public update(dt: number, elapsed: number, playerX: number, playerZ: number): void {
    // Animate nearby exterior hinged doors subtly opening as KAIRO approaches
    if (!this.activeInterior) {
      for (const d of this.doors) {
        if (this.transitionPhase !== 'fade_in_enter' || this.pendingDoorRuntime !== d) {
          const dist = Math.hypot(d.interactable.position.x - playerX, d.interactable.position.z - playerZ);
          d.targetAngle = dist < 2.25 ? 0.52 : 0;
        }
        d.openAngle = THREE.MathUtils.damp(d.openAngle, d.targetAngle, 7.5, dt);
        d.pivot.rotation.y = -d.openAngle;
      }
    } else {
      // Animate interior exit door swing + fans + NPCs
      this.exitDoorCurrentAngle = THREE.MathUtils.damp(
        this.exitDoorCurrentAngle,
        this.exitDoorTargetAngle,
        8.0,
        dt,
      );
      this.activeInterior.exitDoorPivot.rotation.y = -this.exitDoorCurrentAngle;
      updateInteriorActors(this.activeInterior, elapsed, dt);
    }

    // Handle smooth enter / exit fade transition
    if (this.transitionPhase === 'fade_in_enter') {
      this.transitionOpacity = Math.min(1, this.transitionOpacity + dt * 3.8);
      if (this.transitionOpacity >= 1 && this.pendingDef) {
        const def = this.pendingDef;
        this.callbacks.onBeforeEnterWorldHide();
        this.exteriorGroup.visible = false;
        this.disposeActiveInterior();
        this.activeInterior = buildInteriorScene({
          mats: this.mats,
          renderer: this.renderer,
          isSoftwareGl: this.isSoftwareGl,
          interiorId: def.id,
          kind: def.kind,
          nameBn: def.nameBn,
          nameEn: def.nameEn,
          subtitleBn: def.subtitleBn,
        });
        this.activeDef = def;
        this.activeDoorRuntime = this.pendingDoorRuntime;
        this.scene.add(this.activeInterior.group);
        this.callbacks.onAfterEnterInterior(
          this.activeInterior.spawnX,
          this.activeInterior.spawnZ,
          this.activeInterior.spawnYaw,
          this.activeInterior.skyBgHex,
        );
        this.pendingDef = null;
        this.pendingDoorRuntime = null;
        this.transitionPhase = 'fade_out_enter';
      }
    } else if (this.transitionPhase === 'fade_out_enter') {
      this.transitionOpacity = Math.max(0, this.transitionOpacity - dt * 3.2);
      if (this.transitionOpacity <= 0) {
        this.transitionPhase = 'idle';
        if (this.activeDef) {
          this.callbacks.onToast(`${this.activeDef.nameBn} — ভিতরে স্বাগতম!`);
        }
      }
    } else if (this.transitionPhase === 'fade_in_exit') {
      this.transitionOpacity = Math.min(1, this.transitionOpacity + dt * 3.8);
      if (this.transitionOpacity >= 1) {
        const wasGlass = Boolean(this.activeInterior?.exitDoorIsGlass);
        this.callbacks.onBeforeExitInterior();
        this.disposeActiveInterior();
        this.exteriorGroup.visible = true;
        if (this.activeDoorRuntime) {
          this.activeDoorRuntime.openAngle = 1.2;
          this.activeDoorRuntime.targetAngle = 0;
          this.activeDoorRuntime = null;
        }
        this.callbacks.onAfterExitRestoreWorld(
          this.returnPose.x,
          this.returnPose.z,
          this.returnPose.yaw,
          this.returnPose.camYaw,
        );
        this.audio.playDoorSound('close', wasGlass);
        this.transitionPhase = 'fade_out_exit';
      }
    } else if (this.transitionPhase === 'fade_out_exit') {
      this.transitionOpacity = Math.max(0, this.transitionOpacity - dt * 3.2);
      if (this.transitionOpacity <= 0) {
        this.transitionPhase = 'idle';
      }
    }
  }

  /**
   * Prevents the 3rd-person camera from ever clipping through interior walls or ceiling.
   */
  public clampCamera(desired: THREE.Vector3, _target: THREE.Vector3): void {
    if (!this.activeInterior) return;
    const b = this.activeInterior.roomBounds;
    desired.x = THREE.MathUtils.clamp(desired.x, b.minX, b.maxX);
    desired.z = THREE.MathUtils.clamp(desired.z, b.minZ, b.maxZ);
    desired.y = THREE.MathUtils.clamp(desired.y, 0.9, b.ceilingY - 0.35);
  }

  public getHudState(): InteriorHudState | null {
    if (!this.activeDef && this.transitionOpacity <= 0.01) return null;
    return {
      active: Boolean(this.activeInterior),
      id: this.activeDef?.id ?? '',
      kind: this.activeDef?.kind ?? 'house',
      nameBn: this.activeDef?.nameBn ?? '',
      nameEn: this.activeDef?.nameEn ?? '',
      subtitleBn: this.activeDef?.subtitleBn ?? '',
      transitionOpacity: this.transitionOpacity,
      transitionLabelBn: this.transitionLabelBn,
    };
  }

  public handleInteriorObject(target: InteractableTarget): {
    toast: string;
    heal?: number;
    energy?: number;
    hunger?: number;
    save?: boolean;
    openWardrobe?: boolean;
  } {
    switch (target.interiorObjectKind) {
      case 'bed':
        this.callbacks.onSaveHome();
        return {
          toast: 'বিছানায় বিশ্রাম ও গেম সেভ সম্পন্ন! (স্বাস্থ্য ও শক্তি ১০০%)',
          heal: 100,
          energy: 100,
          hunger: 85,
          save: true,
        };
      case 'wardrobe':
        return {
          toast: 'পোশাক বদলানোর আলমারি খোলা হচ্ছে...',
          openWardrobe: true,
        };
      case 'fridge':
        return {
          toast: 'ফ্রিজ থেকে ঠান্ডা পানি ও শরবত খেয়েছেন! (+এনার্জি)',
          energy: 20,
          hunger: 10,
        };
      case 'stove':
        return {
          toast: 'গরম চা ও হালকা নাস্তা তৈরি করে খেয়েছেন! (+স্বাস্থ্য ও শক্তি)',
          heal: 15,
          energy: 24,
          hunger: 25,
        };
      case 'sink':
        return {
          toast: 'চোখে-মুখে পানি দিয়ে সতেজ হয়ে নিলেন!',
          energy: 12,
        };
      case 'tv':
        return {
          toast: 'টিভিতে আজকের খেলা ও শহরের খবর চলছে...',
          energy: 6,
        };
      case 'mirror':
        return {
          toast: 'আয়নায় নিজেকে বেশ স্মার্ট দেখাচ্ছে! · Looking sharp!',
        };
      case 'computer':
        return {
          toast: 'অফিস ড্যাশবোর্ড: শহরের ব্যবসা ও ট্রাফিক স্বাভাবিক আছে।',
        };
      case 'blackboard':
        return {
          toast: 'বোর্ডে লেখা: (a + b)² = a² + 2ab + b² — দারুণ পাঠ!',
        };
      default:
        return { toast: `${target.labelBn}` };
    }
  }

  public dispose(): void {
    this.disposeActiveInterior();
    this.sharedGeo.forEach((g) => g.dispose());
    this.sharedMat.forEach((m) => m.dispose());
    this.scene.remove(this.exteriorGroup);
  }
}
