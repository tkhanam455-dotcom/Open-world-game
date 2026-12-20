import * as THREE from 'three';
import { mergeStaticGroupMeshes } from './meshOptimizer';
import type { BuildingBuilderContext } from './worldBuildings';

function trackGeo<T extends THREE.BufferGeometry>(ctx: BuildingBuilderContext, g: T): T {
  ctx.extraGeometries.push(g);
  return g;
}

function trackMat<T extends THREE.Material>(ctx: BuildingBuilderContext, m: T): T {
  ctx.extraMaterials.push(m);
  return m;
}

function makeTrainNumberTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx2d = c.getContext('2d')!;
  ctx2d.fillStyle = bg;
  ctx2d.fillRect(0, 0, 256, 96);
  ctx2d.strokeStyle = fg;
  ctx2d.lineWidth = 4;
  ctx2d.strokeRect(4, 4, 248, 88);
  ctx2d.fillStyle = fg;
  ctx2d.textAlign = 'center';
  ctx2d.textBaseline = 'middle';
  ctx2d.font = 'bold 42px "JetBrains Mono", monospace';
  ctx2d.fillText(text, 128, 49);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Builds a photorealistic Bangladesh Railways track corridor (gravel ballast, sleepers,
 * twin steel I-rails, signal mast, level-crossing gate) + Blue-Yellow-Red Diesel-Electric
 * Locomotive + 2 detailed Green-Red-Yellow Intercity Passenger Coaches.
 */
export function buildRealisticBangladeshRailway(
  ctx: BuildingBuilderContext,
  parent: THREE.Group,
  cx: number,
  cz: number,
) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  parent.add(g);

  // Materials
  const ballastMat = trackMat(
    ctx,
    new THREE.MeshStandardMaterial({
      map: ctx.mats.concreteDrain.map,
      normalMap: ctx.mats.concreteDrain.normalMap,
      color: 0x57534e,
      roughness: 0.96,
    }),
  );
  const sleeperMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.92 }));
  const steelRailMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.85 }));
  const bogieMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.65 }));
  const locoBlueMat = trackMat(ctx, new THREE.MeshPhysicalMaterial({ color: 0x1e40af, roughness: 0.32, metalness: 0.25, clearcoat: 0.55 }));
  const locoRedMat = trackMat(ctx, new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.34, metalness: 0.22, clearcoat: 0.5 }));
  const stripeYellowMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 }));
  const coachGreenMat = trackMat(ctx, new THREE.MeshPhysicalMaterial({ color: 0x065f46, roughness: 0.36, metalness: 0.2, clearcoat: 0.48 }));
  const roofGreyMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.3 }));
  const rubberMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.88 }));
  const seatGreenMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.84 }));
  const lampGlowMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.9 }));
  const signalRedMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.95 }));
  const signalGreenMat = trackMat(ctx, new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.85 }));

  // 1. SLOPED BALLAST BERM + SLEEPERS + TWIN STEEL RAILS (78m)
  const ballastBase = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(4.1, 0.14, 78)), ballastMat);
  ballastBase.position.y = 0.07;
  ballastBase.receiveShadow = true;
  const ballastCrown = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(3.2, 0.12, 78)), ballastMat);
  ballastCrown.position.y = 0.16;
  ballastCrown.receiveShadow = true;
  g.add(ballastBase, ballastCrown);

  const sleeperGeo = trackGeo(ctx, new THREE.BoxGeometry(2.35, 0.1, 0.24));
  for (let sz = -37.5; sz <= 37.5; sz += 0.78) {
    const sl = new THREE.Mesh(sleeperGeo, sleeperMat);
    sl.position.set(0, 0.21, sz);
    sl.receiveShadow = true;
    g.add(sl);
  }

  for (const rx of [-0.74, 0.74]) {
    const railFoot = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.11, 0.04, 78)), steelRailMat);
    railFoot.position.set(rx, 0.27, 0);
    const railHead = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.065, 0.09, 78)), steelRailMat);
    railHead.position.set(rx, 0.32, 0);
    g.add(railFoot, railHead);
  }

  // Helper: 4-wheel or 6-wheel Cast Bogie Truck with coil springs & flanged steel wheels
  const addBogie = (parentObj: THREE.Object3D, zCenter: number, axles: number[]) => {
    const bg = new THREE.Group();
    bg.position.set(0, 0.36, zCenter);
    parentObj.add(bg);

    const frameLen = Math.abs(axles[axles.length - 1] - axles[0]) + 0.9;
    for (const sx of [-0.88, 0.88]) {
      const sideFrame = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.14, 0.28, frameLen)), bogieMat);
      sideFrame.position.set(sx, 0.26, 0);
      sideFrame.castShadow = true;
      bg.add(sideFrame);
      for (const az of axles) {
        const journal = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.18, 0.22, 0.24)), bogieMat);
        journal.position.set(sx, 0.22, az);
        bg.add(journal);
      }
      // Suspension coil springs
      for (const sz of [-0.22, 0.22]) {
        const spring = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.08, 0.08, 0.24, 8)), steelRailMat);
        spring.position.set(sx, 0.42, sz);
        bg.add(spring);
      }
    }

    for (const az of axles) {
      const axleBar = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.055, 0.055, 1.56, 8)), bogieMat);
      axleBar.rotation.z = Math.PI / 2;
      axleBar.position.set(0, 0.19, az);
      bg.add(axleBar);
      for (const wx of [-0.74, 0.74]) {
        const wheel = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.28, 0.28, 0.09, 16)), steelRailMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.28, az);
        const flange = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.32, 0.32, 0.025, 16)), steelRailMat);
        flange.rotation.z = Math.PI / 2;
        flange.position.set(wx - Math.sign(wx) * 0.045, 0.28, az);
        bg.add(wheel, flange);
      }
    }
  };

  // 2. BANGLADESH RAILWAYS DIESEL-ELECTRIC LOCOMOTIVE (centered at z = -15.5, facing -Z)
  const locoGroup = new THREE.Group();
  locoGroup.position.set(0, 0, -15.5);
  g.add(locoGroup);

  addBogie(locoGroup, -3.5, [-1.1, 0, 1.1]);
  addBogie(locoGroup, 3.5, [-1.1, 0, 1.1]);

  // Heavy underframe chassis + central diesel fuel tank & battery boxes
  const chassis = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.74, 0.28, 12.2)), bogieMat);
  chassis.position.set(0, 1.02, 0);
  chassis.castShadow = true;
  const fuelTank = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(1.9, 0.56, 3.4)), bogieMat);
  fuelTank.position.set(0, 0.68, 0);
  fuelTank.castShadow = true;
  locoGroup.add(chassis, fuelTank);

  // Cowcatcher pilot / buffer beams / screw couplers + red air hoses at front & rear
  for (const dir of [-1, 1]) {
    const zEnd = dir * 6.18;
    const bufferBeam = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.76, 0.36, 0.22)), locoRedMat);
    bufferBeam.position.set(0, 1.0, zEnd);
    const pilot = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.5, 0.42, 0.28)), bogieMat);
    pilot.position.set(0, 0.62, zEnd + dir * 0.08);
    pilot.rotation.x = dir * 0.22;
    const coupler = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.24, 0.18, 0.45)), steelRailMat);
    coupler.position.set(0, 0.92, zEnd + dir * 0.28);
    locoGroup.add(bufferBeam, pilot, coupler);
    for (const bx of [-0.88, 0.88]) {
      const buf = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10)), bogieMat);
      buf.rotation.x = Math.PI / 2;
      buf.position.set(bx, 0.98, zEnd + dir * 0.2);
      const hose = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.025, 0.025, 0.38, 6)), locoRedMat);
      hose.position.set(bx * 0.45, 0.72, zEnd + dir * 0.16);
      locoGroup.add(buf, hose);
    }
  }

  // Short Hood Nose (-Z front), High Cab, and Long Engine Hood (+Z)
  const shortNose = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.58, 1.35, 1.8)), locoBlueMat);
  shortNose.position.set(0, 1.82, -5.05);
  shortNose.castShadow = true;
  const cabBody = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.68, 2.38, 2.55)), locoBlueMat);
  cabBody.position.set(0, 2.34, -2.9);
  cabBody.castShadow = true;
  const longHood = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.38, 2.08, 7.2)), locoBlueMat);
  longHood.position.set(0, 2.2, 2.05);
  longHood.castShadow = true;
  const cabRoof = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.74, 0.18, 2.68)), roofGreyMat);
  cabRoof.position.set(0, 3.58, -2.9);
  const longRoof = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.44, 0.14, 7.25)), roofGreyMat);
  longRoof.position.set(0, 3.28, 2.05);
  locoGroup.add(shortNose, cabBody, longHood, cabRoof, longRoof);

  // Signature Bangladesh Railways Yellow + Red Waistband Livery Stripes
  const yellowFrontBand = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.64, 0.32, 1.86)), stripeYellowMat);
  yellowFrontBand.position.set(0, 1.48, -5.06);
  const yellowSideBand = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.72, 0.28, 10.1)), stripeYellowMat);
  yellowSideBand.position.set(0, 1.48, 0.72);
  const redTrimBand = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.74, 0.12, 11.9)), locoRedMat);
  redTrimBand.position.set(0, 1.24, 0);
  locoGroup.add(yellowFrontBand, yellowSideBand, redTrimBand);

  // Twin Cab Windshields with black rubber gaskets + wipers + Cyclops Headlamp + Number Board + Ditch Lights
  for (const wx of [-0.66, 0.66]) {
    const gasket = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.92, 0.68, 0.08)), rubberMat);
    gasket.position.set(wx, 2.86, -4.18);
    const pane = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.82, 0.58, 0.1)), ctx.mats.glassTinted);
    pane.position.set(wx, 2.86, -4.19);
    const wiper = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.03, 0.42, 0.03)), rubberMat);
    wiper.position.set(wx, 2.82, -4.24);
    wiper.rotation.z = 0.25;
    locoGroup.add(gasket, pane, wiper);

    const ditch = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10)), lampGlowMat);
    ditch.rotation.x = Math.PI / 2;
    ditch.position.set(wx * 1.15, 1.48, -5.98);
    locoGroup.add(ditch);
  }
  const cyclopsPod = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.55, 0.34, 0.22)), bogieMat);
  cyclopsPod.position.set(0, 3.36, -4.22);
  const cyclopsLamp = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.13, 0.13, 0.06, 12)), lampGlowMat);
  cyclopsLamp.rotation.x = Math.PI / 2;
  cyclopsLamp.position.set(0, 3.36, -4.34);
  const numTex = makeTrainNumberTexture('BR 2914', '#0f172a', '#fde047');
  const numPlate = new THREE.Mesh(
    trackGeo(ctx, new THREE.PlaneGeometry(0.76, 0.28)),
    trackMat(ctx, new THREE.MeshStandardMaterial({ map: numTex, emissiveMap: numTex, emissive: 0xfef08a, emissiveIntensity: 0.3 })),
  );
  numPlate.rotation.y = Math.PI;
  numPlate.position.set(0, 1.88, -5.97);
  locoGroup.add(cyclopsPod, cyclopsLamp, numPlate);

  // Side cab windows, radiator cooling grilles, roof exhaust stack + 3 rotary fan shrouds + safety handrails
  for (const sx of [-1, 1]) {
    const cabSideWin = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.08, 0.62, 1.1)), ctx.mats.glassTinted);
    cabSideWin.position.set(sx * 1.35, 2.86, -2.9);
    locoGroup.add(cabSideWin);
    for (let gz = -0.6; gz <= 4.4; gz += 1.25) {
      const grille = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.06, 0.92, 0.95)), bogieMat);
      grille.position.set(sx * 1.2, 2.52, gz);
      locoGroup.add(grille);
    }
    // Yellow catwalk handrail along long hood
    const railTop = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.024, 0.024, 7.6, 6)), stripeYellowMat);
    railTop.rotation.x = Math.PI / 2;
    railTop.position.set(sx * 1.32, 1.88, 2.0);
    locoGroup.add(railTop);
    for (let pz = -1.6; pz <= 5.6; pz += 1.44) {
      const post = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.022, 0.022, 0.78, 6)), stripeYellowMat);
      post.position.set(sx * 1.32, 1.48, pz);
      locoGroup.add(post);
    }
  }
  const exhaustStack = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.55, 0.28, 0.85)), bogieMat);
  exhaustStack.position.set(0, 3.44, 0.15);
  locoGroup.add(exhaustStack);
  for (const fz of [1.8, 3.2, 4.6]) {
    const fan = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.58, 0.62, 0.18, 16)), bogieMat);
    fan.position.set(0, 3.4, fz);
    locoGroup.add(fan);
  }

  // 3. TWO DETAILED GREEN-RED-YELLOW INTERCITY PASSENGER COACHES
  const coachWinGeo = trackGeo(ctx, new THREE.BoxGeometry(0.08, 0.72, 1.05));
  const coachGasketGeo = trackGeo(ctx, new THREE.BoxGeometry(0.06, 0.8, 1.14));
  const coachSashGeo = trackGeo(ctx, new THREE.BoxGeometry(0.1, 0.04, 1.06));
  const benchSeatGeo = trackGeo(ctx, new THREE.BoxGeometry(0.95, 0.68, 0.55));

  for (const czOff of [-1.2, 13.8]) {
    const cg = new THREE.Group();
    cg.position.set(0, 0, czOff);
    g.add(cg);

    addBogie(cg, -4.4, [-0.9, 0.9]);
    addBogie(cg, 4.4, [-0.9, 0.9]);

    const cFrame = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.74, 0.22, 13.6)), bogieMat);
    cFrame.position.set(0, 0.98, 0);
    // Undercarriage battery boxes & air brake cylinders
    const battBox = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.1, 0.45, 2.6)), bogieMat);
    battBox.position.set(0, 0.68, 0);
    cg.add(cFrame, battBox);

    const coachShell = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.74, 2.18, 13.5)), coachGreenMat);
    coachShell.position.set(0, 2.18, 0);
    coachShell.castShadow = true;
    coachShell.receiveShadow = true;
    const roof = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(1.37, 1.37, 13.52, 12, 1, false, 0, Math.PI)), roofGreyMat);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 0.3, 1);
    roof.position.set(0, 3.26, 0);
    roof.castShadow = true;
    cg.add(coachShell, roof);

    // Classic Bangladesh Railways Red + Yellow Intercity Waist & Roof Stripes
    const redBelt = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.77, 0.34, 13.54)), locoRedMat);
    redBelt.position.set(0, 1.56, 0);
    const yellowStripe = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.78, 0.1, 13.55)), stripeYellowMat);
    yellowStripe.position.set(0, 1.78, 0);
    const roofTrim = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(2.77, 0.08, 13.54)), stripeYellowMat);
    roofTrim.position.set(0, 3.08, 0);
    cg.add(redBelt, yellowStripe, roofTrim);

    // Accordion rubber vestibule gangway bellows at both ends + end boarding doors
    for (const endDir of [-1, 1]) {
      const bellow = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(1.18, 2.02, 0.55)), rubberMat);
      bellow.position.set(0, 2.12, endDir * 6.96);
      cg.add(bellow);
    }

    // Rooftop torpedo ventilators
    for (let vz = -4.8; vz <= 4.8; vz += 2.4) {
      const vent = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.16, 0.18, 0.16, 10)), roofGreyMat);
      vent.position.set(0, 3.68, vz);
      cg.add(vent);
    }

    // 8 Individual rubber-gasketed passenger windows per side + sash bars + interior seats + end doors
    for (const sx of [-1, 1]) {
      for (const dz of [-5.85, 5.85]) {
        const doorLeaf = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.06, 1.98, 0.85)), coachGreenMat);
        doorLeaf.position.set(sx * 1.38, 2.08, dz);
        const doorGlass = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.08, 0.55, 0.42)), ctx.mats.glassTinted);
        doorGlass.position.set(sx * 1.38, 2.45, dz);
        const grabBar = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6)), steelRailMat);
        grabBar.position.set(sx * 1.42, 1.75, dz - Math.sign(dz) * 0.46);
        cg.add(doorLeaf, doorGlass, grabBar);
      }
      for (let i = 0; i < 8; i++) {
        const wz = -4.55 + i * 1.3;
        const gasket = new THREE.Mesh(coachGasketGeo, rubberMat);
        gasket.position.set(sx * 1.36, 2.34, wz);
        const pane = new THREE.Mesh(coachWinGeo, ctx.mats.glassTinted);
        pane.position.set(sx * 1.37, 2.34, wz);
        const sash = new THREE.Mesh(coachSashGeo, steelRailMat);
        sash.position.set(sx * 1.38, 2.36, wz);
        cg.add(gasket, pane, sash);
      }
    }
    // Interior visible bench seats inside carriage
    for (let i = 0; i < 6; i++) {
      const sz = -3.8 + i * 1.5;
      for (const sx of [-0.72, 0.72]) {
        const bench = new THREE.Mesh(benchSeatGeo, seatGreenMat);
        bench.position.set(sx, 1.65, sz);
        cg.add(bench);
      }
    }
  }

  // 4. RAILWAY SIGNAL MAST & LEVEL CROSSING GATE AT SOUTH END (z = 26)
  const sigPole = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.09, 0.11, 5.4, 8)), steelRailMat);
  sigPole.position.set(1.9, 2.7, -26);
  sigPole.castShadow = true;
  const sigBox = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.36, 0.95, 0.28)), bogieMat);
  sigBox.position.set(1.9, 4.9, -26);
  const sigG = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10)), signalGreenMat);
  sigG.rotation.x = Math.PI / 2;
  sigG.position.set(1.9, 5.1, -25.84);
  const sigR = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10)), signalRedMat);
  sigR.rotation.x = Math.PI / 2;
  sigR.position.set(1.9, 4.72, -25.84);
  g.add(sigPole, sigBox, sigG, sigR);

  // Red & white striped crossing gate post + counterweight at southern approach
  const gatePost = new THREE.Mesh(trackGeo(ctx, new THREE.BoxGeometry(0.24, 1.4, 0.24)), bogieMat);
  gatePost.position.set(-1.9, 0.7, 26);
  const gateArmRed = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.045, 0.055, 3.6, 8)), locoRedMat);
  gateArmRed.rotation.z = Math.PI / 2 - 0.12;
  gateArmRed.position.set(-0.2, 1.25, 26);
  const gateArmStripe = new THREE.Mesh(trackGeo(ctx, new THREE.CylinderGeometry(0.048, 0.052, 1.4, 8)), ctx.mats.mosqueMarble);
  gateArmStripe.rotation.z = Math.PI / 2 - 0.12;
  gateArmStripe.position.set(-0.2, 1.25, 26);
  g.add(gatePost, gateArmRed, gateArmStripe);

  mergeStaticGroupMeshes(g, { disposeSourceGeometries: false });

  ctx.regCollider(cx, cz - 15.5, 3.0, 12.6, 3.8);
  ctx.regCollider(cx, cz - 1.2, 3.0, 13.6, 3.7);
  ctx.regCollider(cx, cz + 13.8, 3.0, 13.6, 3.7);
}
