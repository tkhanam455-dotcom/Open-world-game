import * as THREE from 'three';
import { MaterialLibrary } from '../materials';
import { CharacterRig, createCharacterModel } from '../models';
import { InteractableTarget } from '../types';

export interface CollectibleTokenMesh {
  id: string;
  labelBn: string;
  x: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

export interface WorldActivityProps {
  rootGroup: THREE.Group;
  tokens: CollectibleTokenMesh[];
  interactables: InteractableTarget[];
  footballPitchCenterSouth: { x: number; z: number };
  soccerBall: THREE.Mesh;
  footballPlayers: { rig: CharacterRig; team: 'home' | 'away'; isGoalie: boolean }[];
  bobberGroup: THREE.Group;
  bobberRipple: THREE.Mesh;
  raceArchGroup: THREE.Group;
  raceRing: THREE.Mesh;
  rivalRacers: THREE.Group[];
  taxiPassengerRig: CharacterRig;
  taxiDropRing: THREE.Mesh;
  deliveryMarkerRing: THREE.Mesh;
  parkingBayGroup: THREE.Group;
  dispose: () => void;
}

export function createWorldActivityProps(
  scene: THREE.Scene,
  mats: MaterialLibrary,
): WorldActivityProps {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'world_activity_props';
  scene.add(rootGroup);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const trackG = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };

  // 1. Secondary South Colony Football Pitch (36, 112) matching East Playground quality
  const southPitchPos = { x: 36, z: 112 };
  const pitchGroup = new THREE.Group();
  pitchGroup.position.set(southPitchPos.x, 0, southPitchPos.z);
  rootGroup.add(pitchGroup);

  const fieldMat = trackM(new THREE.MeshStandardMaterial({ color: 0x357430, roughness: 0.92 }));
  const lineMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 }));
  const netMat = trackM(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, wireframe: true, transparent: true, opacity: 0.72 }));
  const flagMat = trackM(new THREE.MeshStandardMaterial({ color: 0xef4444, side: THREE.DoubleSide, roughness: 0.7 }));

  const turf = new THREE.Mesh(trackG(new THREE.BoxGeometry(36, 0.08, 24)), fieldMat);
  turf.position.y = 0.04;
  turf.receiveShadow = true;
  pitchGroup.add(turf);

  const centerLine = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.24, 22)), lineMat);
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.y = 0.092;
  const centerCircle = new THREE.Mesh(trackG(new THREE.RingGeometry(2.8, 3.04, 24)), lineMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.y = 0.092;
  const topTouch = new THREE.Mesh(trackG(new THREE.PlaneGeometry(32.5, 0.22)), lineMat);
  topTouch.rotation.x = -Math.PI / 2;
  topTouch.position.set(0, 0.092, -11);
  const botTouch = new THREE.Mesh(trackG(new THREE.PlaneGeometry(32.5, 0.22)), lineMat);
  botTouch.rotation.x = -Math.PI / 2;
  botTouch.position.set(0, 0.092, 11);
  pitchGroup.add(centerLine, centerCircle, topTouch, botTouch);

  for (const gx of [-15.8, 15.8]) {
    const dir = gx < 0 ? -1 : 1;
    const p1 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8)), lineMat);
    p1.position.set(gx, 1.2, -2.5);
    const p2 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 8)), lineMat);
    p2.position.set(gx, 1.2, 2.5);
    const cross = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.07, 0.07, 5.1, 8)), lineMat);
    cross.rotation.x = Math.PI / 2;
    cross.position.set(gx, 2.4, 0);
    const netBox = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.4, 2.35, 5.0, 4, 4, 6)), netMat);
    netBox.position.set(gx + dir * 0.72, 1.18, 0);
    pitchGroup.add(p1, p2, cross, netBox);
  }

  for (const fx of [-16.1, 16.1]) {
    for (const fz of [-11.0, 11.0]) {
      const fPole = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6)), lineMat);
      fPole.position.set(fx, 0.6, fz);
      const pennant = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.32, 0.22)), flagMat);
      pennant.position.set(fx + 0.16, 1.08, fz);
      pitchGroup.add(fPole, pennant);
    }
  }
  for (const [lx, lz] of [[-17.2, -11.8], [17.2, -11.8], [-17.2, 11.8], [17.2, 11.8]]) {
    const mast = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.11, 0.16, 8.2, 8)), mats.ironMetal);
    mast.position.set(lx, 4.1, lz);
    const lampBank = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.1, 0.45, 0.28)), mats.warmBulb);
    lampBank.position.set(lx, 8.2, lz);
    lampBank.lookAt(southPitchPos.x, 0, southPitchPos.z);
    pitchGroup.add(mast, lampBank);
  }

  // 2. Keep vehicle petrol refuel & workshop repair services (extra side-activities/jobs removed)
  const interactables: InteractableTarget[] = [
    {
      id: 'service_petrol_refuel',
      type: 'service',
      serviceKind: 'refuel',
      labelBn: 'পদ্মা পেট্রোল পাম্প রিফুয়েল',
      labelEn: 'Refuel Vehicle Tank ($60)',
      promptText: 'Refuel Vehicle ($60)',
      position: new THREE.Vector3(111, 0, -28),
      radius: 5.2,
    },
    {
      id: 'service_auto_repair',
      type: 'service',
      serviceKind: 'repair',
      labelBn: 'রয়্যাল অটো সার্ভিস ও রিপেয়ার',
      labelEn: 'Repair Active Vehicle ($90)',
      promptText: 'Repair Vehicle ($90)',
      position: new THREE.Vector3(171, 0, 26),
      radius: 5.2,
    },
  ];

  // Small blue/emerald ground discs under field kickoff triggers & ghats so players recognize playable spots
  const triggerDiscGeo = trackG(new THREE.RingGeometry(0.75, 1.0, 20));
  const triggerDiscMat = trackM(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  for (const act of interactables) {
    if (act.type !== 'activity') continue;
    const disc = new THREE.Mesh(triggerDiscGeo, triggerDiscMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(act.position.x, 0.08, act.position.z);
    rootGroup.add(disc);
  }

  // 3. Collectible token markers disabled (only Mission 1 & Mission 2 remain)
  const tokens: CollectibleTokenMesh[] = [];

  // 4. Soccer Ball & Pool of 14 AI Footballers (7v7 max)
  const ballMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.05 }));
  const soccerBall = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.24, 14, 12)), ballMat);
  const ballStripeMat = trackM(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 }));
  const stripeRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.22, 0.032, 6, 14)), ballStripeMat);
  soccerBall.add(stripeRing);
  soccerBall.castShadow = true;
  soccerBall.visible = false;
  rootGroup.add(soccerBall);

  const footballPlayers: { rig: CharacterRig; team: 'home' | 'away'; isGoalie: boolean }[] = [];
  for (let i = 0; i < 14; i++) {
    const team: 'home' | 'away' = i < 7 ? 'home' : 'away';
    const isGoalie = i === 0 || i === 7;
    const rig = createCharacterModel(mats, { role: 'student', variant: i });
    if (rig.shirtMat) {
      rig.shirtMat.color.setHex(
        isGoalie
          ? team === 'home'
            ? 0xfacc15
            : 0x9333ea
          : team === 'home'
            ? 0x059669
            : 0xdc2626,
      );
    }
    if (rig.pantsMat) rig.pantsMat.color.setHex(0x0f172a);
    rig.group.visible = false;
    rootGroup.add(rig.group);
    footballPlayers.push({ rig, team, isGoalie });
  }

  // 5. Fishing Bobber + Water Ripple
  const bobberGroup = new THREE.Group();
  const bobFloat = new THREE.Mesh(
    trackG(new THREE.SphereGeometry(0.08, 10, 8)),
    trackM(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })),
  );
  const bobTip = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6)),
    lineMat,
  );
  bobTip.position.y = 0.09;
  bobberGroup.add(bobFloat, bobTip);
  bobberGroup.visible = false;
  rootGroup.add(bobberGroup);

  const bobberRipple = new THREE.Mesh(
    trackG(new THREE.RingGeometry(0.2, 0.34, 18)),
    trackM(new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false })),
  );
  bobberRipple.rotation.x = -Math.PI / 2;
  bobberRipple.visible = false;
  rootGroup.add(bobberRipple);

  // 6. Racing Checkpoint Arch + Next Ring + 2 AI Rival Cars
  const raceArchGroup = new THREE.Group();
  const pylonMat = trackM(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 }));
  const bannerMat = trackM(new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
  for (const sx of [-4.2, 4.2]) {
    const pylon = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.18, 0.22, 4.8, 8)), pylonMat);
    pylon.position.set(sx, 2.4, 0);
    raceArchGroup.add(pylon);
  }
  const topBanner = new THREE.Mesh(trackG(new THREE.BoxGeometry(8.8, 0.65, 0.32)), bannerMat);
  topBanner.position.set(0, 4.6, 0);
  raceArchGroup.add(topBanner);
  raceArchGroup.visible = false;
  rootGroup.add(raceArchGroup);

  const raceRing = new THREE.Mesh(
    trackG(new THREE.RingGeometry(2.8, 3.6, 28)),
    trackM(new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })),
  );
  raceRing.rotation.x = -Math.PI / 2;
  raceRing.visible = false;
  rootGroup.add(raceRing);

  const rivalRacers: THREE.Group[] = [];
  const rivalColors = [0xef4444, 0x2563eb];
  for (const hex of rivalColors) {
    const car = new THREE.Group();
    const rPaint = trackM(new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.2, metalness: 0.4, clearcoat: 0.9 }));
    const body = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.78, 0.62, 4.1)), rPaint);
    body.position.y = 0.52;
    body.castShadow = true;
    const cabin = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.48, 0.5, 2.1)), mats.glassTinted);
    cabin.position.set(0, 1.02, -0.1);
    const spoiler = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.68, 0.08, 0.28)), mats.ironMetal);
    spoiler.position.set(0, 0.96, -1.85);
    car.add(body, cabin, spoiler);
    for (const [wx, wz] of [[-0.86, 1.3], [0.86, 1.3], [-0.86, -1.3], [0.86, -1.3]]) {
      const wheel = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12)), mats.ironMetal);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      car.add(wheel);
    }
    car.visible = false;
    rootGroup.add(car);
    rivalRacers.push(car);
  }

  // 7. Taxi Passenger + Dropoff Ring & Delivery Marker
  const taxiPassengerRig = createCharacterModel(mats, { role: 'citizen', variant: 3 });
  taxiPassengerRig.group.visible = false;
  rootGroup.add(taxiPassengerRig.group);

  const taxiDropRing = new THREE.Mesh(
    trackG(new THREE.RingGeometry(2.1, 2.65, 24)),
    trackM(new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })),
  );
  taxiDropRing.rotation.x = -Math.PI / 2;
  taxiDropRing.visible = false;
  rootGroup.add(taxiDropRing);

  const deliveryMarkerRing = new THREE.Mesh(
    trackG(new THREE.RingGeometry(1.8, 2.35, 24)),
    trackM(new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })),
  );
  deliveryMarkerRing.rotation.x = -Math.PI / 2;
  deliveryMarkerRing.visible = false;
  rootGroup.add(deliveryMarkerRing);

  // 8. Parking Challenge Bay + Traffic Cones
  const parkingBayGroup = new THREE.Group();
  const bayMat = trackM(new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false }));
  const bayOutlineL = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.18, 5.4)), bayMat);
  bayOutlineL.rotation.x = -Math.PI / 2;
  bayOutlineL.position.set(-1.5, 0.07, 0);
  const bayOutlineR = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.18, 5.4)), bayMat);
  bayOutlineR.rotation.x = -Math.PI / 2;
  bayOutlineR.position.set(1.5, 0.07, 0);
  const bayFront = new THREE.Mesh(trackG(new THREE.PlaneGeometry(3.18, 0.18)), bayMat);
  bayFront.rotation.x = -Math.PI / 2;
  bayFront.position.set(0, 0.07, 2.7);
  const bayBack = new THREE.Mesh(trackG(new THREE.PlaneGeometry(3.18, 0.18)), bayMat);
  bayBack.rotation.x = -Math.PI / 2;
  bayBack.position.set(0, 0.07, -2.7);
  parkingBayGroup.add(bayOutlineL, bayOutlineR, bayFront, bayBack);

  const coneGeo = trackG(new THREE.ConeGeometry(0.22, 0.62, 10));
  for (const [cx, cz] of [[-1.65, -2.85], [1.65, -2.85], [-1.65, 2.85], [1.65, 2.85]]) {
    const cone = new THREE.Mesh(coneGeo, pylonMat);
    cone.position.set(cx, 0.31, cz);
    cone.castShadow = true;
    parkingBayGroup.add(cone);
  }
  parkingBayGroup.visible = false;
  rootGroup.add(parkingBayGroup);

  return {
    rootGroup,
    tokens,
    interactables,
    footballPitchCenterSouth: southPitchPos,
    soccerBall,
    footballPlayers,
    bobberGroup,
    bobberRipple,
    raceArchGroup,
    raceRing,
    rivalRacers,
    taxiPassengerRig,
    taxiDropRing,
    deliveryMarkerRing,
    parkingBayGroup,
    dispose: () => {
      scene.remove(rootGroup);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
