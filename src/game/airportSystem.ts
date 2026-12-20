import * as THREE from 'three';
import { DhakaAudioEngine } from './audio';
import {
  CommercialAirlinerRig,
  createAirportServiceVehicle,
  createCommercialAirlinerModel,
  createDepartureBoardTexture,
  createHangarSignTexture,
  createPrivatePlaneModel,
  createRunwayTexture,
  createTaxiwaySignTexture,
  createTerminalSignTexture,
  PrivatePlaneRig,
  PrivatePlaneSpec,
} from './airportModels';
import { MaterialLibrary } from './materials';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import {
  BoxCollider,
  FlightHudState,
  InteractableTarget,
  LandmarkMarker,
  NeighborhoodZone,
} from './types';
import { AIRPORT_BOUNDS } from './worldMapData';

export interface FlightInputState {
  turn: number; // -1 left .. +1 right
  pitch: number; // -1 nose down .. +1 nose up
  throttleDelta: number; // -1 .. +1 continuous rate
  throttleTarget?: number; // optional direct slider 0..1
  brake: boolean;
}

interface AirportNpc {
  group: THREE.Group;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  role: 'marshaller' | 'security' | 'traveler' | 'worker';
  phase: number;
  baseX: number;
  baseZ: number;
  patrolX?: number;
  patrolZ?: number;
  patrolSpeed?: number;
}

interface AircraftInstance {
  rig: PrivatePlaneRig;
  interactable: InteractableTarget;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  throttle: number;
  grounded: boolean;
  gearDown: boolean;
  gearProgress: number; // 1 = extended, 0 = retracted
}

const PA_ANNOUNCEMENTS: { bn: string; en: string }[] = [
  {
    bn: 'ফ্লাইট SV-204 ঢাকার উদ্দেশ্যে গেট ১ থেকে বোর্ডিং চলছে।',
    en: 'Flight SV-204 to Dhaka is now boarding at Gate 1.',
  },
  {
    bn: 'প্রাইভেট বিমানচালকদের জন্য হ্যাঙ্গার ০১ ও রানওয়ে ১৮/৩৬ উন্মুক্ত।',
    en: 'General Aviation pilots: Hangar 01 & Runway 18/36 are clear.',
  },
  {
    bn: 'ফ্লাইট SV-118 চট্টগ্রামের জন্য সময়মতো ছাড়বে।',
    en: 'Flight SV-118 to Chattogram is departing on schedule.',
  },
];

const PRIVATE_SPECS: PrivatePlaneSpec[] = [
  {
    id: 'sv172',
    callsign: 'SV-172',
    modelName: 'Skybird 172',
    kind: 'single_high',
    bodyColor: 0xf4f6f8,
    stripeColor: 0x0284c7,
    accentColor: 0x1e293b,
    homeX: 486,
    homeZ: 96,
    homeYaw: Math.PI / 2,
    inHangar: true,
  },
  {
    id: 'sv182',
    callsign: 'SV-182',
    modelName: 'Horizon 182',
    kind: 'single_high',
    bodyColor: 0xfaf7ef,
    stripeColor: 0x0f766e,
    accentColor: 0xd97706,
    homeX: 526,
    homeZ: 92,
    homeYaw: Math.PI / 2,
  },
  {
    id: 'sv350',
    callsign: 'SV-350',
    modelName: 'Sovereign Twin',
    kind: 'twin_low',
    bodyColor: 0xe8edf3,
    stripeColor: 0x1e3a8a,
    accentColor: 0xd4af37,
    homeX: 528,
    homeZ: -98,
    homeYaw: Math.PI,
  },
];

const _camPosTmp = new THREE.Vector3();
const _camLookTmp = new THREE.Vector3();
const _planeQuat = new THREE.Quaternion();
const _eulerTmp = new THREE.Euler(0, 0, 0, 'YXZ');

export class RegionalAirportSystem {
  private group = new THREE.Group();
  private geos: THREE.BufferGeometry[] = [];
  private mergedGeos: THREE.BufferGeometry[] = [];
  private localMats: THREE.Material[] = [];
  private localTex: THREE.Texture[] = [];

  private aircraft: AircraftInstance[] = [];
  private airliners: CommercialAirlinerRig[] = [];
  private flybyJet: CommercialAirlinerRig | null = null;
  private flybyAngle = 0.4;
  private flybyWhooshCooldown = 0;

  private npcs: AirportNpc[] = [];
  private radarDish: THREE.Object3D | null = null;
  private towerBeaconMesh: THREE.Mesh | null = null;
  private towerBeaconMat: THREE.MeshBasicMaterial | null = null;
  private windsockPivot: THREE.Object3D | null = null;
  private baggageCarousel: THREE.Object3D | null = null;
  private patrollingTug: THREE.Group | null = null;
  private serviceGroups: THREE.Group[] = [];
  private airportVisible = true;
  private tugPhase = 0;
  private serviceDisposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] }[] = [];

  private activeAircraft: AircraftInstance | null = null;
  private cameraView: 'third' | 'cockpit' = 'third';
  private flightInput: FlightInputState = { turn: 0, pitch: 0, throttleDelta: 0, brake: false };
  private smoothCamPos = new THREE.Vector3();
  private smoothCamLook = new THREE.Vector3();
  private camInitialized = false;

  private audioRef: DhakaAudioEngine | null = null;
  private paTimer = 14;
  private paIdx = 0;
  private activeAnnouncement: { bn: string; en: string } | null = null;
  private announcementTimer = 0;
  private mounted = false;

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.localMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.localTex.push(t);
    return t;
  }

  private addCollider(colliders: BoxCollider[], cx: number, cz: number, w: number, d: number, maxY = 12): void {
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      maxY,
    });
  }

  public mount(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    mats: MaterialLibrary,
    audio: DhakaAudioEngine,
    colliders: BoxCollider[],
    interactables: InteractableTarget[],
    landmarks: LandmarkMarker[],
    zones: NeighborhoodZone[],
    isSoftwareGl: boolean,
  ): void {
    if (this.mounted) return;
    this.mounted = true;
    this.audioRef = audio;
    this.group.name = 'cumilla_regional_airport';
    scene.add(this.group);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const castSh = !isSoftwareGl;

    const concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.88, metalness: 0.04 }),
    );
    const darkRoofMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.45 }),
    );
    const steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.38, metalness: 0.65 }),
    );
    const wallWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.62, metalness: 0.05 }),
    );
    const hangarWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd7dee6, roughness: 0.56, metalness: 0.25 }),
    );
    const terminalGlassMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6ba5cc,
        metalness: 0.12,
        roughness: 0.08,
        transparent: true,
        opacity: 0.42,
        clearcoat: 1.0,
        envMapIntensity: 1.85,
        side: THREE.DoubleSide,
      }),
    );
    const yellowPaintMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf5c518, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    const whitePaintMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf1f5f9, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    const redPaintMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
    );
    const taxiAsphaltMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x383e47, roughness: 0.86, metalness: 0.04 }),
    );
    const apronMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x767e87, roughness: 0.9, metalness: 0.03 }),
    );

    // 1. ACCESS HIGHWAY (connects existing city road x=365 to terminal drop-off curb x=438)
    const accessGeo = this.trackGeo(new THREE.PlaneGeometry(76, 12));
    accessGeo.rotateX(-Math.PI / 2);
    const accessRoad = new THREE.Mesh(accessGeo, taxiAsphaltMat);
    accessRoad.position.set(402, 0.02, 0);
    accessRoad.receiveShadow = true;
    this.group.add(accessRoad);

    const accDashGeo = this.trackGeo(new THREE.PlaneGeometry(4.2, 0.24));
    accDashGeo.rotateX(-Math.PI / 2);
    for (let dx = 370; dx <= 432; dx += 8) {
      const dash = new THREE.Mesh(accDashGeo, yellowPaintMat);
      dash.position.set(dx, 0.035, 0);
      this.group.add(dash);
    }

    // Airport Entry Welcome Arch / Gantry at x=404
    const gantryPostGeo = this.trackGeo(new THREE.BoxGeometry(0.9, 7.6, 0.9));
    [-7.2, 7.2].forEach((gz) => {
      const post = new THREE.Mesh(gantryPostGeo, steelMat);
      post.position.set(404, 3.8, gz);
      post.castShadow = castSh;
      this.group.add(post);
      this.addCollider(colliders, 404, gz, 1.2, 1.2, 8);
    });
    const gantrySignTex = this.trackTex(
      createTerminalSignTexture(maxAniso, 'CUMILLA REGIONAL AIRPORT', 'কুমিল্লা আঞ্চলিক বিমানবন্দর · VGCB'),
    );
    const gantrySignMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: gantrySignTex, roughness: 0.35, emissive: 0x0b253c, emissiveMap: gantrySignTex, emissiveIntensity: 0.35 }),
    );
    const gantryBeam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.1, 2.2, 15.8)), gantrySignMat);
    gantryBeam.position.set(404, 7.4, 0);
    this.group.add(gantryBeam);

    // 2. LANDSIDE PLAZA & VISITOR PARKING LOTS (North & South of access road)
    const plazaGeo = this.trackGeo(new THREE.PlaneGeometry(48, 128));
    plazaGeo.rotateX(-Math.PI / 2);
    const plaza = new THREE.Mesh(plazaGeo, apronMat);
    plaza.position.set(424, 0.015, 0);
    plaza.receiveShadow = true;
    this.group.add(plaza);

    // Security Gatehouse
    const gateBooth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, 2.8, 3.2)), wallWhiteMat);
    gateBooth.position.set(410, 1.4, -7.8);
    gateBooth.castShadow = castSh;
    this.group.add(gateBooth);
    const gateRoof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 0.35, 3.8)), darkRoofMat);
    gateRoof.position.set(410, 2.95, -7.8);
    this.group.add(gateRoof);
    this.addCollider(colliders, 410, -7.8, 3.3, 3.3, 3.2);

    // Parking bay lines + 4 simple ambient parked cars
    const bayLineGeo = this.trackGeo(new THREE.PlaneGeometry(4.8, 0.14));
    bayLineGeo.rotateX(-Math.PI / 2);
    const carColors = [0xd6dde6, 0x1e3a8a, 0x7f1d1d, 0x334155];
    let carIdx = 0;
    [-40, -34, -28, -22, 22, 28, 34, 40].forEach((pz, i) => {
      const line = new THREE.Mesh(bayLineGeo, whitePaintMat);
      line.position.set(424, 0.032, pz);
      this.group.add(line);
      if (i % 2 === 0 && carIdx < carColors.length) {
        const car = this.buildSimpleParkedCar(carColors[carIdx++], mats);
        car.position.set(424, 0, pz + 3.0);
        car.rotation.y = Math.PI / 2;
        this.group.add(car);
        this.addCollider(colliders, 424, pz + 3.0, 4.4, 2.0, 2.0);
      }
    });

    // 3. MAIN APRON / RAMP (x = 474..574, z = -152..152)
    const apronGeo = this.trackGeo(new THREE.PlaneGeometry(102, 304));
    apronGeo.rotateX(-Math.PI / 2);
    const apron = new THREE.Mesh(apronGeo, concreteMat);
    apron.position.set(524, 0.014, 0);
    apron.receiveShadow = true;
    this.group.add(apron);

    // Apron yellow taxi lead-in lines
    const lineXGeo = this.trackGeo(new THREE.PlaneGeometry(58, 0.45));
    lineXGeo.rotateX(-Math.PI / 2);
    [-98, -20, 34, 94, 126].forEach((lz) => {
      const line = new THREE.Mesh(lineXGeo, yellowPaintMat);
      line.position.set(550, 0.028, lz);
      this.group.add(line);
    });

    // 4. RUNWAY 18/36 (x = 628, 424m x 28m) + PARALLEL TAXIWAY (x = 584, 412m x 14m)
    const rwyTex = this.trackTex(createRunwayTexture(maxAniso));
    const rwyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: rwyTex, roughness: 0.88, metalness: 0.04 }),
    );
    const rwyGeo = this.trackGeo(
      new THREE.PlaneGeometry(AIRPORT_BOUNDS.runwayWidth, AIRPORT_BOUNDS.runwayHalfLen * 2),
    );
    rwyGeo.rotateX(-Math.PI / 2);
    const runway = new THREE.Mesh(rwyGeo, rwyMat);
    runway.position.set(AIRPORT_BOUNDS.runwayX, 0.024, 0);
    runway.receiveShadow = true;
    this.group.add(runway);

    // Parallel taxiway
    const twyGeo = this.trackGeo(new THREE.PlaneGeometry(14, 412));
    twyGeo.rotateX(-Math.PI / 2);
    const taxiway = new THREE.Mesh(twyGeo, taxiAsphaltMat);
    taxiway.position.set(584, 0.02, 0);
    taxiway.receiveShadow = true;
    this.group.add(taxiway);

    const twyCenterGeo = this.trackGeo(new THREE.PlaneGeometry(0.35, 396));
    twyCenterGeo.rotateX(-Math.PI / 2);
    const twyCenter = new THREE.Mesh(twyCenterGeo, yellowPaintMat);
    twyCenter.position.set(584, 0.032, 0);
    this.group.add(twyCenter);

    // 3 Connector taxiways (North, Mid, South)
    const connGeo = this.trackGeo(new THREE.PlaneGeometry(46, 15));
    connGeo.rotateX(-Math.PI / 2);
    const connLineGeo = this.trackGeo(new THREE.PlaneGeometry(42, 0.35));
    connLineGeo.rotateX(-Math.PI / 2);
    [-168, 0, 168].forEach((cz) => {
      const conn = new THREE.Mesh(connGeo, taxiAsphaltMat);
      conn.position.set(604, 0.019, cz);
      conn.receiveShadow = true;
      this.group.add(conn);
      const cl = new THREE.Mesh(connLineGeo, yellowPaintMat);
      cl.position.set(604, 0.031, cz);
      this.group.add(cl);
    });

    // Runway edge lights (white), threshold lights (green/red), taxiway blue lights, PAPI bars
    const lightBulbGeo = this.trackGeo(new THREE.SphereGeometry(0.24, 6, 6));
    const edgeWhiteMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
    const thrGreenMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    const endRedMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const twyBlueMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));

    for (let z = -206; z <= 206; z += 24) {
      [-15.2, 15.2].forEach((ox) => {
        const l = new THREE.Mesh(lightBulbGeo, edgeWhiteMat);
        l.position.set(AIRPORT_BOUNDS.runwayX + ox, 0.32, z);
        this.group.add(l);
      });
    }
    for (let x = AIRPORT_BOUNDS.runwayX - 12; x <= AIRPORT_BOUNDS.runwayX + 12; x += 4) {
      const ng = new THREE.Mesh(lightBulbGeo, thrGreenMat);
      ng.position.set(x, 0.34, -212.5);
      this.group.add(ng);
      const sr = new THREE.Mesh(lightBulbGeo, endRedMat);
      sr.position.set(x, 0.34, 212.5);
      this.group.add(sr);
    }
    for (let z = -196; z <= 196; z += 28) {
      const bl = new THREE.Mesh(lightBulbGeo, twyBlueMat);
      bl.position.set(576.2, 0.28, z);
      this.group.add(bl);
    }
    // PAPI 4-light glideslope indicator beside Threshold 36
    [endRedMat, endRedMat, edgeWhiteMat, edgeWhiteMat].forEach((pMat, idx) => {
      const papi = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.85, 0.45, 0.55)), pMat);
      papi.position.set(AIRPORT_BOUNDS.runwayX - 18.5 - idx * 2.1, 0.45, 165);
      this.group.add(papi);
    });

    // ICAO Guidance Signs
    this.addAirportSign(596, -158, 'RWY 18-36', '#b91c1c', '#ffffff', maxAniso);
    this.addAirportSign(596, 12, 'A  RWY 18-36', '#eab308', '#111827', maxAniso);
    this.addAirportSign(564, 78, 'GA / HANGAR 1-2', '#eab308', '#111827', maxAniso);

    // 5. MODERN WALKABLE TERMINAL BUILDING (x = 446..478, z = -52..52)
    this.buildTerminalBuilding(
      colliders,
      maxAniso,
      mats,
      wallWhiteMat,
      darkRoofMat,
      steelMat,
      terminalGlassMat,
      castSh,
    );

    // 6. ATC CONTROL TOWER (x = 468, z = -76)
    this.buildControlTower(colliders, wallWhiteMat, darkRoofMat, steelMat, terminalGlassMat, castSh);

    // 7. TWO OPEN PRIVATE AIRCRAFT HANGARS (South Apron)
    this.buildHangar(486, 96, 'HANGAR 01', 'PRIVATE · SV-172 SKYBIRD', colliders, maxAniso, hangarWallMat, darkRoofMat, steelMat, yellowPaintMat, castSh);
    this.buildHangar(486, 126, 'HANGAR 02', 'OPEN PARKING BAY', colliders, maxAniso, hangarWallMat, darkRoofMat, steelMat, yellowPaintMat, castSh);

    // 8. FUEL FARM (x = 486, z = -126) & FIRE RESCUE STATION (x = 526, z = -148)
    this.buildFuelFarm(486, -126, colliders, mats, steelMat, redPaintMat, castSh);
    this.buildFireStation(526, -148, colliders, wallWhiteMat, redPaintMat, darkRoofMat, castSh);

    // 9. LIVE ANIMATED WINDSOCK
    this.buildWindsock(604, -44, steelMat);

    // 10. PERIMETER SECURITY FENCING (subtle spaced posts + rail along north/south/east airport edge)
    this.buildPerimeterFence(steelMat);

    // 11. AIRPORT SERVICE VEHICLES
    const tugRes = createAirportServiceVehicle(mats, 'tug');
    this.serviceDisposables.push(tugRes.disposables);
    this.patrollingTug = tugRes.group;
    this.patrollingTug.position.set(492, 0, -40);
    this.group.add(this.patrollingTug);

    const fuelRes = createAirportServiceVehicle(mats, 'fuel');
    this.serviceDisposables.push(fuelRes.disposables);
    fuelRes.group.position.set(512, 0, -34);
    fuelRes.group.rotation.y = Math.PI * 0.35;
    this.group.add(fuelRes.group);
    this.serviceGroups.push(fuelRes.group);
    this.addCollider(colliders, 512, -34, 4.5, 6.5, 3.0);

    const fireRes = createAirportServiceVehicle(mats, 'fire');
    this.serviceDisposables.push(fireRes.disposables);
    fireRes.group.position.set(526, 0, -135);
    fireRes.group.rotation.y = Math.PI;
    this.group.add(fireRes.group);
    this.serviceGroups.push(fireRes.group);
    this.addCollider(colliders, 526, -135, 3.0, 7.2, 3.0);

    const fmRes = createAirportServiceVehicle(mats, 'followme');
    this.serviceDisposables.push(fmRes.disposables);
    fmRes.group.position.set(542, 0, 76);
    fmRes.group.rotation.y = Math.PI * 0.5;
    this.group.add(fmRes.group);
    this.serviceGroups.push(fmRes.group);
    this.addCollider(colliders, 542, 76, 4.2, 2.0, 2.2);

    // 12. SCENERY-ONLY COMMERCIAL PASSENGER AIRLINERS (NOT FLYABLE)
    const jet1 = createCommercialAirlinerModel(
      mats,
      maxAniso,
      { primaryHex: '#f4f7fa', stripeHex: '#047857', tailColor: 0x065f46 },
      true,
    );
    jet1.root.position.set(526, 0, -20);
    jet1.root.rotation.y = Math.PI * 0.5;
    this.group.add(jet1.root);
    this.airliners.push(jet1);
    this.addCollider(colliders, 526, -20, 26, 16, 8);

    const jet2 = createCommercialAirlinerModel(
      mats,
      maxAniso,
      { primaryHex: '#f8fafc', stripeHex: '#b91c1c', tailColor: 0x991b1b },
      true,
    );
    jet2.root.position.set(528, 0, 34);
    jet2.root.rotation.y = Math.PI * 0.5;
    this.group.add(jet2.root);
    this.airliners.push(jet2);
    this.addCollider(colliders, 528, 34, 26, 16, 8);

    // Distant scenic overhead flyby commercial airliner (loops high above airport; no shadow casting needed at 112m)
    const flyby = createCommercialAirlinerModel(
      mats,
      maxAniso,
      { primaryHex: '#f1f5f9', stripeHex: '#0284c7', tailColor: 0x0c4a6e },
      false,
    );
    flyby.root.scale.setScalar(0.95);
    flyby.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.castShadow = false;
    });
    this.group.add(flyby.root);
    this.flybyJet = flyby;
    this.airliners.push(flyby);

    // 13. THREE FLYABLE PRIVATE AIRCRAFT (fictional in-game interactions)
    for (const spec of PRIVATE_SPECS) {
      const rig = createPrivatePlaneModel(mats, spec);
      this.group.add(rig.root);
      const interactable: InteractableTarget = {
        id: `aircraft_${spec.id}`,
        type: 'aircraft',
        aircraftId: spec.id,
        labelBn: `${spec.callsign} (${spec.modelName})`,
        labelEn: `Fly ${spec.callsign} · ${spec.modelName}`,
        promptText: `Board ${spec.callsign}`,
        position: new THREE.Vector3(spec.homeX, 1.2, spec.homeZ),
        radius: 6.2,
      };
      interactables.push(interactable);
      this.aircraft.push({
        rig,
        interactable,
        x: spec.homeX,
        y: 0,
        z: spec.homeZ,
        yaw: spec.homeYaw,
        pitch: 0,
        roll: 0,
        speed: 0,
        throttle: 0,
        grounded: true,
        gearDown: true,
        gearProgress: 1,
      });
    }

    // 14. LIGHTWEIGHT ANIMATED AIRPORT NPCS (staff, marshallers, security, travelers)
    this.spawnAirportNpcs(mats);

    // 15. WORLD MAP LANDMARKS & ZONE
    landmarks.push(
      {
        id: 'cumilla_airport',
        nameBn: 'কুমিল্লা বিমানবন্দর',
        nameEn: 'Cumilla Regional Airport',
        x: 462,
        z: 0,
        category: 'airport',
      },
      {
        id: 'airport_hangar',
        nameBn: 'প্রাইভেট হ্যাঙ্গার ও বিমান',
        nameEn: 'Private Aircraft Hangars',
        x: 492,
        z: 102,
        category: 'parking',
      },
    );
    zones.push({
      id: 'regional_airport',
      nameBn: 'কুমিল্লা বিমানবন্দর',
      nameEn: 'Regional Airport · VGCB',
      centerX: AIRPORT_BOUNDS.centerX,
      centerZ: AIRPORT_BOUNDS.centerZ,
      radius: 158,
      ambience: 'highway',
    });

    // 16. MERGE STATIC AIRPORT GEOMETRY (~200+ draw calls -> ~14) & FREEZE STATIC MATRICES
    const dynamicExclude = new Set<THREE.Object3D>();
    const excludeSubtree = (obj: THREE.Object3D | null) => {
      if (!obj) return;
      obj.traverse((child) => dynamicExclude.add(child));
    };
    excludeSubtree(this.radarDish);
    excludeSubtree(this.towerBeaconMesh);
    excludeSubtree(this.windsockPivot);
    excludeSubtree(this.baggageCarousel);
    excludeSubtree(this.patrollingTug);
    for (const sg of this.serviceGroups) excludeSubtree(sg);
    for (const jet of this.airliners) excludeSubtree(jet.root);
    for (const ac of this.aircraft) excludeSubtree(ac.rig.root);
    for (const npc of this.npcs) excludeSubtree(npc.group);

    const merged = mergeStaticGroupMeshes(this.group, {
      exclude: Array.from(dynamicExclude),
      disposeSourceGeometries: false,
    });
    for (const m of merged) {
      this.mergedGeos.push(m.geometry);
    }
    this.group.updateMatrixWorld(true);
    const freezeStatic = (node: THREE.Object3D) => {
      if (dynamicExclude.has(node)) return;
      if (node instanceof THREE.Mesh) {
        node.matrixAutoUpdate = false;
        node.updateMatrix();
      }
      for (let i = 0; i < node.children.length; i++) {
        freezeStatic(node.children[i]);
      }
    };
    freezeStatic(this.group);
  }

  private buildSimpleParkedCar(colorHex: number, mats: MaterialLibrary): THREE.Group {
    const g = new THREE.Group();
    const paint = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.24, metalness: 0.35, clearcoat: 0.9 }),
    );
    const glass = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0x0f2537, roughness: 0.08, clearcoat: 1.0 }),
    );
    const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.76, 0.68, 4.15)), paint);
    body.position.y = 0.64;
    body.castShadow = true;
    g.add(body);
    const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.56, 0.56, 2.0)), glass);
    cabin.position.set(0, 1.24, -0.15);
    g.add(cabin);
    const wheelGeo = this.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 10));
    wheelGeo.rotateZ(Math.PI / 2);
    [-0.86, 0.86].forEach((wx) => {
      [1.26, -1.26].forEach((wz) => {
        const w = new THREE.Mesh(wheelGeo, mats.rubberTire);
        w.position.set(wx, 0.32, wz);
        g.add(w);
      });
    });
    return g;
  }

  private addAirportSign(
    x: number,
    z: number,
    text: string,
    bg: string,
    fg: string,
    maxAniso: number,
  ): void {
    const tex = this.trackTex(createTaxiwaySignTexture(maxAniso, bg, fg, text));
    const mat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: tex }),
    );
    const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.4, 1.05, 0.35)), mat);
    box.position.set(x, 0.9, z);
    box.rotation.y = Math.PI * 0.5;
    this.group.add(box);
  }

  private buildTerminalBuilding(
    colliders: BoxCollider[],
    maxAniso: number,
    mats: MaterialLibrary,
    wallWhiteMat: THREE.Material,
    darkRoofMat: THREE.Material,
    steelMat: THREE.Material,
    glassMat: THREE.Material,
    castSh: boolean,
  ): void {
    const cx = 462;
    const w = 32; // x: 446..478
    const len = 100; // z: -50..50
    const h = 11.2;

    // Polished terminal interior floor slab
    const floorGeo = this.trackGeo(new THREE.BoxGeometry(w, 0.14, len));
    const floor = new THREE.Mesh(floorGeo, mats.mosaicTile);
    floor.position.set(cx, 0.07, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Sweeping cantilevered canopy roof (overhangs both drop-off & apron)
    const roofGeo = this.trackGeo(new THREE.BoxGeometry(w + 18, 1.15, len + 10));
    const roof = new THREE.Mesh(roofGeo, darkRoofMat);
    roof.position.set(cx, h, 0);
    roof.castShadow = castSh;
    this.group.add(roof);

    // Accent sky-blue fascia trim
    const trimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.35 }));
    const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 18.4, 0.36, len + 10.4)), trimMat);
    trim.position.set(cx, h - 0.55, 0);
    this.group.add(trim);

    // Illuminated main sign on West drop-off fascia
    const mainTex = this.trackTex(
      createTerminalSignTexture(maxAniso, 'CUMILLA AIRPORT · TERMINALS', 'কুমিল্লা বিমানবন্দর · অভ্যন্তরীণ'),
    );
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: mainTex, roughness: 0.3, emissive: 0x0b253c, emissiveMap: mainTex, emissiveIntensity: 0.4 }),
    );
    const mainSign = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.4, 2.4, 26)), signMat);
    mainSign.position.set(cx - (w + 18) / 2 - 0.2, h + 1.4, 0);
    this.group.add(mainSign);

    // Exterior architectural steel support columns along canopy overhangs
    const colGeo = this.trackGeo(new THREE.CylinderGeometry(0.32, 0.42, h - 0.4, 8));
    for (let z = -44; z <= 44; z += 22) {
      [-21, 21].forEach((ox) => {
        const col = new THREE.Mesh(colGeo, steelMat);
        col.position.set(cx + ox, (h - 0.4) / 2, z);
        col.castShadow = castSh;
        this.group.add(col);
      });
    }

    // North & South end walls (solid)
    const endWallGeo = this.trackGeo(new THREE.BoxGeometry(w, h - 0.5, 0.8));
    [-50, 50].forEach((ez) => {
      const ew = new THREE.Mesh(endWallGeo, wallWhiteMat);
      ew.position.set(cx, (h - 0.5) / 2, ez);
      ew.castShadow = castSh;
      ew.receiveShadow = true;
      this.group.add(ew);
      this.addCollider(colliders, cx, ez, w, 1.0, h);
    });

    // West & East glass curtain walls with wide open walkable central entrances (z = -12..12 open!)
    const segLen = 38;
    const glassWallGeo = this.trackGeo(new THREE.BoxGeometry(0.35, h - 0.8, segLen));
    [-31, 31].forEach((sz) => {
      [cx - w / 2, cx + w / 2].forEach((wx) => {
        const gw = new THREE.Mesh(glassWallGeo, glassMat);
        gw.position.set(wx, (h - 0.8) / 2, sz);
        this.group.add(gw);
        this.addCollider(colliders, wx, sz, 0.8, segLen, h);
      });
    });

    // Interior check-in counters (left side of hall)
    const counterMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
    const screenMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    [-26, -18, -10].forEach((cz) => {
      const c = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 1.15, 5.2)), counterMat);
      c.position.set(cx + 8, 0.62, cz);
      c.castShadow = castSh;
      this.group.add(c);
      const top = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.4, 0.12, 5.4)), wallWhiteMat);
      top.position.set(cx + 8, 1.24, cz);
      this.group.add(top);
      const mon = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.1, 0.55, 0.8)), screenMat);
      mon.position.set(cx + 7.4, 1.65, cz);
      this.group.add(mon);
      this.addCollider(colliders, cx + 8, cz, 2.3, 5.2, 2);
    });

    // Hanging glowing Departure/Arrival FIDS Board
    const fidsTex = this.trackTex(createDepartureBoardTexture(maxAniso));
    const fidsMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: fidsTex }),
    );
    const fids = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.35, 3.2, 7.6)), fidsMat);
    fids.position.set(cx + 2, 6.2, 0);
    this.group.add(fids);

    // Waiting lounge bench rows
    const benchMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 }));
    [-24, -14, 18, 28].forEach((bz) => {
      const b = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.1, 0.55, 5.4)), benchMat);
      b.position.set(cx - 6, 0.42, bz);
      this.group.add(b);
      this.addCollider(colliders, cx - 6, bz, 1.2, 5.4, 1.2);
    });

    // Baggage claim carousel (south wing)
    const carousel = new THREE.Group();
    carousel.position.set(cx + 4, 0.55, 28);
    const belt = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(4.2, 0.65, 10, 24)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 })),
    );
    belt.rotation.x = Math.PI / 2;
    carousel.add(belt);
    const bagCols = [0xdc2626, 0x0284c7, 0xd97706, 0x059669];
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const bag = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.85, 0.52, 0.62)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: bagCols[i], roughness: 0.65 })),
      );
      bag.position.set(Math.cos(ang) * 4.2, 0.62, Math.sin(ang) * 4.2);
      bag.rotation.y = ang;
      carousel.add(bag);
    }
    this.group.add(carousel);
    this.baggageCarousel = carousel;
  }

  private buildControlTower(
    colliders: BoxCollider[],
    wallWhiteMat: THREE.Material,
    darkRoofMat: THREE.Material,
    steelMat: THREE.Material,
    glassMat: THREE.Material,
    castSh: boolean,
  ): void {
    const tx = 468;
    const tz = -76;
    const base = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(12, 4.5, 12)), wallWhiteMat);
    base.position.set(tx, 2.25, tz);
    base.castShadow = castSh;
    this.group.add(base);
    this.addCollider(colliders, tx, tz, 12, 12, 5);

    const shaft = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(2.6, 3.6, 21, 8)), wallWhiteMat);
    shaft.position.set(tx, 14.5, tz);
    shaft.castShadow = castSh;
    this.group.add(shaft);

    // Observation cab
    const cabFloor = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(5.6, 3.6, 1.8, 8)), darkRoofMat);
    cabFloor.position.set(tx, 25.4, tz);
    this.group.add(cabFloor);

    const cabGlass = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(6.1, 5.2, 3.6, 8)), glassMat);
    cabGlass.position.set(tx, 28.0, tz);
    this.group.add(cabGlass);

    const cabRoof = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(6.6, 6.2, 0.9, 8)), darkRoofMat);
    cabRoof.position.set(tx, 30.2, tz);
    cabRoof.castShadow = castSh;
    this.group.add(cabRoof);

    // Rotating radar dish + blinking red obstruction beacon
    const radar = new THREE.Group();
    radar.position.set(tx, 32.1, tz);
    const mast = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 2.6, 6)), steelMat);
    mast.position.y = -0.6;
    radar.add(mast);
    const dish = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.8, 0.9, 0.35)), wallWhiteMat);
    dish.position.y = 0.85;
    radar.add(dish);
    this.group.add(radar);
    this.radarDish = radar;

    const beaconMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    const beacon = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.32, 8, 8)), beaconMat);
    beacon.position.set(tx, 34.0, tz);
    this.group.add(beacon);
    this.towerBeaconMesh = beacon;
    this.towerBeaconMat = beaconMat;
  }

  private buildHangar(
    cx: number,
    cz: number,
    title: string,
    sub: string,
    colliders: BoxCollider[],
    maxAniso: number,
    wallMat: THREE.Material,
    roofMat: THREE.Material,
    steelMat: THREE.Material,
    yellowMat: THREE.Material,
    castSh: boolean,
  ): void {
    const w = 18;
    const d = 20;
    const h = 7.4;

    // Concrete floor
    const floor = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(w, d)), steelMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.03, cz);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Center yellow parking guide stripe inside hangar
    const guide = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(w - 2, 0.32)), yellowMat);
    guide.rotation.x = -Math.PI / 2;
    guide.position.set(cx, 0.045, cz);
    this.group.add(guide);

    // Back (West), North, South walls (East side wide OPEN for taxiing aircraft in/out!)
    const backWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, h, d)), wallMat);
    backWall.position.set(cx - w / 2, h / 2, cz);
    backWall.castShadow = castSh;
    this.group.add(backWall);
    this.addCollider(colliders, cx - w / 2, cz, 0.8, d, h);

    [-d / 2, d / 2].forEach((oz) => {
      const sideWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, h, 0.6)), wallMat);
      sideWall.position.set(cx, h / 2, cz + oz);
      sideWall.castShadow = castSh;
      this.group.add(sideWall);
      this.addCollider(colliders, cx, cz + oz, w, 0.8, h);
    });

    // Roof + fascia sign above open bay
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 1.2, 0.8, d + 1.2)), roofMat);
    roof.position.set(cx, h + 0.3, cz);
    roof.castShadow = castSh;
    this.group.add(roof);

    const signTex = this.trackTex(createHangarSignTexture(maxAniso, title, sub));
    const signMat = this.trackMat(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }));
    const sign = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.35, 1.85, 8.8)), signMat);
    sign.position.set(cx + w / 2 + 0.3, h - 0.15, cz);
    this.group.add(sign);
  }

  private buildFuelFarm(
    cx: number,
    cz: number,
    colliders: BoxCollider[],
    mats: MaterialLibrary,
    steelMat: THREE.Material,
    redMat: THREE.Material,
    castSh: boolean,
  ): void {
    const tankGeo = this.trackGeo(new THREE.CylinderGeometry(2.1, 2.1, 10.5, 16));
    tankGeo.rotateZ(Math.PI / 2);
    const whiteTankMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.3, clearcoat: 0.5 }),
    );
    [-3.4, 3.4].forEach((oz) => {
      const tank = new THREE.Mesh(tankGeo, whiteTankMat);
      tank.position.set(cx, 2.5, cz + oz);
      tank.castShadow = castSh;
      this.group.add(tank);
      const band = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.8, 4.35, 4.35)), redMat);
      band.position.set(cx, 2.5, cz + oz);
      this.group.add(band);
      const saddle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(8.5, 0.85, 2.6)), mats.concreteWall);
      saddle.position.set(cx, 0.42, cz + oz);
      this.group.add(saddle);
    });
    const fence = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(13.5, 1.4, 0.25)), steelMat);
    fence.position.set(cx, 0.7, cz + 7.5);
    this.group.add(fence);
    this.addCollider(colliders, cx, cz, 13, 14, 5);
  }

  private buildFireStation(
    cx: number,
    cz: number,
    colliders: BoxCollider[],
    wallMat: THREE.Material,
    redMat: THREE.Material,
    roofMat: THREE.Material,
    castSh: boolean,
  ): void {
    const building = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(18, 6.2, 11)), wallMat);
    building.position.set(cx, 3.1, cz);
    building.castShadow = castSh;
    this.group.add(building);
    const band = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(18.2, 1.1, 11.2)), redMat);
    band.position.set(cx, 5.4, cz);
    this.group.add(band);
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(19.0, 0.55, 12.0)), roofMat);
    roof.position.set(cx, 6.45, cz);
    this.group.add(roof);
    this.addCollider(colliders, cx, cz, 18.2, 11.2, 7);
  }

  private buildWindsock(x: number, z: number, steelMat: THREE.Material): void {
    const mast = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 8)), steelMat);
    mast.position.set(x, 3.6, z);
    this.group.add(mast);

    const pivot = new THREE.Group();
    pivot.position.set(x, 7.1, z);
    const orangeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.7, side: THREE.DoubleSide }));
    const whiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7, side: THREE.DoubleSide }));
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.32 - i * 0.04, 0.36 - i * 0.04, 0.75, 10, 1, true)),
        i % 2 === 0 ? orangeMat : whiteMat,
      );
      seg.rotation.z = Math.PI / 2 - 0.16;
      seg.position.set(0.42 + i * 0.72, -0.08 * i, 0);
      pivot.add(seg);
    }
    this.group.add(pivot);
    this.windsockPivot = pivot;
  }

  private buildPerimeterFence(steelMat: THREE.Material): void {
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 2.6, 0.22));
    const railHGeo = this.trackGeo(new THREE.BoxGeometry(0.1, 0.1, 16));
    const railXGeo = this.trackGeo(new THREE.BoxGeometry(16, 0.1, 0.1));

    // East perimeter behind runway (x = 668)
    for (let z = -224; z <= 224; z += 16) {
      const p = new THREE.Mesh(postGeo, steelMat);
      p.position.set(668, 1.3, z);
      this.group.add(p);
      if (z < 224) {
        const r = new THREE.Mesh(railHGeo, steelMat);
        r.position.set(668, 2.1, z + 8);
        this.group.add(r);
      }
    }
    // North & South boundaries
    [-228, 228].forEach((fz) => {
      for (let x = 440; x <= 664; x += 16) {
        const p = new THREE.Mesh(postGeo, steelMat);
        p.position.set(x, 1.3, fz);
        this.group.add(p);
        if (x < 664) {
          const r = new THREE.Mesh(railXGeo, steelMat);
          r.position.set(x + 8, 2.1, fz);
          this.group.add(r);
        }
      }
    });
  }

  private spawnAirportNpcs(mats: MaterialLibrary): void {
    const configs: {
      x: number;
      z: number;
      yaw: number;
      role: AirportNpc['role'];
      shirt: number;
      pants: number;
      patrolX?: number;
      patrolZ?: number;
      patrolSpeed?: number;
    }[] = [
      // Marshallers waving wands near Airliner Gate 1 & GA ramp
      { x: 544, z: -20, yaw: -Math.PI / 2, role: 'marshaller', shirt: 0xa3e635, pants: 0x1e293b },
      { x: 544, z: 92, yaw: -Math.PI / 2, role: 'marshaller', shirt: 0xa3e635, pants: 0x1e293b },
      // Security personnel
      { x: 440, z: -10, yaw: -Math.PI / 2, role: 'security', shirt: 0x1e3a8a, pants: 0x0f172a },
      { x: 414, z: -6, yaw: -Math.PI / 2, role: 'security', shirt: 0x1e3a8a, pants: 0x0f172a },
      // Travelers walking inside/around terminal
      { x: 454, z: -20, yaw: 0, role: 'traveler', shirt: 0x0284c7, pants: 0x334155, patrolX: 0, patrolZ: 18, patrolSpeed: 1.2 },
      { x: 468, z: 12, yaw: Math.PI, role: 'traveler', shirt: 0xb91c1c, pants: 0x1f2937, patrolX: 0, patrolZ: -16, patrolSpeed: 1.1 },
      { x: 438, z: 16, yaw: Math.PI, role: 'traveler', shirt: 0x0f766e, pants: 0x374151, patrolX: 0, patrolZ: -20, patrolSpeed: 1.0 },
      { x: 458, z: 32, yaw: 0.4, role: 'traveler', shirt: 0xd97706, pants: 0x1e293b, patrolX: 4, patrolZ: -10, patrolSpeed: 0.9 },
      // Ground worker near Hangar 01
      { x: 502, z: 108, yaw: Math.PI * 0.8, role: 'worker', shirt: 0xf97316, pants: 0x334155 },
    ];

    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.18, 8, 8));
    const torsoGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.56, 0.24));
    const limbGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.56, 0.14));
    const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9c6b49, roughness: 0.78 }));
    const wandMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xff5a1f }));

    configs.forEach((cfg, idx) => {
      const g = new THREE.Group();
      const shirtMat = this.trackMat(new THREE.MeshStandardMaterial({ color: cfg.shirt, roughness: 0.72 }));
      const pantsMat = this.trackMat(new THREE.MeshStandardMaterial({ color: cfg.pants, roughness: 0.8 }));

      const torso = new THREE.Mesh(torsoGeo, shirtMat);
      torso.position.y = 1.15;
      torso.castShadow = true;
      g.add(torso);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.62;
      g.add(head);

      const leftArm = new THREE.Mesh(limbGeo, shirtMat);
      leftArm.position.set(-0.29, 1.15, 0);
      g.add(leftArm);
      const rightArm = new THREE.Mesh(limbGeo, shirtMat);
      rightArm.position.set(0.29, 1.15, 0);
      g.add(rightArm);

      if (cfg.role === 'marshaller') {
        const wandGeo = this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6));
        const lw = new THREE.Mesh(wandGeo, wandMat);
        lw.position.y = -0.35;
        leftArm.add(lw);
        const rw = new THREE.Mesh(wandGeo, wandMat);
        rw.position.y = -0.35;
        rightArm.add(rw);
      } else if (cfg.role === 'traveler') {
        const bag = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.32, 0.44, 0.2)),
          this.trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 })),
        );
        bag.position.set(0.45, 0.28, -0.15);
        g.add(bag);
      }

      const leftLeg = new THREE.Mesh(limbGeo, pantsMat);
      leftLeg.position.set(-0.12, 0.56, 0);
      g.add(leftLeg);
      const rightLeg = new THREE.Mesh(limbGeo, pantsMat);
      rightLeg.position.set(0.12, 0.56, 0);
      g.add(rightLeg);

      // Suppress unused param warning while honoring shared material library
      void mats;

      g.position.set(cfg.x, 0, cfg.z);
      g.rotation.y = cfg.yaw;
      this.group.add(g);

      this.npcs.push({
        group: g,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        role: cfg.role,
        phase: idx * 1.1,
        baseX: cfg.x,
        baseZ: cfg.z,
        patrolX: cfg.patrolX,
        patrolZ: cfg.patrolZ,
        patrolSpeed: cfg.patrolSpeed,
      });
    });
  }

  public isFlying(): boolean {
    return this.activeAircraft !== null;
  }

  public isPointInAirport(x: number, z: number): boolean {
    return (
      x >= AIRPORT_BOUNDS.minX &&
      x <= AIRPORT_BOUNDS.maxX &&
      z >= AIRPORT_BOUNDS.minZ &&
      z <= AIRPORT_BOUNDS.maxZ
    );
  }

  public boardAircraft(aircraftId: string): { ok: boolean; callsign?: string; modelName?: string } {
    const found = this.aircraft.find((a) => a.rig.spec.id === aircraftId);
    if (!found) return { ok: false };
    this.activeAircraft = found;
    this.cameraView = 'third';
    this.camInitialized = false;
    this.flightInput = { turn: 0, pitch: 0, throttleDelta: 0, brake: false };
    this.audioRef?.playAirportChime();
    return { ok: true, callsign: found.rig.spec.callsign, modelName: found.rig.spec.modelName };
  }

  public exitAircraft(): { x: number; z: number; yaw: number } | null {
    const ac = this.activeAircraft;
    if (!ac) return null;
    // Allow exiting cleanly onto the ground if low/slow; otherwise auto-settle near ground safely
    if (ac.y > 2.2) {
      return null;
    }
    ac.y = 0;
    ac.pitch = 0;
    ac.roll = 0;
    ac.speed = 0;
    ac.throttle = 0;
    ac.grounded = true;
    ac.gearDown = true;
    ac.gearProgress = 1;
    const exitX = ac.x - Math.cos(ac.yaw) * 3.8;
    const exitZ = ac.z + Math.sin(ac.yaw) * 3.8;
    const yaw = ac.yaw;
    this.activeAircraft = null;
    this.camInitialized = false;
    this.audioRef?.updateAircraftEngine(false, 0, false);
    return { x: exitX, z: exitZ, yaw };
  }

  public toggleGear(): boolean {
    if (!this.activeAircraft) return true;
    if (this.activeAircraft.grounded && this.activeAircraft.gearDown) {
      return true; // Prevent retracting gear while sitting on tarmac
    }
    this.activeAircraft.gearDown = !this.activeAircraft.gearDown;
    return this.activeAircraft.gearDown;
  }

  public toggleCameraView(): 'third' | 'cockpit' {
    this.cameraView = this.cameraView === 'third' ? 'cockpit' : 'third';
    this.camInitialized = false;
    return this.cameraView;
  }

  public setFlightInput(input: Partial<FlightInputState>): void {
    this.flightInput = { ...this.flightInput, ...input };
  }

  public getActivePosition(): { x: number; y: number; z: number; yaw: number } | null {
    if (!this.activeAircraft) return null;
    return {
      x: this.activeAircraft.x,
      y: this.activeAircraft.y,
      z: this.activeAircraft.z,
      yaw: this.activeAircraft.yaw,
    };
  }

  public getFlightHudState(): FlightHudState | null {
    const ac = this.activeAircraft;
    if (!ac) return null;
    const headingDeg = ((THREE.MathUtils.radToDeg(ac.yaw) % 360) + 360) % 360;
    return {
      active: true,
      aircraftId: ac.rig.spec.id,
      callsign: ac.rig.spec.callsign,
      modelName: ac.rig.spec.modelName,
      engineType: ac.rig.spec.kind === 'twin_low' ? 'twin' : 'single',
      airspeedKts: Math.round(Math.abs(ac.speed) * 1.94384),
      altitudeM: Math.max(0, Math.round(ac.y)),
      headingDeg: Math.round(headingDeg),
      throttlePct: Math.round(ac.throttle * 100),
      gearDown: ac.gearDown,
      grounded: ac.grounded,
      cameraView: this.cameraView,
      pitchDeg: Math.round(THREE.MathUtils.radToDeg(ac.pitch)),
      rollDeg: Math.round(THREE.MathUtils.radToDeg(ac.roll)),
      inAirportZone: this.isPointInAirport(ac.x, ac.z),
      announcement: this.activeAnnouncement,
    };
  }

  public update(
    dt: number,
    elapsed: number,
    isPlaying: boolean,
    playerPos: THREE.Vector3,
    isDrivingCar: boolean,
    viewDistance = 240,
  ): void {
    if (!this.mounted) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Distance-based LOD culling: hide ground airport geometry & actors when player is downtown
    const nearX = Math.max(AIRPORT_BOUNDS.minX - playerPos.x, 0, playerPos.x - AIRPORT_BOUNDS.maxX);
    const nearZ = Math.max(AIRPORT_BOUNDS.minZ - playerPos.z, 0, playerPos.z - AIRPORT_BOUNDS.maxZ);
    const distToAirportSq = nearX * nearX + nearZ * nearZ;
    const showCutoff = Math.max(210, viewDistance + 120);
    const shouldShowAirport = Boolean(this.activeAircraft) || distToAirportSq <= showCutoff * showCutoff;
    if (shouldShowAirport !== this.airportVisible) {
      this.airportVisible = shouldShowAirport;
      this.group.visible = shouldShowAirport;
    }

    // Scenic overhead commercial flyby airliner (wide oval loop around Cumilla sky)
    if (this.flybyJet && shouldShowAirport) {
      this.flybyAngle += safeDt * 0.068;
      const rx = 440;
      const rz = 560;
      const fx = 550 + Math.cos(this.flybyAngle) * rx;
      const fz = Math.sin(this.flybyAngle) * rz;
      const fy = 112 + Math.sin(this.flybyAngle * 2) * 16;
      const nx = 550 + Math.cos(this.flybyAngle + 0.02) * rx;
      const nz = Math.sin(this.flybyAngle + 0.02) * rz;
      this.flybyJet.root.position.set(fx, fy, fz);
      this.flybyJet.root.rotation.y = Math.atan2(nx - fx, nz - fz);
      this.flybyJet.root.rotation.z = -0.14;

      this.flybyWhooshCooldown = Math.max(0, this.flybyWhooshCooldown - safeDt);
      if (isPlaying && this.flybyWhooshCooldown <= 0 && !this.activeAircraft) {
        const dJetSq = (fx - playerPos.x) * (fx - playerPos.x) + (fz - playerPos.z) * (fz - playerPos.z);
        if (dJetSq < 235 * 235 && this.isPointInAirport(playerPos.x, playerPos.z)) {
          this.audioRef?.playDistantJetPass();
          this.flybyWhooshCooldown = 28;
        }
      }
    }

    if (!shouldShowAirport) {
      return;
    }

    // Rotate tower radar dish & pulse obstruction beacon
    if (this.radarDish) {
      this.radarDish.rotation.y += safeDt * 1.15;
    }
    if (this.towerBeaconMat) {
      const pulse = Math.sin(elapsed * 4.2) > 0.35;
      this.towerBeaconMat.color.setHex(pulse ? 0xff3b30 : 0x551111);
    }
    if (this.windsockPivot) {
      this.windsockPivot.rotation.y = 0.25 + Math.sin(elapsed * 1.9) * 0.14;
      this.windsockPivot.rotation.z = Math.sin(elapsed * 3.8) * 0.06;
    }
    if (this.baggageCarousel && distToAirportSq < 120 * 120) {
      this.baggageCarousel.rotation.y += safeDt * 0.35;
    }

    // Patrol ground baggage tug smoothly between terminal gates
    if (this.patrollingTug) {
      this.tugPhase += safeDt * 0.22;
      const z = Math.sin(this.tugPhase) * 44;
      const dir = Math.cos(this.tugPhase) >= 0 ? 0 : Math.PI;
      this.patrollingTug.position.set(492, 0, z);
      this.patrollingTug.rotation.y = dir;
    }

    // Ambient airport PA chimes & announcements when exploring the airport
    if (this.announcementTimer > 0) {
      this.announcementTimer -= safeDt;
      if (this.announcementTimer <= 0) this.activeAnnouncement = null;
    }
    const nearAirport = this.isPointInAirport(playerPos.x, playerPos.z);
    if (isPlaying && nearAirport) {
      this.paTimer -= safeDt;
      if (this.paTimer <= 0) {
        this.paTimer = 26 + Math.random() * 14;
        this.activeAnnouncement = PA_ANNOUNCEMENTS[this.paIdx % PA_ANNOUNCEMENTS.length];
        this.paIdx++;
        this.announcementTimer = 5.5;
        if (!isDrivingCar) {
          this.audioRef?.playAirportChime();
        }
      }
    }

    // Animate airport NPCs cleanly (skip limb trigonometry past 115m for mobile CPU savings)
    const animateNpcs = distToAirportSq < 115 * 115;
    if (animateNpcs) {
      for (let i = 0; i < this.npcs.length; i++) {
        const npc = this.npcs[i];
        const t = elapsed * 2.4 + npc.phase;
        if (npc.role === 'marshaller') {
          npc.leftArm.rotation.z = 2.1 + Math.sin(t * 2.2) * 0.45;
          npc.rightArm.rotation.z = -2.1 - Math.sin(t * 2.2) * 0.45;
        } else if (npc.role === 'traveler' && npc.patrolSpeed && (npc.patrolX || npc.patrolZ)) {
          const p = Math.sin(elapsed * 0.35 * npc.patrolSpeed + npc.phase);
          const dp = Math.cos(elapsed * 0.35 * npc.patrolSpeed + npc.phase);
          const px = npc.baseX + (npc.patrolX ?? 0) * p;
          const pz = npc.baseZ + (npc.patrolZ ?? 0) * p;
          npc.group.position.set(px, 0, pz);
          npc.group.rotation.y = Math.atan2((npc.patrolX ?? 0) * dp, (npc.patrolZ ?? 0) * dp);
          const stride = Math.sin(t * 1.45) * 0.42;
          npc.leftLeg.rotation.x = stride;
          npc.rightLeg.rotation.x = -stride;
          npc.leftArm.rotation.x = -stride * 0.55;
        } else {
          npc.leftArm.rotation.x = Math.sin(t * 0.4) * 0.08;
          npc.rightArm.rotation.x = -Math.sin(t * 0.4) * 0.08;
        }
      }
    }

    // Update all private aircraft visuals & active flight physics
    const strobeOn = Math.sin(elapsed * 6.8) > 0.86;
    const beaconOn = Math.sin(elapsed * 4.4) > 0.55;

    for (let i = 0; i < this.aircraft.length; i++) {
      const ac = this.aircraft[i];
      const isPlayerAc = ac === this.activeAircraft;

      if (isPlayerAc && isPlaying) {
        this.stepFlightPhysics(ac, safeDt);
        this.audioRef?.updateAircraftEngine(
          true,
          ac.throttle,
          ac.rig.spec.kind === 'twin_low',
        );
      } else {
        ac.throttle = Math.max(0, ac.throttle - safeDt * 0.8);
        ac.speed = Math.max(0, ac.speed - safeDt * 6);
      }

      // Spin propellers & crossfade motion-blur disc
      const rpmSpeed = isPlayerAc ? 8 + ac.throttle * 52 : 0.4;
      for (const pg of ac.rig.propGroups) {
        pg.rotation.z += safeDt * rpmSpeed;
      }
      const blurOpacity = isPlayerAc ? THREE.MathUtils.clamp((ac.throttle - 0.15) * 1.15, 0, 0.85) : 0;
      for (const disc of ac.rig.propBlurDiscs) {
        (disc.material as THREE.MeshBasicMaterial).opacity = blurOpacity;
      }

      // Animate landing gear retraction smoothly
      const targetGear = ac.gearDown ? 1 : 0;
      ac.gearProgress += (targetGear - ac.gearProgress) * Math.min(1, safeDt * 2.8);
      for (const gp of ac.rig.gearPivots) {
        const angle = (1 - ac.gearProgress) * gp.retractAngle;
        if (gp.retractAxis === 'x') gp.pivot.rotation.x = angle;
        else gp.pivot.rotation.z = angle;
      }

      // Strobe & anti-collision beacon
      for (const sm of ac.rig.strobeMats) {
        sm.color.setHex(strobeOn ? 0xffffff : 0x2a2f36);
      }
      ac.rig.beaconMat.color.setHex(beaconOn ? 0xff3b1f : 0x55120c);

      // Apply transform
      ac.rig.root.position.set(ac.x, ac.y, ac.z);
      ac.rig.root.rotation.y = ac.yaw;
      ac.rig.visual.rotation.x = -ac.pitch;
      ac.rig.visual.rotation.z = -ac.roll;

      // Ground contact shadow stays glued to y = 0.05 directly underneath plane
      ac.rig.shadowMesh.position.y = -ac.y + 0.055;
      const shFade = THREE.MathUtils.clamp(1 - ac.y / 65, 0, 1);
      ac.rig.shadowMat.opacity = 0.56 * shFade;
      const shScale = 1 + Math.min(1.6, ac.y * 0.018);
      ac.rig.shadowMesh.scale.setScalar(shScale);

      // Update live interactable position so player can always re-board after parking
      ac.interactable.position.set(ac.x, Math.max(0, ac.y) + 1.2, ac.z);
    }
  }

  private stepFlightPhysics(ac: AircraftInstance, dt: number): void {
    const inp = this.flightInput;

    // Throttle control (slider overrides delta)
    if (typeof inp.throttleTarget === 'number') {
      ac.throttle = THREE.MathUtils.clamp(inp.throttleTarget, 0, 1);
    } else if (inp.throttleDelta !== 0) {
      ac.throttle = THREE.MathUtils.clamp(ac.throttle + inp.throttleDelta * dt * 0.55, 0, 1);
    }

    const dragFactor = ac.gearDown ? 0.014 : 0.0085;
    const thrustAccel = ac.throttle * (ac.rig.spec.kind === 'twin_low' ? 16.5 : 13.0);
    const brakeDecel = inp.brake ? (ac.grounded ? 20.0 : 5.5) : 0;

    // Slight gravity speed coupling while pitched
    const pitchSpeedDelta = -Math.sin(ac.pitch) * 8.5;
    const targetMax = ac.rig.maxSpeed;
    ac.speed += (thrustAccel + pitchSpeedDelta - brakeDecel - ac.speed * dragFactor) * dt;
    if (ac.grounded && ac.throttle < 0.04 && !inp.brake) {
      ac.speed *= Math.max(0, 1 - dt * 0.65);
    }
    ac.speed = THREE.MathUtils.clamp(ac.speed, 0, targetMax);

    if (ac.grounded) {
      // Ground taxi steering
      const steerRate = THREE.MathUtils.clamp(ac.speed / 8, 0, 1) * 1.15;
      ac.yaw -= inp.turn * steerRate * dt;
      ac.roll *= Math.max(0, 1 - dt * 6);

      // Rotate for takeoff once above takeoff speed
      if (ac.speed >= ac.rig.takeoffSpeed) {
        const pitchGoal = inp.pitch > 0 ? inp.pitch * 0.28 : ac.speed > ac.rig.takeoffSpeed * 1.2 ? 0.14 : 0;
        ac.pitch += (pitchGoal - ac.pitch) * Math.min(1, dt * 3.8);
        if (ac.pitch > 0.08) {
          ac.grounded = false;
        }
      } else {
        ac.pitch *= Math.max(0, 1 - dt * 5);
      }
    } else {
      // Smooth airborne banking turn + pitch climb/dive with gentle auto-leveling
      const targetRoll = THREE.MathUtils.clamp(inp.turn * 0.66, -0.66, 0.66);
      ac.roll += (targetRoll - ac.roll) * Math.min(1, dt * 4.5);
      ac.yaw -= Math.sin(ac.roll) * 1.05 * dt;

      const targetPitch = inp.pitch !== 0 ? THREE.MathUtils.clamp(inp.pitch * 0.42, -0.38, 0.42) : 0;
      ac.pitch += (targetPitch - ac.pitch) * Math.min(1, dt * 3.2);

      // Gentle stall cushion when low throttle
      const liftRatio = THREE.MathUtils.clamp(ac.speed / ac.rig.takeoffSpeed, 0.35, 1.3);
      const climbVy = Math.sin(ac.pitch) * ac.speed * 0.72 + (liftRatio < 0.72 ? -3.4 : 0);
      ac.y += climbVy * dt;

      // Soft ceiling
      if (ac.y > 175) {
        ac.y = 175;
        if (ac.pitch > 0) ac.pitch *= 0.85;
      }

      // Smooth touchdown onto runway / apron / level outskirts
      if (ac.y <= 0) {
        ac.y = 0;
        ac.grounded = true;
        ac.gearDown = true;
        ac.pitch *= 0.2;
        ac.roll *= 0.2;
      }
    }

    // Horizontal motion along aircraft nose (+Z local forward)
    const horizSpeed = ac.grounded ? ac.speed : Math.cos(ac.pitch) * ac.speed;
    ac.x += Math.sin(ac.yaw) * horizSpeed * dt;
    ac.z += Math.cos(ac.yaw) * horizSpeed * dt;

    // Gentle sky arena boundary so players never fly off terrain edge
    const minX = -460;
    const maxX = 820;
    const minZ = -480;
    const maxZ = 480;
    if (ac.x < minX) { ac.x = minX; ac.yaw = Math.PI * 0.5; }
    if (ac.x > maxX) { ac.x = maxX; ac.yaw = -Math.PI * 0.5; }
    if (ac.z < minZ) { ac.z = minZ; ac.yaw = 0; }
    if (ac.z > maxZ) { ac.z = maxZ; ac.yaw = Math.PI; }
  }

  public applyFlightCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    const ac = this.activeAircraft;
    if (!ac) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    if (this.cameraView === 'cockpit') {
      _eulerTmp.set(-ac.pitch, ac.yaw, -ac.roll, 'YXZ');
      _planeQuat.setFromEuler(_eulerTmp);
      _camPosTmp.copy(ac.rig.cockpitEyeLocal).applyQuaternion(_planeQuat).add(ac.rig.root.position);
      _camLookTmp.copy(ac.rig.cockpitLookLocal).applyQuaternion(_planeQuat).add(ac.rig.root.position);
      camera.position.copy(_camPosTmp);
      camera.lookAt(_camLookTmp);
      return;
    }

    // Smooth cinematic third-person chase camera
    const backX = -Math.sin(ac.yaw) * ac.rig.chaseDist;
    const backZ = -Math.cos(ac.yaw) * ac.rig.chaseDist;
    const elev = ac.rig.chaseHeight + Math.max(0, -ac.pitch * 3.2);
    _camPosTmp.set(ac.x + backX, Math.max(1.8, ac.y + elev), ac.z + backZ);
    _camLookTmp.set(
      ac.x + Math.sin(ac.yaw) * 12,
      Math.max(1.2, ac.y + 1.8 + Math.sin(ac.pitch) * 6),
      ac.z + Math.cos(ac.yaw) * 12,
    );

    if (!this.camInitialized) {
      this.smoothCamPos.copy(_camPosTmp);
      this.smoothCamLook.copy(_camLookTmp);
      this.camInitialized = true;
    } else {
      const alpha = 1 - Math.exp(-safeDt * 6.5);
      this.smoothCamPos.lerp(_camPosTmp, alpha);
      this.smoothCamLook.lerp(_camLookTmp, alpha);
    }
    camera.position.copy(this.smoothCamPos);
    camera.lookAt(this.smoothCamLook);
  }

  public dispose(): void {
    this.audioRef?.updateAircraftEngine(false, 0, false);
    for (const ac of this.aircraft) {
      ac.rig.disposables.geometries.forEach((g) => g.dispose());
      ac.rig.disposables.materials.forEach((m) => m.dispose());
      ac.rig.disposables.textures.forEach((t) => t.dispose());
    }
    for (const jet of this.airliners) {
      jet.disposables.geometries.forEach((g) => g.dispose());
      jet.disposables.materials.forEach((m) => m.dispose());
      jet.disposables.textures.forEach((t) => t.dispose());
    }
    for (const sd of this.serviceDisposables) {
      sd.geometries.forEach((g) => g.dispose());
      sd.materials.forEach((m) => m.dispose());
    }
    this.geos.forEach((g) => g.dispose());
    this.mergedGeos.forEach((g) => g.dispose());
    this.mergedGeos.length = 0;
    this.localMats.forEach((m) => m.dispose());
    this.localTex.forEach((t) => t.dispose());
    this.group.parent?.remove(this.group);
    this.mounted = false;
  }
}
