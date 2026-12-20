import * as THREE from 'three';
import { applyBoxWorldUVs, mergeStaticGroupMeshes } from './meshOptimizer';
import {
  createBananaTree,
  createPalmTree,
  createShadeTree,
  createVillageCow,
} from './models';
import {
  addArchitecturalWindow,
  addAutoShowroomWorkshop,
  addDetailedAcUnit,
  addHospitalComplex,
  addModernHouse,
  addOldHeritageBuilding,
  addPaneledDoorWithSteps,
  addPetrolPumpStation,
  addPlayground,
  addRailwayTrainSet,
  addRooftopEquipment,
  addSmallHouse,
  addSpecialtyShop,
  BuildingBuilderContext,
} from './worldBuildings';
import { LandmarkMarker, NeighborhoodZone } from './types';

export interface WorldExpansionData {
  zones: NeighborhoodZone[];
  landmarks: LandmarkMarker[];
  updateStreaming: (px: number, pz: number, viewDistance: number) => void;
}

interface WorldChunk {
  name: string;
  cx: number;
  cz: number;
  radius: number;
  group: THREE.Group;
}

export function buildWorldExpansion(
  ctx: BuildingBuilderContext,
  addTinHouse: (cx: number, cz: number, rotY: number, blueRoof?: boolean, targetParent?: THREE.Group) => void,
  addBench: (wx: number, wz: number, rotY: number, labelBn: string, labelEn: string, isPark?: boolean, targetParent?: THREE.Group) => void,
): WorldExpansionData {
  const chunks: WorldChunk[] = [];

  const createChunk = (name: string, cx: number, cz: number, radius: number): THREE.Group => {
    const group = new THREE.Group();
    group.name = `chunk_${name}`;
    ctx.worldGroup.add(group);
    chunks.push({ name, cx, cz, radius, group });
    return group;
  };

  // 1. EAST COMMERCIAL DISTRICT (Petrol Pump, Auto Showroom, City Hospital, Mobile & Supermarket)
  const eastComm = createChunk('east_commercial', 138, -6, 68);

  addPetrolPumpStation(ctx, eastComm, 116, -28, Math.PI / 2);
  addAutoShowroomWorkshop(ctx, eastComm, 178, 24, -Math.PI / 2);
  addHospitalComplex(ctx, eastComm, 180, -28, -Math.PI / 2);

  addSpecialtyShop(ctx, eastComm, {
    id: 'mobile_plaza',
    kind: 'mobile',
    cx: 86,
    cz: -20,
    rotY: 0,
    titleBn: 'গাজী মোবাইল ও গ্যাজেট জোন',
    titleEn: 'MOBILE & GADGET ZONE',
    bannerBg: '#0369a1',
    wallHex: 0xe2e8f0,
  });

  addSpecialtyShop(ctx, eastComm, {
    id: 'east_supermarket',
    kind: 'supermarket',
    cx: 96,
    cz: -41,
    rotY: Math.PI,
    titleBn: 'মেট্রো সুপার মার্কেট',
    titleEn: 'METRO SUPERMARKET',
    bannerBg: '#15803d',
    wallHex: 0xfef9c3,
  });

  addSpecialtyShop(ctx, eastComm, {
    id: 'east_electronics',
    kind: 'electronics',
    cx: 92,
    cz: 78,
    rotY: 0,
    titleBn: 'পপুলার ইলেকট্রনিক্স',
    titleEn: 'POPULAR ELECTRONICS',
    bannerBg: '#1e3a8a',
  });

  addModernHouse(ctx, eastComm, 118, 86, -Math.PI / 2, 4, 0x9a3412);
  addSmallHouse(ctx, eastComm, 86, 114, Math.PI, 2, 0xfde68a);
  addSmallHouse(ctx, eastComm, 116, 114, Math.PI, 1, 0xd6d3d1);

  // 2. EAST RESIDENTIAL & PLAYGROUND
  const eastRes = createChunk('east_residential', 162, -148, 68);

  addPlayground(ctx, eastRes, 182, -104);
  addModernHouse(ctx, eastRes, 172, -176, 0, 3, 0x0f766e);
  addModernHouse(ctx, eastRes, 196, -176, 0, 4, 0x991b1b);
  addSmallHouse(ctx, eastRes, 168, -195, Math.PI, 2, 0xfecdd3);
  addSmallHouse(ctx, eastRes, 190, -195, Math.PI, 2, 0xcbd5e1);
  addSmallHouse(ctx, eastRes, 116, -176, -Math.PI / 2, 2, 0xbfdbfe);
  addModernHouse(ctx, eastRes, 88, -176, 0, 4, 0x7c2d12);

  addSpecialtyShop(ctx, eastRes, {
    id: 'north_east_pharmacy',
    kind: 'pharmacy',
    cx: 88,
    cz: -124,
    rotY: 0,
    titleBn: 'লাইফলাইন ফার্মেসি',
    titleEn: 'LIFELINE PHARMACY',
    bannerBg: '#047857',
  });
  addModernHouse(ctx, eastRes, 118, -120, -Math.PI / 2, 3, 0x334155);

  // 3. NORTH HIGHWAY TERMINAL, BANK, HOTEL, RESTAURANT & SHOPS
  const northComm = createChunk('north_commercial', 0, -142, 68);

  // Inter-District Bus Terminal (আন্তঃজেলা বাস টার্মিনাল)
  const termGroup = new THREE.Group();
  termGroup.position.set(28, 0, -174);
  northComm.add(termGroup);

  const termPlatGeo = new THREE.BoxGeometry(24.6, 0.24, 12.6);
  ctx.extraGeometries.push(termPlatGeo);
  const termPlat = new THREE.Mesh(termPlatGeo, ctx.mats.concreteDrain);
  termPlat.position.y = 0.12;
  termPlat.receiveShadow = true;
  termGroup.add(termPlat);

  const termRoofGeo = new THREE.BoxGeometry(22.4, 0.2, 9.8);
  ctx.extraGeometries.push(termRoofGeo);
  const termRoof = new THREE.Mesh(termRoofGeo, ctx.mats.tinRoofBlue);
  termRoof.position.set(0, 4.5, -1.2);
  termRoof.rotation.x = 0.04;
  termRoof.castShadow = true;
  termGroup.add(termRoof);

  const colGeo = new THREE.BoxGeometry(0.32, 4.4, 0.32);
  const trussGeo = new THREE.BoxGeometry(0.16, 0.28, 9.2);
  const purlinGeo = new THREE.BoxGeometry(22.0, 0.14, 0.14);
  ctx.extraGeometries.push(colGeo, trussGeo, purlinGeo);
  for (const bx of [-9.2, -3.1, 3.1, 9.2]) {
    for (const bz of [-4.6, 2.4]) {
      const c = new THREE.Mesh(colGeo, ctx.mats.ironMetal);
      c.position.set(bx, 2.2, bz);
      c.castShadow = true;
      termGroup.add(c);
    }
    const truss = new THREE.Mesh(trussGeo, ctx.mats.ironMetal);
    truss.position.set(bx, 4.25, -1.1);
    termGroup.add(truss);
  }
  for (const pz of [-4.2, -1.1, 2.0]) {
    const purlin = new THREE.Mesh(purlinGeo, ctx.mats.ironMetal);
    purlin.position.set(0, 4.35, pz);
    termGroup.add(purlin);
  }

  // Multi-bay ticket counter booth with grilled teller windows + glass partition
  const ticketBoothGeo = new THREE.BoxGeometry(10.8, 2.95, 3.4);
  const boothPlinthGeo = new THREE.BoxGeometry(11.1, 0.35, 3.7);
  ctx.extraGeometries.push(ticketBoothGeo, boothPlinthGeo);
  const ticketBooth = new THREE.Mesh(ticketBoothGeo, ctx.mats.facades[1]);
  ticketBooth.position.set(0, 1.55, -3.5);
  ticketBooth.castShadow = true;
  const boothPlinth = new THREE.Mesh(boothPlinthGeo, ctx.mats.concreteWall);
  boothPlinth.position.set(0, 0.22, -3.5);
  termGroup.add(ticketBooth, boothPlinth);
  for (const wx of [-3.4, -1.1, 1.2, 3.5]) {
    addArchitecturalWindow(ctx, termGroup, wx, 1.68, -1.78, 0, { w: 1.25, h: 1.05, hasGrill: true, hasChajja: false, litInterior: true });
  }
  addDetailedAcUnit(ctx, termGroup, 5.45, 2.1, -3.5, Math.PI / 2);

  // Platform safety bollards along front edge
  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8);
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  ctx.extraGeometries.push(bollardGeo);
  ctx.extraMaterials.push(bollardMat);
  for (let px = -10.5; px <= 10.5; px += 3.5) {
    const bol = new THREE.Mesh(bollardGeo, bollardMat);
    bol.position.set(px, 0.65, 5.8);
    bol.castShadow = true;
    termGroup.add(bol);
  }
  ctx.regCollider(28, -177.5, 10.8, 3.4, 3.1);

  const termSign = ctx.makeSign('#1e3a8a', '#fde047', '#ffffff', 'আন্তঃজেলা বাস টার্মিনাল · কাউন্টার', 'INTER-DISTRICT BUS TERMINAL', 9.8, 1.38);
  termSign.position.set(0, 4.8, 3.8);
  termGroup.add(termSign);
  addBench(22, -169, 0, 'টার্মিনাল বেঞ্চ', 'Terminal Bench', true, northComm);
  addBench(34, -169, 0, 'টার্মিনাল বেঞ্চ', 'Terminal Bench', true, northComm);

  // Bank & Grand Hotel Building (-30, -176)
  const bankMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.35, clearcoat: 0.45 });
  const graniteBaseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.18 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.8 });
  ctx.extraMaterials.push(bankMat, graniteBaseMat, beaconMat);

  const bankGroup = new THREE.Group();
  bankGroup.position.set(-30, 0, -176);
  northComm.add(bankGroup);

  const bankGeo = new THREE.BoxGeometry(16, 15.8, 11);
  const bankPlinthGeo = new THREE.BoxGeometry(16.6, 3.4, 11.6);
  const spandrelGeo = new THREE.BoxGeometry(16.35, 0.42, 11.35);
  const finGeo = new THREE.BoxGeometry(0.45, 16.0, 11.45);
  const glassBayGeo = new THREE.BoxGeometry(2.65, 2.25, 0.14);
  const penthouseGeo = new THREE.BoxGeometry(7.2, 2.6, 5.4);
  ctx.extraGeometries.push(bankGeo, bankPlinthGeo, spandrelGeo, finGeo, glassBayGeo, penthouseGeo);

  const bankMesh = new THREE.Mesh(bankGeo, bankMat);
  bankMesh.position.set(0, 7.9, 0);
  bankMesh.castShadow = true;
  bankMesh.receiveShadow = true;
  const bankPlinth = new THREE.Mesh(bankPlinthGeo, graniteBaseMat);
  bankPlinth.position.set(0, 1.7, 0);
  bankPlinth.castShadow = true;
  bankPlinth.receiveShadow = true;
  bankGroup.add(bankMesh, bankPlinth);

  // Structural side/corner aluminum fins & floor spandrel bands + recessed mullioned glass bays
  for (const fx of [-7.85, -3.9, 3.9, 7.85]) {
    const fin = new THREE.Mesh(finGeo, graniteBaseMat);
    fin.position.set(fx, 8.0, 0);
    bankGroup.add(fin);
  }
  for (let f = 1; f <= 4; f++) {
    const spY = f * 3.1 + 0.5;
    const spandrel = new THREE.Mesh(spandrelGeo, bankMat);
    spandrel.position.set(0, spY, 0);
    bankGroup.add(spandrel);
    if (f < 4) {
      const bayY = spY + 1.55;
      for (const bx of [-5.85, -1.95, 1.95, 5.85]) {
        const gFront = new THREE.Mesh(glassBayGeo, ctx.mats.glassTinted);
        gFront.position.set(bx, bayY, 5.56);
        const gBack = new THREE.Mesh(glassBayGeo, ctx.mats.glassTinted);
        gBack.position.set(bx, bayY, -5.56);
        bankGroup.add(gFront, gBack);
      }
    }
  }

  // Grand ground-floor entrance canopy + revolving/double glass doors
  addPaneledDoorWithSteps(ctx, bankGroup, 0, 0.16, 5.82, 0, graniteBaseMat, true);
  addRooftopEquipment(ctx, bankGroup, 14.8, 9.6, 15.85, bankMat, false);
  const mechPenthouse = new THREE.Mesh(penthouseGeo, graniteBaseMat);
  mechPenthouse.position.set(2.8, 17.1, -1.6);
  mechPenthouse.castShadow = true;
  const beaconPole = new THREE.Mesh(colGeo, ctx.mats.chromeMetal);
  beaconPole.scale.set(0.3, 0.55, 0.3);
  beaconPole.position.set(6.2, 17.0, 3.6);
  const beaconOrb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), beaconMat);
  ctx.extraGeometries.push(beaconOrb.geometry);
  beaconOrb.position.set(6.2, 18.2, 3.6);
  bankGroup.add(mechPenthouse, beaconPole, beaconOrb);

  const bankSign = ctx.makeSign('#0f172a', '#38bdf8', '#ffffff', 'পদ্মা ব্যাংক ও হোটেল গ্র্যান্ড', 'CITY BANK & GRAND HOTEL', 9.4, 1.38);
  bankSign.position.set(-30, 4.2, -170.05);
  northComm.add(bankSign);
  ctx.regCollider(-30, -176, 16.4, 11.4, 15.8);

  // North Bazaar Specialty Shops
  addSpecialtyShop(ctx, northComm, {
    id: 'dhaka_restaurant',
    kind: 'restaurant',
    cx: -30,
    cz: -124,
    rotY: 0,
    titleBn: 'নবাবী বিরিয়ানি ও রেস্তোরাঁ',
    titleEn: 'NAWABI BIRYANI & RESTAURANT',
    bannerBg: '#991b1b',
    wallHex: 0xfef3c7,
  });

  addSpecialtyShop(ctx, northComm, {
    id: 'golden_bakery',
    kind: 'bakery',
    cx: 34,
    cz: -124,
    rotY: 0,
    titleBn: 'গোল্ডেন বেকারি ও পেস্ট্রি',
    titleEn: 'GOLDEN BAKERY & PASTRY',
    bannerBg: '#b45309',
    wallHex: 0xfde68a,
  });

  addSpecialtyShop(ctx, northComm, {
    id: 'fashion_house',
    kind: 'clothing',
    cx: -30,
    cz: -88,
    rotY: Math.PI,
    titleBn: 'উৎসব পাঞ্জাবি ও ফ্যাশন',
    titleEn: 'UTSHOB FASHION & CLOTHING',
    bannerBg: '#6d28d9',
  });

  addSpecialtyShop(ctx, northComm, {
    id: 'gents_parlor',
    kind: 'barber',
    cx: 34,
    cz: -88,
    rotY: Math.PI,
    titleBn: 'রয়েল জেন্টস সেলুন',
    titleEn: 'ROYAL GENTS BARBER SALON',
    bannerBg: '#0f766e',
  });

  // 4. WEST HERITAGE QUARTER & RAILWAY TRAIN
  const westHeritage = createChunk('west_heritage_rail', -108, -75, 76);

  addRailwayTrainSet(ctx, westHeritage, -133.2, 16);
  addOldHeritageBuilding(ctx, westHeritage, -92, -96, Math.PI / 2, 2);
  addOldHeritageBuilding(ctx, westHeritage, -92, -124, Math.PI / 2, 2);
  addOldHeritageBuilding(ctx, westHeritage, -92, -175, Math.PI / 2, 3);
  addSmallHouse(ctx, westHeritage, -116, -96, -Math.PI / 2, 1, 0xfef08a);
  addSmallHouse(ctx, westHeritage, -116, -124, -Math.PI / 2, 2, 0xe2e8f0);

  // 5. TRANS-RIVER BANGLADESHI VILLAGE (West of River Bridge at x = -235..-195)
  const villageWest = createChunk('trans_river_village', -222, 0, 72);

  addTinHouse(-201, -28, Math.PI / 2, false, villageWest);
  addTinHouse(-232, -46, 0.15, true, villageWest);
  addTinHouse(-201, 42, Math.PI / 2, true, villageWest);
  addTinHouse(-234, 64, -0.2, false, villageWest);
  addTinHouse(-230, -96, 0.3, false, villageWest);

  addSpecialtyShop(ctx, villageWest, {
    id: 'village_bazaar_shop',
    kind: 'fruit',
    cx: -198,
    cz: 22,
    rotY: -Math.PI / 2,
    titleBn: 'ওপার বাংলা গ্রামীণ স্টোর',
    titleEn: 'RIVERBANK VILLAGE GROCERY',
    bannerBg: '#166534',
    wallHex: 0xecfccb,
  });

  // Rural Village Pond + Paddy Fields
  const vPondGeo = new THREE.BoxGeometry(20, 0.14, 16);
  ctx.extraGeometries.push(vPondGeo);
  const vPond = new THREE.Mesh(vPondGeo, ctx.mats.water);
  vPond.position.set(-238, 0.04, 16);
  villageWest.add(vPond);

  const paddyGeo = new THREE.BoxGeometry(26, 0.18, 22);
  ctx.extraGeometries.push(paddyGeo);
  for (const [fx, fz] of [[-238, -76], [-238, 96]]) {
    const field = new THREE.Mesh(paddyGeo, ctx.mats.paddyGreen);
    field.position.set(fx, 0.08, fz);
    field.receiveShadow = true;
    villageWest.add(field);
  }

  for (const [cx, cz, yaw] of [[-228, -22, 0.8], [-224, 34, -0.5], [-236, -60, 1.2]]) {
    const cow = createVillageCow();
    cow.position.set(cx, 0, cz);
    cow.rotation.y = yaw;
    villageWest.add(cow);
  }

  for (const [tx, tz] of [[-202, -62], [-244, -12], [-244, 42], [-204, 86], [-228, 120]]) {
    const palm = createPalmTree(ctx.mats, 7.6);
    palm.position.set(tx, 0, tz);
    villageWest.add(palm);
  }
  for (const [bx, bz] of [[-214, -36], [-216, 48], [-226, 18]]) {
    const ban = createBananaTree();
    ban.position.set(bx, 0, bz);
    villageWest.add(ban);
  }
  for (const [sx, sz] of [[-198, -14], [-246, -42], [-202, 68]]) {
    const sh = createShadeTree(ctx.mats, 1.15);
    sh.position.set(sx, 0, sz);
    villageWest.add(sh);
  }

  // 6. SOUTH COLONY, WHOLESALE FRUIT MARKET & SOUTH LAKE PROMENADE
  const southMarketColony = createChunk('south_market_colony', -18, 152, 68);
  const southEastLake = createChunk('south_east_lake', 138, 145, 56);

  // Wholesale Fruit & Grocery Market (-92, 118)
  addSpecialtyShop(ctx, southMarketColony, {
    id: 'wholesale_fruit_aarot',
    kind: 'fruit',
    cx: -92,
    cz: 118,
    rotY: 0,
    titleBn: 'দক্ষিণ ফল ও কাঁচামাল আড়ত',
    titleEn: 'WHOLESALE FRUIT MARKET',
    bannerBg: '#15803d',
  });

  // Residential Colony Houses (mix of small & modern houses)
  addSmallHouse(ctx, southMarketColony, -22, 174, Math.PI, 2, 0xfef3c7);
  addSmallHouse(ctx, southMarketColony, 24, 174, Math.PI, 1, 0xdbeafe);
  addSmallHouse(ctx, southMarketColony, 44, 174, Math.PI, 2, 0xfde68a);
  addModernHouse(ctx, southMarketColony, -46, 174, Math.PI, 3, 0x0369a1);
  addModernHouse(ctx, southEastLake, 86, 174, Math.PI, 4, 0x7c2d12);
  addModernHouse(ctx, southEastLake, 118, 174, Math.PI, 3, 0x15803d);
  addSmallHouse(ctx, southEastLake, 86, 198, 0, 2, 0xe2e8f0);
  addSmallHouse(ctx, southEastLake, 116, 198, 0, 2, 0xfecaca);

  // East-South Lake Promenade (182, 102)
  const lakeBankGeo = applyBoxWorldUVs(new THREE.BoxGeometry(34, 0.14, 32), 34, 0.14, 32, 6);
  const lakeWaterGeo = new THREE.BoxGeometry(24, 0.16, 22);
  const lakeGhatGeo = new THREE.BoxGeometry(6.0, 0.34, 2.4);
  ctx.extraGeometries.push(lakeBankGeo, lakeWaterGeo, lakeGhatGeo);

  const lakeGroup = new THREE.Group();
  lakeGroup.position.set(182, 0, 102);
  southEastLake.add(lakeGroup);

  const lakeBank = new THREE.Mesh(lakeBankGeo, ctx.mats.grass);
  lakeBank.position.y = 0.07;
  lakeBank.receiveShadow = true;
  const lakeWater = new THREE.Mesh(lakeWaterGeo, ctx.mats.water);
  lakeWater.position.y = 0.11;
  const lakeGhat = new THREE.Mesh(lakeGhatGeo, ctx.mats.concreteWall);
  lakeGhat.position.set(-12.5, 0.2, 0);
  const lakeSign = ctx.makeSign('#0e7490', '#fef08a', '#ffffff', 'দক্ষিণ লেক পার্ক · ভ্রমণ স্থান', 'SOUTH LAKE PROMENADE', 6.4, 1.15);
  lakeSign.position.set(-13.5, 2.4, -12);
  lakeSign.rotation.y = -Math.PI / 2;
  lakeGroup.add(lakeBank, lakeWater, lakeGhat, lakeSign);

  addBench(167, 96, Math.PI / 2, 'লেকপাড় বেঞ্চ', 'Lake Promenade Bench', true, southEastLake);
  addBench(167, 108, Math.PI / 2, 'লেকপাড় বেঞ্চ', 'Lake Promenade Bench', true, southEastLake);
  for (const [lx, lz] of [[167, 88], [197, 88], [167, 116], [197, 116]]) {
    const p = createPalmTree(ctx.mats, 8.2);
    p.position.set(lx, 0, lz);
    southEastLake.add(p);
  }

  for (const ch of chunks) {
    const merged = mergeStaticGroupMeshes(ch.group, { disposeSourceGeometries: false });
    for (const m of merged) {
      ctx.extraGeometries.push(m.geometry);
    }
  }

  // Zones & Landmarks added by expansion
  const zones: NeighborhoodZone[] = [
    { id: 'east_commercial', nameBn: 'পূর্ব বাণিজ্যিক এলাকা', nameEn: 'East Commercial District', centerX: 145, centerZ: 0, radius: 55, ambience: 'highway' },
    { id: 'east_residential', nameBn: 'পূর্ব আবাসিক এলাকা', nameEn: 'East Residential & Field', centerX: 175, centerZ: -115, radius: 52, ambience: 'residential' },
    { id: 'north_terminal', nameBn: 'আন্তঃজেলা বাস টার্মিনাল', nameEn: 'North Bus Terminal & Plaza', centerX: 0, centerZ: -155, radius: 58, ambience: 'highway' },
    { id: 'west_heritage', nameBn: 'পুরান ঐতিহ্যবাহী পাড়া', nameEn: 'Old Heritage Quarter', centerX: -95, centerZ: -120, radius: 48, ambience: 'residential' },
    { id: 'trans_river_village', nameBn: 'নদীপারের গ্রামীণ জনপদ', nameEn: 'Trans-River Rural Village', centerX: -222, centerZ: 0, radius: 68, ambience: 'village' },
    { id: 'south_lake', nameBn: 'দক্ষিণ লেক ও কলোনি', nameEn: 'South Lake & Colony', centerX: 90, centerZ: 155, radius: 65, ambience: 'park' },
  ];

  const landmarks: LandmarkMarker[] = [
    { id: 'petrol_pump', nameBn: 'পদ্মা পেট্রোল ও সিএনজি পাম্প', nameEn: 'Highway Petrol & CNG Pump', x: 116, z: -28, category: 'fuel' },
    { id: 'auto_showroom', nameBn: 'রয়্যাল অটো শোরুম ও ওয়ার্কশপ', nameEn: 'Royal Auto Showroom & Workshop', x: 178, z: 24, category: 'garage' },
    { id: 'city_hospital', nameBn: 'সিটি জেনারেল হাসপাতাল', nameEn: 'City General Hospital', x: 180, z: -28, category: 'hospital' },
    { id: 'mobile_plaza', nameBn: 'গাজী মোবাইল ও গ্যাজেট জোন', nameEn: 'Mobile & Gadget Zone', x: 86, z: -20, category: 'shop' },
    { id: 'east_supermarket', nameBn: 'মেট্রো সুপার মার্কেট', nameEn: 'Metro Supermarket', x: 96, z: -41, category: 'market' },
    { id: 'north_terminal', nameBn: 'আন্তঃজেলা বাস টার্মিনাল', nameEn: 'Inter-District Bus Terminal', x: 28, z: -174, category: 'bus' },
    { id: 'dhaka_restaurant', nameBn: 'নবাবী বিরিয়ানি ও রেস্তোরাঁ', nameEn: 'Nawabi Biryani Restaurant', x: -30, z: -124, category: 'restaurant' },
    { id: 'golden_bakery', nameBn: 'গোল্ডেন বেকারি ও পেস্ট্রি', nameEn: 'Golden Bakery & Pastry', x: 34, z: -124, category: 'restaurant' },
    { id: 'playground_east', nameBn: 'সবুজ খেলার মাঠ', nameEn: 'East Football Playground', x: 182, z: -104, category: 'sports' },
    { id: 'south_lake_park', nameBn: 'দক্ষিণ লেক পার্ক', nameEn: 'South Lake Promenade', x: 182, z: 102, category: 'park' },
    { id: 'trans_river_bridge', nameBn: 'কেন্দ্রীয় নদী সেতু', nameEn: 'Central River Bridge', x: -161, z: 0, category: 'bridge' },
    { id: 'wholesale_fruit_aarot', nameBn: 'দক্ষিণ ফল ও কাঁচামাল আড়ত', nameEn: 'Wholesale Fruit Market', x: -92, z: 118, category: 'market' },
  ];

  const updateStreaming = (px: number, pz: number, viewDistance: number) => {
    for (const ch of chunks) {
      const dist = Math.hypot(ch.cx - px, ch.cz - pz);
      ch.group.visible = dist <= viewDistance + ch.radius;
    }
  };

  return {
    zones,
    landmarks,
    updateStreaming,
  };
}
