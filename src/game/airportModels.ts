import * as THREE from 'three';
import { MaterialLibrary } from './materials';

export type PrivatePlaneKind = 'single_high' | 'twin_low';

export interface PrivatePlaneSpec {
  id: string;
  callsign: string;
  modelName: string;
  kind: PrivatePlaneKind;
  bodyColor: number;
  stripeColor: number;
  accentColor: number;
  homeX: number;
  homeZ: number;
  homeYaw: number;
  inHangar?: boolean;
}

export interface PrivatePlaneRig {
  spec: PrivatePlaneSpec;
  root: THREE.Group;
  visual: THREE.Group;
  propGroups: THREE.Group[];
  propBlurDiscs: THREE.Mesh[];
  gearPivots: { pivot: THREE.Object3D; retractAxis: 'x' | 'z'; retractAngle: number }[];
  strobeMats: THREE.MeshBasicMaterial[];
  beaconMat: THREE.MeshBasicMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  cockpitEyeLocal: THREE.Vector3;
  cockpitLookLocal: THREE.Vector3;
  chaseDist: number;
  chaseHeight: number;
  groundY: number;
  maxSpeed: number;
  cruiseSpeed: number;
  takeoffSpeed: number;
  wingspan: number;
  length: number;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

export function createRunwayTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Base aged asphalt
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(0, 0, w, h);

  // Fine asphalt grain
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = 36 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Slight centerline wear darkening & tire skid marks near touchdown zones
  const skidGradTop = ctx.createLinearGradient(0, 120, 0, 560);
  skidGradTop.addColorStop(0, 'rgba(12,12,14,0)');
  skidGradTop.addColorStop(0.45, 'rgba(12,12,14,0.48)');
  skidGradTop.addColorStop(1, 'rgba(12,12,14,0)');
  ctx.fillStyle = skidGradTop;
  ctx.fillRect(w * 0.36, 120, w * 0.28, 440);

  const skidGradBot = ctx.createLinearGradient(0, h - 560, 0, h - 120);
  skidGradBot.addColorStop(0, 'rgba(12,12,14,0)');
  skidGradBot.addColorStop(0.55, 'rgba(12,12,14,0.48)');
  skidGradBot.addColorStop(1, 'rgba(12,12,14,0)');
  ctx.fillStyle = skidGradBot;
  ctx.fillRect(w * 0.36, h - 560, w * 0.28, 440);

  // Subtle individual rubber streaks
  ctx.fillStyle = 'rgba(14,15,17,0.32)';
  for (let i = 0; i < 24; i++) {
    const ox = w * 0.5 + (Math.random() - 0.5) * 90;
    ctx.fillRect(ox, 170 + Math.random() * 110, 3, 95 + Math.random() * 120);
    ctx.fillRect(ox, h - 390 + Math.random() * 110, 3, 95 + Math.random() * 120);
  }

  // Edge stripes (crisp slightly weathered white)
  ctx.fillStyle = '#e8ecf0';
  ctx.fillRect(22, 0, 12, h);
  ctx.fillRect(w - 34, 0, 12, h);

  // Piano-key threshold markings at both ends
  const keyCount = 8;
  const keyW = 24;
  const keyGap = 20;
  const startX = (w - (keyCount * keyW + (keyCount - 1) * keyGap)) * 0.5;
  for (let k = 0; k < keyCount; k++) {
    const x = startX + k * (keyW + keyGap);
    ctx.fillRect(x, 26, keyW, 122);
    ctx.fillRect(x, h - 148, keyW, 122);
  }

  // Aiming point blocks (big white pairs)
  ctx.fillRect(92, 370, 56, 118);
  ctx.fillRect(w - 148, 370, 56, 118);
  ctx.fillRect(92, h - 488, 56, 118);
  ctx.fillRect(w - 148, h - 488, 56, 118);

  // Touchdown zone paired bars
  const drawPair = (y: number) => {
    ctx.fillRect(142, y, 22, 62);
    ctx.fillRect(172, y, 22, 62);
    ctx.fillRect(w - 194, y, 22, 62);
    ctx.fillRect(w - 164, y, 22, 62);
  };
  drawPair(555);
  drawPair(h - 617);

  // Runway numbers: "18" at north end, "36" at south end
  ctx.fillStyle = '#edf1f5';
  ctx.font = 'bold 116px "Arial Narrow", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top end (rotated to face landing aircraft approaching from north)
  ctx.save();
  ctx.translate(w * 0.5, 258);
  ctx.rotate(Math.PI);
  ctx.fillText('18', 0, 0);
  ctx.restore();

  // Bottom end (upright for aircraft approaching from south)
  ctx.save();
  ctx.translate(w * 0.5, h - 258);
  ctx.fillText('36', 0, 0);
  ctx.restore();

  // Centerline dashes
  ctx.fillStyle = '#eef2f5';
  for (let y = 390; y < h - 390; y += 92) {
    ctx.fillRect(w * 0.5 - 6, y, 12, 48);
  }

  // Slight grime vignette along shoulders
  const shoulderL = ctx.createLinearGradient(0, 0, 44, 0);
  shoulderL.addColorStop(0, 'rgba(38,44,32,0.55)');
  shoulderL.addColorStop(1, 'rgba(38,44,32,0)');
  ctx.fillStyle = shoulderL;
  ctx.fillRect(0, 0, 44, h);

  const shoulderR = ctx.createLinearGradient(w, 0, w - 44, 0);
  shoulderR.addColorStop(0, 'rgba(38,44,32,0.55)');
  shoulderR.addColorStop(1, 'rgba(38,44,32,0)');
  ctx.fillStyle = shoulderR;
  ctx.fillRect(w - 44, 0, 44, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createTaxiwaySignTexture(
  maxAniso: number,
  bg: string,
  fg: string,
  text: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = fg;
  ctx.font = 'bold 62px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

export function createTerminalSignTexture(
  maxAniso: number,
  enText: string,
  bnText: string,
  accentHex = '#38bdf8',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0c1724';
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillRect(0, 180, 1024, 12);

  // Subtle airplane glyph on left
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(64, 96);
  ctx.lineTo(126, 70);
  ctx.lineTo(116, 96);
  ctx.lineTo(126, 122);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(enText, 536, 76);

  ctx.fillStyle = '#bae6fd';
  ctx.font = '600 34px Arial, sans-serif';
  ctx.fillText(bnText, 536, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

export function createDepartureBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#07111c';
  ctx.fillRect(0, 0, 768, 384);

  ctx.fillStyle = '#0f2942';
  ctx.fillRect(0, 0, 768, 62);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DEPARTURES / প্রস্থান', 22, 40);
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  ctx.fillText('VGCB · REGIONAL', 746, 40);

  const rows = [
    ['SV-204', 'DHAKA DAC', '10:35', 'BOARDING', '#34d399'],
    ['SV-118', 'CHATTOGRAM CGP', '11:10', 'ON TIME', '#e2e8f0'],
    ['SV-309', 'SYLHET ZYL', '12:05', 'CHECK-IN', '#fbbf24'],
    ['BG-412', "COX'S BAZAR CXB", '13:20', 'SCHEDULED', '#94a3b8'],
    ['SV-172', 'GA HANGAR 01', 'READY', 'CLEAR', '#38bdf8'],
  ];

  rows.forEach(([flt, dest, time, status, col], idx) => {
    const y = 92 + idx * 54;
    if (idx % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(14, y - 22, 740, 46);
    }
    ctx.font = 'bold 23px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(flt, 26, y + 6);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(dest, 152, y + 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(time, 456, y + 6);
    ctx.textAlign = 'right';
    ctx.fillStyle = col;
    ctx.fillText(status, 742, y + 6);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

export function createHangarSignTexture(
  maxAniso: number,
  title: string,
  sub: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 140, 512, 20);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 72);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 28px Arial, sans-serif';
  ctx.fillText(sub, 256, 118);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createCabinWindowStripTexture(maxAniso: number, bgHex: string, stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 128);
  // Decorative cheatline stripe
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 74, 1024, 16);
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.fillRect(0, 92, 1024, 6);
  // Passenger windows
  for (let x = 72; x < 952; x += 30) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x, 38, 15, 22, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(186,230,253,0.4)';
    ctx.fillRect(x + 2, 41, 11, 5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  return tex;
}

function createPropBlurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(30,36,44,0.0)');
  grad.addColorStop(0.25, 'rgba(40,46,56,0.28)');
  grad.addColorStop(0.75, 'rgba(220,232,244,0.24)');
  grad.addColorStop(0.92, 'rgba(248,250,252,0.34)');
  grad.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle spinning blade arcs
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  for (let a = 0; a < 4; a++) {
    ctx.beginPath();
    ctx.arc(128, 128, 86, a * (Math.PI * 0.5), a * (Math.PI * 0.5) + 0.55);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedPropBlurTex: THREE.CanvasTexture | null = null;
function getPropBlurTexture(): THREE.CanvasTexture {
  if (!sharedPropBlurTex) sharedPropBlurTex = createPropBlurTexture();
  return sharedPropBlurTex;
}

function buildPropellerAssembly(
  blades: number,
  radius: number,
  spinnerMat: THREE.Material,
  bladeMat: THREE.Material,
  tipMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): { propGroup: THREE.Group; blurDisc: THREE.Mesh } {
  const propGroup = new THREE.Group();
  const spinnerGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.42, 12));
  spinnerGeo.rotateX(Math.PI / 2);
  const spinner = new THREE.Mesh(spinnerGeo, spinnerMat);
  spinner.position.z = 0.12;
  propGroup.add(spinner);

  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.11, radius, 0.025));
  const tipGeo = trackGeo(new THREE.BoxGeometry(0.112, radius * 0.14, 0.028));
  for (let i = 0; i < blades; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i / blades) * Math.PI * 2;
    const b = new THREE.Mesh(bladeGeo, bladeMat);
    b.position.y = radius * 0.5;
    b.rotation.y = 0.24;
    holder.add(b);
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.y = radius * 0.93;
    tip.rotation.y = 0.24;
    holder.add(tip);
    propGroup.add(holder);
  }

  const blurGeo = trackGeo(new THREE.CircleGeometry(radius * 1.03, 24));
  const blurMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getPropBlurTexture(),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const blurDisc = new THREE.Mesh(blurGeo, blurMat);
  blurDisc.position.z = 0.04;
  return { propGroup, blurDisc };
}

function createWheel(
  radius: number,
  width: number,
  rubberMat: THREE.Material,
  rimMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const tireGeo = trackGeo(new THREE.CylinderGeometry(radius, radius, width, 14));
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, rubberMat);
  tire.castShadow = false;
  g.add(tire);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, width + 0.015, 10));
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  g.add(rim);
  return g;
}

export function createPrivatePlaneModel(
  mats: MaterialLibrary,
  spec: PrivatePlaneSpec,
): PrivatePlaneRig {
  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const localTex: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const isTwin = spec.kind === 'twin_low';
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  // Aircraft paint materials (physical clearcoat automotive/aerospace finish)
  const bodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.bodyColor,
      metalness: isTwin ? 0.35 : 0.14,
      roughness: isTwin ? 0.18 : 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.65,
    }),
  );
  const stripeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: spec.stripeColor,
      metalness: 0.28,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.4,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      metalness: 0.45,
      roughness: 0.3,
    }),
  );
  const canopyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e2438,
      metalness: 0.1,
      roughness: 0.06,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
      envMapIntensity: 2.0,
    }),
  );
  const bladeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e2228, metalness: 0.5, roughness: 0.35 }),
  );
  const tipMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.1 }),
  );
  const navRedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
  const navGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x18e05a }));
  const strobeWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff3b1f }));
  const darkCabinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.85 }));

  const propGroups: THREE.Group[] = [];
  const propBlurDiscs: THREE.Mesh[] = [];
  const gearPivots: { pivot: THREE.Object3D; retractAxis: 'x' | 'z'; retractAngle: number }[] = [];

  if (!isTwin) {
    // ── SINGLE-ENGINE HIGH-WING (Cessna-inspired regional trainer / cruiser) ──
    const fuseY = 1.48;

    // Forward nose cowling
    const cowlGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.72, 1.55, 16));
    cowlGeo.rotateX(Math.PI / 2);
    const cowl = new THREE.Mesh(cowlGeo, bodyMat);
    cowl.position.set(0, fuseY - 0.06, 2.28);
    cowl.castShadow = true;
    visual.add(cowl);

    // Engine air intake grilles
    const intakeGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.08));
    [-0.24, 0.24].forEach((ix) => {
      const intake = new THREE.Mesh(intakeGeo, darkCabinMat);
      intake.position.set(ix, fuseY - 0.08, 3.04);
      visual.add(intake);
    });

    // Main cabin fuselage
    const cabinGeo = trackGeo(new THREE.BoxGeometry(1.42, 1.38, 2.8));
    const cabin = new THREE.Mesh(cabinGeo, bodyMat);
    cabin.position.set(0, fuseY, 0.35);
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    visual.add(cabin);

    // Side cheatline stripe
    const stripeGeo = trackGeo(new THREE.BoxGeometry(1.45, 0.18, 2.85));
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(0, fuseY - 0.14, 0.35);
    visual.add(stripe);

    // Tapered rear tail boom
    const tailBoomGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.78, 3.65, 12));
    tailBoomGeo.rotateX(-Math.PI / 2);
    const tailBoom = new THREE.Mesh(tailBoomGeo, bodyMat);
    tailBoom.scale.set(0.86, 1.0, 1.0);
    tailBoom.position.set(0, fuseY + 0.08, -2.75);
    tailBoom.castShadow = true;
    visual.add(tailBoom);

    const boomStripeGeo = trackGeo(new THREE.BoxGeometry(0.9, 0.12, 3.1));
    const boomStripe = new THREE.Mesh(boomStripeGeo, stripeMat);
    boomStripe.position.set(0, fuseY - 0.06, -2.45);
    visual.add(boomStripe);

    // Interior cockpit seat + instrument glare shield (visible from outside & cockpit cam!)
    const dashGeo = trackGeo(new THREE.BoxGeometry(1.26, 0.42, 0.48));
    const dash = new THREE.Mesh(dashGeo, darkCabinMat);
    dash.position.set(0, fuseY + 0.12, 1.48);
    visual.add(dash);

    // Wrap-around windshield & side windows
    const wsGeo = trackGeo(new THREE.BoxGeometry(1.32, 0.62, 0.92));
    const ws = new THREE.Mesh(wsGeo, canopyMat);
    ws.position.set(0, fuseY + 0.42, 1.38);
    ws.rotation.x = 0.62;
    visual.add(ws);

    const sideWinGeo = trackGeo(new THREE.BoxGeometry(1.46, 0.46, 1.8));
    const sideWin = new THREE.Mesh(sideWinGeo, canopyMat);
    sideWin.position.set(0, fuseY + 0.34, 0.25);
    visual.add(sideWin);

    // High main wings with subtle dihedral
    const wingGeo = trackGeo(new THREE.BoxGeometry(5.1, 0.16, 1.42));
    const strutGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 2.75, 6));
    [-1, 1].forEach((side) => {
      const wingHolder = new THREE.Group();
      wingHolder.position.set(0, fuseY + 0.68, 0.42);
      wingHolder.rotation.z = side * 0.035;
      const wing = new THREE.Mesh(wingGeo, bodyMat);
      wing.position.set(side * 2.55, 0, 0);
      wing.castShadow = true;
      wing.receiveShadow = true;
      wingHolder.add(wing);

      const wStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.175, 1.44)), stripeMat);
      wStripe.position.set(side * 4.3, 0, 0);
      wingHolder.add(wStripe);

      // Wingtip nav + strobe light
      const tipPosX = side * 5.14;
      const nav = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.075, 8, 8)),
        side < 0 ? navRedMat : navGreenMat,
      );
      nav.position.set(tipPosX, 0.02, 0.16);
      wingHolder.add(nav);

      const strobe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 8, 8)), strobeWhiteMat);
      strobe.position.set(tipPosX, 0.02, -0.14);
      wingHolder.add(strobe);

      visual.add(wingHolder);

      // Angled wing strut connecting lower cabin to mid-wing
      const strut = new THREE.Mesh(strutGeo, accentMat);
      strut.position.set(side * 1.62, fuseY + 0.06, 0.44);
      strut.rotation.z = side * -1.03;
      strut.castShadow = false;
      visual.add(strut);
    });

    // Swept vertical tail fin + horizontal stabilizer
    const vFinGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.55, 1.25));
    const vFin = new THREE.Mesh(vFinGeo, stripeMat);
    vFin.position.set(0, fuseY + 0.88, -3.95);
    vFin.rotation.x = -0.34;
    vFin.castShadow = true;
    visual.add(vFin);

    const hStabGeo = trackGeo(new THREE.BoxGeometry(3.1, 0.11, 0.86));
    const hStab = new THREE.Mesh(hStabGeo, bodyMat);
    hStab.position.set(0, fuseY + 0.24, -4.18);
    hStab.castShadow = true;
    visual.add(hStab);

    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), beaconMat);
    beacon.position.set(0, fuseY + 1.68, -4.18);
    visual.add(beacon);

    // Nose propeller
    const { propGroup, blurDisc } = buildPropellerAssembly(
      2,
      1.05,
      mats.chromeMetal,
      bladeMat,
      tipMat,
      trackGeo,
      trackMat,
    );
    propGroup.position.set(0, fuseY - 0.06, 3.08);
    blurDisc.position.set(0, fuseY - 0.06, 3.12);
    visual.add(propGroup);
    visual.add(blurDisc);
    propGroups.push(propGroup);
    propBlurDiscs.push(blurDisc);

    // Retractable tricycle landing gear (nose + left/right main with fairings)
    const nosePivot = new THREE.Group();
    nosePivot.position.set(0, fuseY - 0.52, 2.38);
    const noseStrut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.045, 0.72, 8)), mats.chromeMetal);
    noseStrut.position.y = -0.34;
    nosePivot.add(noseStrut);
    const noseWheel = createWheel(0.24, 0.16, mats.rubberTire, mats.chromeMetal, trackGeo);
    noseWheel.position.y = -0.72;
    nosePivot.add(noseWheel);
    visual.add(nosePivot);
    gearPivots.push({ pivot: nosePivot, retractAxis: 'x', retractAngle: -1.35 });

    [-1, 1].forEach((side) => {
      const mPivot = new THREE.Group();
      mPivot.position.set(side * 0.62, fuseY - 0.52, 0.18);
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.1, 0.14)), accentMat);
      leg.position.set(side * 0.36, -0.32, 0);
      leg.rotation.z = side * -0.72;
      mPivot.add(leg);
      const wheel = createWheel(0.27, 0.18, mats.rubberTire, mats.chromeMetal, trackGeo);
      wheel.position.set(side * 0.76, -0.7, 0);
      mPivot.add(wheel);
      visual.add(mPivot);
      gearPivots.push({ pivot: mPivot, retractAxis: 'z', retractAngle: side * 1.15 });
    });
  } else {
    // ── TWIN-ENGINE EXECUTIVE TURBOPROP (King Air-inspired sleek low-wing) ──
    const fuseY = 1.62;

    // Nose cone / radome
    const noseGeo = trackGeo(new THREE.ConeGeometry(0.68, 2.0, 18));
    noseGeo.rotateX(Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, accentMat);
    nose.position.set(0, fuseY - 0.08, 4.35);
    nose.castShadow = true;
    visual.add(nose);

    // Main pressurized fuselage
    const tubeGeo = trackGeo(new THREE.CylinderGeometry(0.76, 0.78, 5.2, 18));
    tubeGeo.rotateX(Math.PI / 2);
    const tube = new THREE.Mesh(tubeGeo, bodyMat);
    tube.scale.set(0.96, 1.04, 1.0);
    tube.position.set(0, fuseY, 0.85);
    tube.castShadow = true;
    tube.receiveShadow = true;
    visual.add(tube);

    // Gold/Navy executive cheatline stripe
    const execStripeGeo = trackGeo(new THREE.BoxGeometry(1.52, 0.18, 5.4));
    const execStripe = new THREE.Mesh(execStripeGeo, stripeMat);
    execStripe.position.set(0, fuseY - 0.14, 0.75);
    visual.add(execStripe);

    // Rear tapered tail cone
    const tailGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.76, 3.85, 16));
    tailGeo.rotateX(-Math.PI / 2);
    const tail = new THREE.Mesh(tailGeo, bodyMat);
    tail.position.set(0, fuseY + 0.14, -3.6);
    tail.castShadow = true;
    visual.add(tail);

    // Cockpit wrap-around tinted glazing
    const cockpitGeo = trackGeo(new THREE.BoxGeometry(1.22, 0.56, 1.25));
    const cockpit = new THREE.Mesh(cockpitGeo, canopyMat);
    cockpit.position.set(0, fuseY + 0.42, 3.05);
    cockpit.rotation.x = 0.56;
    visual.add(cockpit);

    // Executive oval cabin windows
    const winGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 1.54, 10));
    winGeo.rotateZ(Math.PI / 2);
    for (let wz = -0.8; wz <= 1.85; wz += 0.66) {
      const win = new THREE.Mesh(winGeo, canopyMat);
      win.position.set(0, fuseY + 0.14, wz);
      visual.add(win);
    }

    // Swept low wings + twin turboprop nacelles
    const wingGeo = trackGeo(new THREE.BoxGeometry(6.35, 0.18, 1.78));
    [-1, 1].forEach((side) => {
      const wingHolder = new THREE.Group();
      wingHolder.position.set(0, fuseY - 0.34, 0.9);
      wingHolder.rotation.z = side * 0.04;
      wingHolder.rotation.y = side * -0.06;
      const wing = new THREE.Mesh(wingGeo, bodyMat);
      wing.position.set(side * 3.15, 0, 0);
      wing.castShadow = true;
      wing.receiveShadow = true;
      wingHolder.add(wing);

      // Upturned winglet
      const winglet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.68, 0.62)), stripeMat);
      winglet.position.set(side * 6.32, 0.32, -0.25);
      winglet.rotation.z = side * -0.22;
      wingHolder.add(winglet);

      // Wingtip nav + strobe
      const nav = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.08, 8, 8)),
        side < 0 ? navRedMat : navGreenMat,
      );
      nav.position.set(side * 6.36, 0.06, 0.2);
      wingHolder.add(nav);

      const strobe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.07, 8, 8)), strobeWhiteMat);
      strobe.position.set(side * 6.36, 0.06, -0.22);
      wingHolder.add(strobe);

      visual.add(wingHolder);

      // Engine nacelle mounted on wing
      const nacGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 2.35, 14));
      nacGeo.rotateX(Math.PI / 2);
      const nacelle = new THREE.Mesh(nacGeo, bodyMat);
      nacelle.position.set(side * 2.25, fuseY - 0.22, 1.45);
      nacelle.castShadow = true;
      visual.add(nacelle);

      const nacStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.14, 2.2)), stripeMat);
      nacStripe.position.set(side * 2.25, fuseY - 0.22, 1.4);
      visual.add(nacStripe);

      const { propGroup, blurDisc } = buildPropellerAssembly(
        3,
        1.12,
        mats.chromeMetal,
        bladeMat,
        tipMat,
        trackGeo,
        trackMat,
      );
      propGroup.position.set(side * 2.25, fuseY - 0.22, 2.66);
      blurDisc.position.set(side * 2.25, fuseY - 0.22, 2.7);
      visual.add(propGroup);
      visual.add(blurDisc);
      propGroups.push(propGroup);
      propBlurDiscs.push(blurDisc);
    });

    // Sleek T-tail vertical & horizontal stabilizers
    const vFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.35, 1.65)), stripeMat);
    vFin.position.set(0, fuseY + 1.38, -4.65);
    vFin.rotation.x = -0.44;
    vFin.castShadow = true;
    visual.add(vFin);

    const hStab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.45, 0.14, 1.02)), bodyMat);
    hStab.position.set(0, fuseY + 2.42, -5.25);
    hStab.castShadow = true;
    visual.add(hStab);

    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.08, 8, 8)), beaconMat);
    beacon.position.set(0, fuseY + 2.54, -5.25);
    visual.add(beacon);

    // Retractable tricycle gear
    const nosePivot = new THREE.Group();
    nosePivot.position.set(0, fuseY - 0.62, 3.65);
    const nStrut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.05, 0.78, 8)), mats.chromeMetal);
    nStrut.position.y = -0.38;
    nosePivot.add(nStrut);
    const nWheel = createWheel(0.26, 0.18, mats.rubberTire, mats.chromeMetal, trackGeo);
    nWheel.position.y = -0.78;
    nosePivot.add(nWheel);
    visual.add(nosePivot);
    gearPivots.push({ pivot: nosePivot, retractAxis: 'x', retractAngle: -1.42 });

    [-1, 1].forEach((side) => {
      const mPivot = new THREE.Group();
      mPivot.position.set(side * 2.25, fuseY - 0.56, 0.92);
      const strut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.065, 0.06, 0.84, 8)), mats.chromeMetal);
      strut.position.y = -0.4;
      mPivot.add(strut);
      const wheel = createWheel(0.32, 0.22, mats.rubberTire, mats.chromeMetal, trackGeo);
      wheel.position.y = -0.82;
      mPivot.add(wheel);
      visual.add(mPivot);
      gearPivots.push({ pivot: mPivot, retractAxis: 'x', retractAngle: 1.4 });
    });
  }

  // Soft ground contact shadow decal (scales/fades smoothly with altitude)
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: mats.contactShadow.map,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const shSize = isTwin ? 13.5 : 10.2;
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(shSize, shSize * 0.92));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.06;
  root.add(shadowMesh);

  root.position.set(spec.homeX, 0, spec.homeZ);
  root.rotation.y = spec.homeYaw;

  return {
    spec,
    root,
    visual,
    propGroups,
    propBlurDiscs,
    gearPivots,
    strobeMats: [strobeWhiteMat],
    beaconMat,
    shadowMesh,
    shadowMat,
    cockpitEyeLocal: isTwin ? new THREE.Vector3(0, 2.08, 2.55) : new THREE.Vector3(0, 1.88, 0.82),
    cockpitLookLocal: isTwin ? new THREE.Vector3(0, 1.94, 18) : new THREE.Vector3(0, 1.72, 16),
    chaseDist: isTwin ? 18.5 : 14.2,
    chaseHeight: isTwin ? 4.8 : 3.9,
    groundY: 0,
    maxSpeed: isTwin ? 64 : 46,
    cruiseSpeed: isTwin ? 42 : 30,
    takeoffSpeed: isTwin ? 22 : 16,
    wingspan: isTwin ? 12.7 : 10.4,
    length: isTwin ? 10.6 : 7.8,
    disposables: { geometries: geos, materials: localMats, textures: localTex },
  };
}

export interface CommercialAirlinerRig {
  root: THREE.Group;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

/**
 * Detailed scenery-only narrowbody commercial passenger airliner (NOT flyable).
 */
export function createCommercialAirlinerModel(
  mats: MaterialLibrary,
  maxAniso: number,
  livery: { primaryHex: string; stripeHex: string; tailColor: number },
  includeStairs = false,
): CommercialAirlinerRig {
  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const localTex: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const root = new THREE.Group();
  const fuseY = 3.55;

  const winTex = createCabinWindowStripTexture(maxAniso, livery.primaryHex, livery.stripeHex);
  localTex.push(winTex);

  const fuseMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: winTex,
      metalness: 0.24,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
    }),
  );
  const plainWhiteMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: livery.primaryHex,
      metalness: 0.22,
      roughness: 0.24,
      clearcoat: 0.9,
      envMapIntensity: 1.45,
    }),
  );
  const tailMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: livery.tailColor,
      metalness: 0.2,
      roughness: 0.26,
      clearcoat: 0.85,
      envMapIntensity: 1.35,
    }),
  );
  const wingGreyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd0d7de, metalness: 0.42, roughness: 0.32 }),
  );
  const darkMetal = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e2530, metalness: 0.65, roughness: 0.38 }),
  );
  const cockpitGlass = trackMat(
    new THREE.MeshPhysicalMaterial({ color: 0x0b1a2a, metalness: 0.2, roughness: 0.08, clearcoat: 1.0 }),
  );

  // Main cabin cylinder (side windows mapped cleanly around circumference)
  const fuseGeo = trackGeo(new THREE.CylinderGeometry(1.75, 1.75, 18.8, 20));
  fuseGeo.rotateZ(Math.PI / 2); // Align along X briefly to map window strip horizontally, then rotateY
  fuseGeo.rotateY(Math.PI / 2);
  const fuse = new THREE.Mesh(fuseGeo, fuseMat);
  fuse.position.set(0, fuseY, 0);
  fuse.castShadow = true;
  fuse.receiveShadow = true;
  root.add(fuse);

  // Rounded nose & radome
  const noseGeo = trackGeo(new THREE.SphereGeometry(1.75, 18, 12));
  noseGeo.scale(1.0, 0.96, 1.85);
  const nose = new THREE.Mesh(noseGeo, plainWhiteMat);
  nose.position.set(0, fuseY - 0.05, 9.4);
  nose.castShadow = true;
  root.add(nose);

  // Dark cockpit windscreen band
  const wsGeo = trackGeo(new THREE.BoxGeometry(2.05, 0.56, 1.25));
  const ws = new THREE.Mesh(wsGeo, cockpitGlass);
  ws.position.set(0, fuseY + 0.72, 10.75);
  ws.rotation.x = 0.52;
  root.add(ws);

  // Tapered rear fuselage tailcone
  const tailConeGeo = trackGeo(new THREE.CylinderGeometry(0.45, 1.75, 7.6, 18));
  tailConeGeo.rotateX(-Math.PI / 2);
  const tailCone = new THREE.Mesh(tailConeGeo, plainWhiteMat);
  tailCone.position.set(0, fuseY + 0.26, -13.0);
  tailCone.castShadow = true;
  root.add(tailCone);

  // Swept low wings + upturned winglets + twin turbofan engines
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.5, 0.36, 4.1)), wingGreyMat);
    wing.position.set(side * 7.8, fuseY - 0.65, -0.4);
    wing.rotation.y = side * -0.34;
    wing.rotation.z = side * 0.045;
    wing.castShadow = true;
    wing.receiveShadow = true;
    root.add(wing);

    const winglet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 1.95, 1.35)), tailMat);
    winglet.position.set(side * 14.3, fuseY + 0.55, -2.95);
    winglet.rotation.z = side * -0.24;
    winglet.rotation.y = side * -0.34;
    root.add(winglet);

    // Under-wing turbofan nacelle
    const nacX = side * 5.2;
    const nacGeo = trackGeo(new THREE.CylinderGeometry(0.95, 0.88, 3.85, 16));
    nacGeo.rotateX(Math.PI / 2);
    const nac = new THREE.Mesh(nacGeo, plainWhiteMat);
    nac.position.set(nacX, fuseY - 1.55, 1.65);
    nac.castShadow = true;
    root.add(nac);

    const lipGeo = trackGeo(new THREE.TorusGeometry(0.89, 0.11, 10, 18));
    const lip = new THREE.Mesh(lipGeo, mats.chromeMetal);
    lip.position.set(nacX, fuseY - 1.55, 3.55);
    root.add(lip);

    const fanCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.82, 0.82, 0.25, 14)), darkMetal);
    fanCore.rotation.x = Math.PI / 2;
    fanCore.position.set(nacX, fuseY - 1.55, 3.35);
    root.add(fanCore);

    // Engine pylon
    const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.9, 2.2)), wingGreyMat);
    pylon.position.set(nacX, fuseY - 0.95, 1.0);
    root.add(pylon);

    // Main landing gear bogie
    const mStrut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.13, 2.15, 8)), mats.chromeMetal);
    mStrut.position.set(side * 2.95, 1.65, -0.5);
    root.add(mStrut);
    [-0.36, 0.36].forEach((wx) => {
      const mw = createWheel(0.56, 0.32, mats.rubberTire, mats.chromeMetal, trackGeo);
      mw.position.set(side * 2.95 + wx, 0.56, -0.5);
      root.add(mw);
    });
  });

  // Swept vertical stabilizer + horizontal tailplanes
  const vTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 6.4, 4.4)), tailMat);
  vTail.position.set(0, fuseY + 3.85, -13.6);
  vTail.rotation.x = -0.45;
  vTail.castShadow = true;
  root.add(vTail);

  [-1, 1].forEach((side) => {
    const hTail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 0.22, 2.1)), wingGreyMat);
    hTail.position.set(side * 2.8, fuseY + 0.85, -14.2);
    hTail.rotation.y = side * -0.35;
    hTail.castShadow = true;
    root.add(hTail);
  });

  // Nose landing gear
  const nStrut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.1, 2.15, 8)), mats.chromeMetal);
  nStrut.position.set(0, 1.55, 8.85);
  root.add(nStrut);
  [-0.22, 0.22].forEach((wx) => {
    const nw = createWheel(0.42, 0.24, mats.rubberTire, mats.chromeMetal, trackGeo);
    nw.position.set(wx, 0.42, 8.85);
    root.add(nw);
  });

  // Subtle boarding air-stairs beside forward door for parked gate jets
  if (includeStairs) {
    const stairGrp = new THREE.Group();
    stairGrp.position.set(-2.3, 0, 6.8);
    const stairBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 0.65, 4.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 })),
    );
    stairBase.position.y = 0.48;
    stairGrp.add(stairBase);
    const ramp = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.25, 0.3, 4.6)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })),
    );
    ramp.position.set(0, 1.85, -0.15);
    ramp.rotation.x = 0.62;
    stairGrp.add(ramp);
    const hood = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.38, 1.15, 1.4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 })),
    );
    hood.position.set(0, 3.25, -1.55);
    stairGrp.add(hood);
    root.add(stairGrp);
  }

  return {
    root,
    disposables: { geometries: geos, materials: localMats, textures: localTex },
  };
}

export function createAirportServiceVehicle(
  mats: MaterialLibrary,
  kind: 'fuel' | 'tug' | 'fire' | 'followme',
): { group: THREE.Group; disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } } {
  const geos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const group = new THREE.Group();
  const bodyHex =
    kind === 'fire' ? 0xdc2626 : kind === 'fuel' ? 0xf8fafc : kind === 'followme' ? 0xfacc15 : 0xf59e0b;
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: bodyHex, roughness: 0.28, metalness: 0.25, clearcoat: 0.7 }),
  );
  const darkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }));
  const glassMat = trackMat(new THREE.MeshPhysicalMaterial({ color: 0x0f2537, roughness: 0.1, clearcoat: 1.0 }));
  const amberMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffb703 }));

  if (kind === 'fuel') {
    // Aviation fuel tanker truck
    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.85, 2.0)), paintMat);
    cab.position.set(0, 1.38, 2.55);
    cab.castShadow = true;
    group.add(cab);
    const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.72, 0.1)), glassMat);
    ws.position.set(0, 1.72, 3.55);
    group.add(ws);
    const tankGeo = trackGeo(new THREE.CylinderGeometry(1.05, 1.05, 4.9, 14));
    tankGeo.rotateX(Math.PI / 2);
    const tank = new THREE.Mesh(tankGeo, mats.chromeMetal);
    tank.scale.set(1.08, 0.9, 1.0);
    tank.position.set(0, 1.65, -1.0);
    tank.castShadow = true;
    group.add(tank);
    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.28, 0.24, 4.4)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })),
    );
    stripe.position.set(0, 1.65, -1.0);
    group.add(stripe);
    const beacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.14, 0.22)), amberMat);
    beacon.position.set(0, 2.38, 2.6);
    group.add(beacon);
    [-1.08, 1.08].forEach((wx) => {
      [2.2, -0.8, -2.4].forEach((wz) => {
        const w = createWheel(0.46, 0.3, mats.rubberTire, mats.chromeMetal, trackGeo);
        w.position.set(wx, 0.46, wz);
        group.add(w);
      });
    });
  } else if (kind === 'fire') {
    // Airport Rescue & Fire Fighting (ARFF) truck
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.65, 2.15, 7.2)), paintMat);
    body.position.set(0, 1.62, 0);
    body.castShadow = true;
    group.add(body);
    const stripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.7, 0.28, 7.24)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 })),
    );
    stripe.position.set(0, 1.48, 0);
    group.add(stripe);
    const ws = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.85, 0.12)), glassMat);
    ws.position.set(0, 2.02, 3.6);
    group.add(ws);
    const cannon = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 1.25, 8)), darkMat);
    cannon.rotation.x = Math.PI / 2 - 0.3;
    cannon.position.set(0, 2.95, 2.05);
    group.add(cannon);
    const lightbar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.18, 0.28)), amberMat);
    lightbar.position.set(0, 2.78, 2.8);
    group.add(lightbar);
    [-1.25, 1.25].forEach((wx) => {
      [2.2, -0.6, -2.2].forEach((wz) => {
        const w = createWheel(0.56, 0.36, mats.rubberTire, mats.chromeMetal, trackGeo);
        w.position.set(wx, 0.56, wz);
        group.add(w);
      });
    });
  } else if (kind === 'followme') {
    // Yellow Follow-Me utility SUV/pickup
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.72, 4.15)), paintMat);
    chassis.position.set(0, 0.78, 0);
    chassis.castShadow = true;
    group.add(chassis);
    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.68, 0.72, 1.95)), glassMat);
    cab.position.set(0, 1.46, 0.35);
    group.add(cab);
    const signBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.36, 0.14)), darkMat);
    signBoard.position.set(0, 2.02, -0.1);
    group.add(signBoard);
    const beacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.12, 0.18)), amberMat);
    beacon.position.set(0, 1.88, 0.6);
    group.add(beacon);
    [-0.92, 0.92].forEach((wx) => {
      [1.3, -1.3].forEach((wz) => {
        const w = createWheel(0.36, 0.24, mats.rubberTire, mats.chromeMetal, trackGeo);
        w.position.set(wx, 0.36, wz);
        group.add(w);
      });
    });
  } else {
    // Compact yellow baggage tug + 2 linked carts
    const tug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 0.85, 2.65)), paintMat);
    tug.position.set(0, 0.72, 2.4);
    tug.castShadow = true;
    group.add(tug);
    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.38, 0.1, 1.5)), darkMat);
    roof.position.set(0, 1.72, 2.1);
    group.add(roof);
    [-0.72, 0.72].forEach((wx) => {
      [3.15, 1.65].forEach((wz) => {
        const w = createWheel(0.28, 0.2, mats.rubberTire, mats.chromeMetal, trackGeo);
        w.position.set(wx, 0.28, wz);
        group.add(w);
      });
    });
    const bagColors = [0x0f766e, 0xb91c1c, 0x1d4ed8, 0x7c3aed, 0x475569];
    [-0.8, -3.5].forEach((cz, ci) => {
      const cart = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.16, 2.1)), darkMat);
      cart.position.set(0, 0.38, cz);
      cart.castShadow = true;
      group.add(cart);
      for (let bi = 0; bi < 3; bi++) {
        const bag = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.6, 0.44, 0.56)),
          trackMat(new THREE.MeshStandardMaterial({ color: bagColors[(ci * 3 + bi) % bagColors.length], roughness: 0.75 })),
        );
        bag.position.set((bi - 1) * 0.42, 0.68, cz + (bi % 2 === 0 ? -0.3 : 0.35));
        group.add(bag);
      }
      [-0.7, 0.7].forEach((wx) => {
        const w = createWheel(0.2, 0.14, mats.rubberTire, mats.chromeMetal, trackGeo);
        w.position.set(wx, 0.2, cz);
        group.add(w);
      });
    });
  }

  return { group, disposables: { geometries: geos, materials: localMats } };
}
