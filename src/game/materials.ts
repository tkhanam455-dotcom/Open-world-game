import * as THREE from 'three';
import {
  createAsphaltTexture,
  createBangladeshFlagTexture,
  createBrickSoilTexture,
  createBuildingFacadeTexture,
  createConcreteWallTexture,
  createContactShadowTexture,
  createCorrugatedTinTexture,
  createExposedBrickTexture,
  createFabricTexture,
  createGrassTuftTexture,
  createLeafClusterTexture,
  createMarbleTexture,
  createMosaicTileTexture,
  createPalmFrondTexture,
  createRealisticSoilTexture,
  createRickshawArtTexture,
  createSidewalkTexture,
  createTreeBarkTexture,
  createWaterNormalTexture,
  createWoodTexture,
  PbrTextureSet,
} from './textures';

import { GraphicsQuality } from './types';

export interface AtmosphereShaderState {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  nightStrength: number;
  windStrength: number;
  lightning: number;
}

export interface MaterialLibrary {
  asphaltRoad: THREE.MeshStandardMaterial;
  asphaltPlain: THREE.MeshStandardMaterial;
  sidewalk: THREE.MeshStandardMaterial;
  brickRoad: THREE.MeshStandardMaterial;
  villageDirt: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  concreteWall: THREE.MeshStandardMaterial;
  concreteDrain: THREE.MeshStandardMaterial;
  exposedBrick: THREE.MeshStandardMaterial;
  tinRoofSilver: THREE.MeshStandardMaterial;
  tinRoofBlue: THREE.MeshStandardMaterial;
  tinRoofRust: THREE.MeshStandardMaterial;
  woodWarm: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  treeBark: THREE.MeshStandardMaterial;
  mosaicTile: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  ironMetal: THREE.MeshStandardMaterial;
  chromeMetal: THREE.MeshStandardMaterial;
  rubberTire: THREE.MeshStandardMaterial;
  glassTinted: THREE.MeshPhysicalMaterial;
  mosqueMarble: THREE.MeshStandardMaterial;
  mosqueDomeGold: THREE.MeshStandardMaterial;
  flagMat: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  facades: THREE.MeshStandardMaterial[];
  rickshawCanopies: THREE.MeshStandardMaterial[];
  cngGreen: THREE.MeshPhysicalMaterial;
  cngYellow: THREE.MeshStandardMaterial;
  busBodyRed: THREE.MeshPhysicalMaterial;
  busBodyGreen: THREE.MeshPhysicalMaterial;
  headlightGlow: THREE.MeshStandardMaterial;
  taillightGlow: THREE.MeshStandardMaterial;
  warmBulb: THREE.MeshStandardMaterial;
  streetLampGlow: THREE.MeshStandardMaterial;
  rflRed: THREE.MeshStandardMaterial;
  rflBlue: THREE.MeshStandardMaterial;
  paddyGreen: THREE.MeshStandardMaterial;
  leafCluster: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  grassTuft: THREE.MeshStandardMaterial;
  fabricSet: PbrTextureSet;
  attachPuddleReflectionShader: (mat: THREE.MeshPhysicalMaterial) => void;
  applyQualityTier: (quality: GraphicsQuality) => void;
  updateDynamicState: (
    elapsed: number,
    rainWetness: number,
    nightStrength: number,
    rainIntensity?: number,
    atm?: AtmosphereShaderState,
  ) => void;
  dispose: () => void;
}

export function createMaterialLibrary(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): MaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const trackPbr = (set: PbrTextureSet): PbrTextureSet => {
    trackTex(set.map);
    trackTex(set.normalMap);
    trackTex(set.roughnessMap);
    if (set.emissiveMap) trackTex(set.emissiveMap);
    return set;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const roadData = trackPbr(createAsphaltTexture(maxAniso, true));
  const roadPlainData = trackPbr(createAsphaltTexture(maxAniso, false));
  const sidewalkData = trackPbr(createSidewalkTexture(maxAniso));
  const brickRoadData = trackPbr(createBrickSoilTexture(maxAniso, false));
  const dirtData = trackPbr(createBrickSoilTexture(maxAniso, true));
  const soilData = trackPbr(createRealisticSoilTexture(maxAniso));
  const concreteData = trackPbr(createConcreteWallTexture(maxAniso, '#bfb6a7', 2, 2));
  const drainData = trackPbr(createConcreteWallTexture(maxAniso, '#4a4f4a', 1, 6));
  const exposedBrickData = trackPbr(createExposedBrickTexture(maxAniso, 2, 2));
  const woodWarmData = trackPbr(createWoodTexture(maxAniso, false));
  const woodDarkData = trackPbr(createWoodTexture(maxAniso, true));
  const treeBarkData = trackPbr(createTreeBarkTexture(maxAniso));
  const mosaicData = trackPbr(createMosaicTileTexture(maxAniso));
  const marbleData = trackPbr(createMarbleTexture(maxAniso));
  const waterNormal = trackTex(createWaterNormalTexture(maxAniso));

  const tinSilver = trackPbr(createCorrugatedTinTexture(maxAniso, '#7e8994', 0.42));
  const tinBlue = trackPbr(createCorrugatedTinTexture(maxAniso, '#335d82', 0.28));
  const tinRust = trackPbr(createCorrugatedTinTexture(maxAniso, '#6b5243', 0.85));

  const flagTex = trackTex(createBangladeshFlagTexture(maxAniso));
  const shadowTex = trackTex(createContactShadowTexture());
  const leafClusterTex = trackTex(createLeafClusterTexture(maxAniso));
  const palmFrondTex = trackTex(createPalmFrondTexture(maxAniso));
  const grassTuftTex = trackTex(createGrassTuftTexture(maxAniso));
  const fabricSet = trackPbr(createFabricTexture(maxAniso));

  const sharedWetUniforms = {
    uRainWetness: { value: 0 },
    uRainIntensity: { value: 0 },
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
    uSunColor: { value: new THREE.Color(0xffe9c2) },
    uSkyTop: { value: new THREE.Color(0x1f66b8) },
    uSkyHorizon: { value: new THREE.Color(0xb6dcf0) },
    uNight: { value: 0 },
    uWindStrength: { value: 0.14 },
    uLightning: { value: 0 },
    uReflectionBoost: { value: 1.0 },
    uUltraMode: { value: 0.0 },
  };

  const attachWetRoadShader = (mat: THREE.MeshStandardMaterial) => {
    mat.customProgramCacheKey = () => 'city-wet-asphalt-v3';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRainWetness = sharedWetUniforms.uRainWetness;
      shader.uniforms.uRainIntensity = sharedWetUniforms.uRainIntensity;
      shader.uniforms.uTime = sharedWetUniforms.uTime;
      shader.uniforms.uSunDir = sharedWetUniforms.uSunDir;
      shader.uniforms.uSunColor = sharedWetUniforms.uSunColor;
      shader.uniforms.uSkyTop = sharedWetUniforms.uSkyTop;
      shader.uniforms.uSkyHorizon = sharedWetUniforms.uSkyHorizon;
      shader.uniforms.uNight = sharedWetUniforms.uNight;
      shader.uniforms.uLightning = sharedWetUniforms.uLightning;
      shader.uniforms.uReflectionBoost = sharedWetUniforms.uReflectionBoost;
      shader.uniforms.uUltraMode = sharedWetUniforms.uUltraMode;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWetWorldPos;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vWetWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uRainWetness;
           uniform float uRainIntensity;
           uniform float uTime;
           uniform vec3 uSunDir;
           uniform vec3 uSunColor;
           uniform vec3 uSkyTop;
           uniform vec3 uSkyHorizon;
           uniform float uNight;
           uniform float uLightning;
           uniform float uReflectionBoost;
           uniform float uUltraMode;
           varying vec3 vWetWorldPos;
           float wetPuddleHash(vec2 p) {
             float a = sin(p.x * 0.21 + p.y * 0.16);
             float b = cos(p.x * 0.39 - p.y * 0.34);
             float c = sin(p.x * 0.77 + p.y * 0.61);
             return clamp((a + b * 0.7 + c * 0.42) * 0.27 + 0.5, 0.0, 1.0);
           }
           float wetRipplePulse(vec2 p, float t) {
             vec2 cell = fract(p * 0.62) - 0.5;
             vec2 id = floor(p * 0.62);
             float phase = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453 + t * 1.48);
             float d = length(cell);
             float ring = smoothstep(0.052, 0.0, abs(d - phase * 0.46));
             return ring * (1.0 - phase);
           }`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           float puddleField = wetPuddleHash(vWetWorldPos.xz);
           float puddleMask = smoothstep(0.45, 0.70, puddleField) * uRainWetness;
           float rippleVal = uRainIntensity > 0.05 ? wetRipplePulse(vWetWorldPos.xz, uTime) * uRainIntensity * puddleMask : 0.0;
           // Realistic porous bitumen darkening when damp/wet
           diffuseColor.rgb *= mix(1.0, 0.52, uRainWetness * 0.74 + puddleMask * 0.26);
           diffuseColor.rgb += vec3(0.16, 0.19, 0.24) * rippleVal * 0.62;`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
           float wetField = wetPuddleHash(vWetWorldPos.xz);
           float wetMask = smoothstep(0.44, 0.69, wetField) * uRainWetness;
           float roughRipple = uRainIntensity > 0.05 ? wetRipplePulse(vWetWorldPos.xz + vec2(0.8, 1.3), uTime) * uRainIntensity * wetMask : 0.0;
           roughnessFactor = mix(roughnessFactor, 0.12, uRainWetness * 0.80);
           roughnessFactor = mix(roughnessFactor, 0.025, wetMask);
           roughnessFactor = clamp(roughnessFactor + roughRipple * 0.15, 0.02, 1.0);`,
        )
        .replace(
          '#include <opaque_fragment>',
          `if (uRainWetness > 0.03) {
             vec3 wView = normalize(cameraPosition - vWetWorldPos);
             vec3 wRefl = reflect(-wView, vec3(0.0, 1.0, 0.0));
             float wF = pow(1.0 - max(wView.y, 0.0), 3.6);
             float wPuddle = smoothstep(0.43, 0.70, wetPuddleHash(vWetWorldPos.xz)) * uRainWetness;
             float reflAmt = (wF * 0.42 * uRainWetness + wPuddle * (0.28 + 0.52 * wF)) * uReflectionBoost;
             vec3 skyRefl = mix(uSkyHorizon, uSkyTop, clamp(wRefl.y * 1.4, 0.0, 1.0));
             float sunSpec = pow(max(dot(wRefl, normalize(uSunDir)), 0.0), mix(18.0, 96.0, wPuddle)) * (1.0 - uNight * 0.88);
             vec3 warmStreet = vec3(1.0, 0.68, 0.30) * uNight * (0.14 + 0.24 * sin(vWetWorldPos.z * 0.19) * cos(vWetWorldPos.x * 0.17));
             vec3 reflCol = skyRefl + uSunColor * sunSpec * 1.35 + warmStreet + vec3(0.62, 0.74, 1.0) * uLightning * 0.65;
             if (uUltraMode > 0.5) {
               // Ultra-only deeper mirror reflections, sharp solar glints & golden night streetlight streaks
               float uSunSharp = pow(max(dot(wRefl, normalize(uSunDir)), 0.0), mix(42.0, 220.0, wPuddle)) * (1.0 - uNight * 0.88);
               float uStreak = pow(max(0.0, sin(vWetWorldPos.z * 0.24) * cos(vWetWorldPos.x * 0.18)), 3.0);
               reflCol += uSunColor * uSunSharp * 2.1 + vec3(1.0, 0.72, 0.34) * uNight * uStreak * 0.48 * wF;
               reflAmt = clamp(reflAmt * 1.32, 0.0, 0.94);
             }
             outgoingLight = mix(outgoingLight, max(outgoingLight, reflCol * (uUltraMode > 0.5 ? 1.06 : 0.92)), clamp(reflAmt * 0.62, 0.0, uUltraMode > 0.5 ? 0.86 : 0.68));
           } else if (uUltraMode > 0.5) {
             // Ultra-only subtle dry-asphalt grazing sheen & mineral aggregate sunlight sparkle
             vec3 dView = normalize(cameraPosition - vWetWorldPos);
             vec3 dRefl = reflect(-dView, vec3(0.0, 1.0, 0.0));
             float dGraz = pow(1.0 - max(dView.y, 0.0), 4.4);
             float grain = fract(sin(dot(floor(vWetWorldPos.xz * 26.0), vec2(12.9898, 78.233))) * 43758.5453);
             float dSun = pow(max(dot(dRefl, normalize(uSunDir)), 0.0), 36.0) * (1.0 - uNight * 0.85);
             float sparkle = step(0.965, grain) * dSun * 1.35;
             vec3 dSky = mix(uSkyHorizon, uSkyTop, clamp(dRefl.y * 1.2, 0.0, 1.0));
             outgoingLight += (dSky * dGraz * 0.11 + uSunColor * (dSun * 0.16 + sparkle)) * (1.0 - uNight * 0.5);
           }
           #include <opaque_fragment>`,
        );
    };
  };

  const attachPuddleReflectionShader = (mat: THREE.MeshPhysicalMaterial) => {
    mat.customProgramCacheKey = () => 'city-puddle-refl-v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedWetUniforms.uTime;
      shader.uniforms.uRainIntensity = sharedWetUniforms.uRainIntensity;
      shader.uniforms.uSunDir = sharedWetUniforms.uSunDir;
      shader.uniforms.uSunColor = sharedWetUniforms.uSunColor;
      shader.uniforms.uSkyTop = sharedWetUniforms.uSkyTop;
      shader.uniforms.uSkyHorizon = sharedWetUniforms.uSkyHorizon;
      shader.uniforms.uNight = sharedWetUniforms.uNight;
      shader.uniforms.uLightning = sharedWetUniforms.uLightning;
      shader.uniforms.uReflectionBoost = sharedWetUniforms.uReflectionBoost;
      shader.uniforms.uUltraMode = sharedWetUniforms.uUltraMode;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vPuddleWorldPos;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vPuddleWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uRainIntensity;
           uniform vec3 uSunDir;
           uniform vec3 uSunColor;
           uniform vec3 uSkyTop;
           uniform vec3 uSkyHorizon;
           uniform float uNight;
           uniform float uLightning;
           uniform float uReflectionBoost;
           uniform float uUltraMode;
           varying vec3 vPuddleWorldPos;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_NORMALMAP_TANGENTSPACE
             vec2 pUvA = vNormalMapUv * 2.2 + vec2(uTime * 0.018, uTime * 0.011);
             vec2 pUvB = vNormalMapUv * 3.1 - vec2(uTime * 0.014, uTime * 0.019);
             vec3 pNA = texture2D(normalMap, pUvA).xyz * 2.0 - 1.0;
             vec3 pNB = texture2D(normalMap, pUvB).xyz * 2.0 - 1.0;
             float pScale = 0.22 + uRainIntensity * 0.52;
             vec3 pN = normalize(vec3((pNA.xy + pNB.xy) * 0.5 * pScale, 1.0));
             normal = normalize(tbn * pN);
           #endif`,
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 pv = normalize(cameraPosition - vPuddleWorldPos);
           vec3 pr = reflect(-pv, normalize(vec3(sin(vPuddleWorldPos.x * 2.0 + uTime * 1.4) * 0.015, 1.0, cos(vPuddleWorldPos.z * 2.0 + uTime * 1.2) * 0.015)));
           float pF = 0.14 + 0.86 * pow(1.0 - max(pv.y, 0.0), 4.0);
           vec3 pSky = mix(uSkyHorizon, uSkyTop, clamp(pr.y * 1.35, 0.0, 1.0));
           float pSun = pow(max(dot(pr, normalize(uSunDir)), 0.0), 120.0) * (1.0 - uNight * 0.9);
           vec3 pLit = pSky * 0.95 + uSunColor * pSun * 2.2 + vec3(0.7, 0.82, 1.0) * uLightning * 0.9;
           if (uUltraMode > 0.5) {
             float pSharp = pow(max(dot(pr, normalize(uSunDir)), 0.0), 320.0) * (1.0 - uNight * 0.9);
             pLit = pSky * 1.12 + uSunColor * (pSun * 2.4 + pSharp * 3.6) + vec3(0.7, 0.82, 1.0) * uLightning * 1.0;
           }
           outgoingLight = mix(outgoingLight, pLit, clamp(pF * (uUltraMode > 0.5 ? 0.92 : 0.78) * uReflectionBoost, 0.0, uUltraMode > 0.5 ? 0.96 : 0.88));
           #include <opaque_fragment>`,
        );
    };
  };

  const asphaltRoad = trackMat(
    new THREE.MeshStandardMaterial({
      map: roadData.map,
      normalMap: roadData.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: roadData.roughnessMap,
      roughness: 0.95,
      metalness: 0.06,
      envMapIntensity: 1.0,
    }),
  );
  attachWetRoadShader(asphaltRoad);

  const asphaltPlain = trackMat(
    new THREE.MeshStandardMaterial({
      map: roadPlainData.map,
      normalMap: roadPlainData.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: roadPlainData.roughnessMap,
      roughness: 0.96,
      metalness: 0.05,
      envMapIntensity: 0.95,
    }),
  );
  attachWetRoadShader(asphaltPlain);

  const sidewalk = trackMat(
    new THREE.MeshStandardMaterial({
      map: sidewalkData.map,
      normalMap: sidewalkData.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: sidewalkData.roughnessMap,
      roughness: 0.95,
      metalness: 0.02,
      envMapIntensity: 0.75,
    }),
  );

  const brickRoad = trackMat(
    new THREE.MeshStandardMaterial({
      map: brickRoadData.map,
      normalMap: brickRoadData.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: brickRoadData.roughnessMap,
      roughness: 0.95,
      metalness: 0.02,
      envMapIntensity: 0.7,
    }),
  );

  const villageDirt = trackMat(
    new THREE.MeshStandardMaterial({
      map: dirtData.map,
      normalMap: dirtData.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: dirtData.roughnessMap,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.55,
    }),
  );

  const grass = trackMat(
    new THREE.MeshStandardMaterial({
      map: soilData.map,
      normalMap: soilData.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: soilData.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.55,
    }),
  );

  const water = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f3b3c,
      normalMap: waterNormal,
      normalScale: new THREE.Vector2(0.68, 0.68),
      roughness: 0.05,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      ior: 1.333,
      reflectivity: 1.0,
      envMapIntensity: 2.1,
      transparent: true,
      opacity: 0.92,
    }),
  );
  water.customProgramCacheKey = () => 'city-water-ripples-v2';
  water.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedWetUniforms.uTime;
    shader.uniforms.uRainIntensity = sharedWetUniforms.uRainIntensity;
    shader.uniforms.uSunDir = sharedWetUniforms.uSunDir;
    shader.uniforms.uSunColor = sharedWetUniforms.uSunColor;
    shader.uniforms.uSkyTop = sharedWetUniforms.uSkyTop;
    shader.uniforms.uSkyHorizon = sharedWetUniforms.uSkyHorizon;
    shader.uniforms.uNight = sharedWetUniforms.uNight;
    shader.uniforms.uLightning = sharedWetUniforms.uLightning;
    shader.uniforms.uReflectionBoost = sharedWetUniforms.uReflectionBoost;
    shader.uniforms.uUltraMode = sharedWetUniforms.uUltraMode;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWaterWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uRainIntensity;
         uniform vec3 uSunDir;
         uniform vec3 uSunColor;
         uniform vec3 uSkyTop;
         uniform vec3 uSkyHorizon;
         uniform float uNight;
         uniform float uLightning;
         uniform float uReflectionBoost;
         uniform float uUltraMode;
         varying vec3 vWaterWorldPos;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#ifdef USE_NORMALMAP_TANGENTSPACE
           vec2 uvA = vNormalMapUv + vec2(uTime * 0.024, uTime * 0.015);
           vec2 uvB = vNormalMapUv * 1.65 - vec2(uTime * 0.019, uTime * 0.027);
           vec2 uvC = vNormalMapUv * 3.1 + vec2(-uTime * 0.012, uTime * 0.021);
           vec3 mapNA = texture2D(normalMap, uvA).xyz * 2.0 - 1.0;
           vec3 mapNB = texture2D(normalMap, uvB).xyz * 2.0 - 1.0;
           vec3 mapNC = texture2D(normalMap, uvC).xyz * 2.0 - 1.0;
           float rainAmp = 1.0 + uRainIntensity * 0.65;
           vec3 mapN = normalize(vec3((mapNA.xy * 0.5 + mapNB.xy * 0.35 + mapNC.xy * 0.22) * normalScale * rainAmp, 1.0));
           normal = normalize(tbn * mapN);
         #endif`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 wv = normalize(cameraPosition - vWaterWorldPos);
         // Dual-harmonic wave normal in world space for camera-tracking Fresnel reflections & sun glitter
         vec2 wp = vWaterWorldPos.xz;
         float waveX = cos(wp.x * 0.95 + uTime * 1.6) * 0.045 + sin(wp.y * 1.45 - uTime * 1.9) * 0.035;
         float waveZ = sin(wp.z * 1.05 + uTime * 1.4) * 0.045 + cos(wp.x * 1.65 + uTime * 2.1) * 0.035;
         float rainRipple = uRainIntensity * 0.08 * sin(length(fract(wp * 0.55) - 0.5) * 42.0 - uTime * 9.0);
         vec3 wNorm = normalize(vec3(waveX + rainRipple, 1.0, waveZ - rainRipple));
         vec3 wRefl = reflect(-wv, wNorm);
         float fresnel = 0.08 + 0.92 * pow(1.0 - max(dot(wv, wNorm), 0.0), 4.2);
         vec3 skyRefl = mix(uSkyHorizon, uSkyTop, clamp(wRefl.y * 1.45, 0.0, 1.0));
         // Rich deep emerald/teal Beer-Lambert tint vs bright horizon sky reflection
         vec3 deepCol = mix(vec3(0.03, 0.16, 0.17), vec3(0.015, 0.04, 0.06), uNight);
         vec3 sunDirN = normalize(uSunDir);
         float sunGlitterBroad = pow(max(dot(wRefl, sunDirN), 0.0), 28.0) * 0.45 * (1.0 - uNight * 0.9);
         float sunGlitterCore = pow(max(dot(wRefl, sunDirN), 0.0), 180.0) * 2.2 * (1.0 - uNight * 0.92);
         vec3 reflMix = mix(deepCol, skyRefl, clamp(fresnel * 0.88 * uReflectionBoost, 0.0, 0.90));
         reflMix += uSunColor * (sunGlitterBroad + sunGlitterCore) * uReflectionBoost;
         reflMix += vec3(0.55, 0.72, 1.0) * uLightning * 0.7;
         if (uUltraMode > 0.5) {
           // Ultra-only shimmering water caustics, deeper emerald-teal clarity & diamond solar sparkle
           float caustA = sin(wp.x * 1.9 + uTime * 2.1 + cos(wp.y * 1.6 - uTime * 1.3));
           float caustB = cos(wp.y * 2.3 - uTime * 1.8 + sin(wp.x * 2.1 + uTime * 1.5));
           float caust = pow(clamp((caustA * caustB) * 0.5 + 0.5, 0.0, 1.0), 4.0) * (1.0 - uNight * 0.78);
           float diamondGlint = pow(max(dot(wRefl, sunDirN), 0.0), 420.0) * 4.2 * (1.0 - uNight * 0.92);
           vec3 ultraDeep = mix(vec3(0.02, 0.22, 0.25), vec3(0.01, 0.04, 0.08), uNight);
           vec3 ultraRefl = mix(ultraDeep, skyRefl * 1.12, clamp(fresnel * 0.96, 0.0, 0.95));
           ultraRefl += vec3(0.18, 0.54, 0.52) * caust * (1.0 - fresnel * 0.65) * 0.42;
           ultraRefl += uSunColor * (sunGlitterBroad * 1.1 + sunGlitterCore * 1.35 + diamondGlint);
           ultraRefl += vec3(0.62, 0.78, 1.0) * uLightning * 0.85;
           reflMix = ultraRefl;
         }
         outgoingLight = mix(outgoingLight, reflMix, clamp((uUltraMode > 0.5 ? 0.58 : 0.45) + fresnel * 0.48, 0.0, uUltraMode > 0.5 ? 0.96 : 0.92));
         #include <opaque_fragment>`,
      );
  };

  const concreteWall = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteData.map,
      normalMap: concreteData.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: concreteData.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.7,
    }),
  );

  const concreteDrain = trackMat(
    new THREE.MeshStandardMaterial({
      map: drainData.map,
      normalMap: drainData.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: drainData.roughnessMap,
      roughness: 0.94,
      metalness: 0.04,
      envMapIntensity: 0.65,
    }),
  );

  const exposedBrick = trackMat(
    new THREE.MeshStandardMaterial({
      map: exposedBrickData.map,
      normalMap: exposedBrickData.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: exposedBrickData.roughnessMap,
      roughness: 0.95,
      metalness: 0.02,
      envMapIntensity: 0.65,
    }),
  );

  const tinRoofSilver = trackMat(
    new THREE.MeshStandardMaterial({
      map: tinSilver.map,
      normalMap: tinSilver.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: tinSilver.roughnessMap,
      roughness: 0.85,
      metalness: 0.66,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide,
    }),
  );

  const tinRoofBlue = trackMat(
    new THREE.MeshStandardMaterial({
      map: tinBlue.map,
      normalMap: tinBlue.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: tinBlue.roughnessMap,
      roughness: 0.82,
      metalness: 0.56,
      envMapIntensity: 1.2,
      side: THREE.DoubleSide,
    }),
  );

  const tinRoofRust = trackMat(
    new THREE.MeshStandardMaterial({
      map: tinRust.map,
      normalMap: tinRust.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: tinRust.roughnessMap,
      roughness: 0.96,
      metalness: 0.36,
      envMapIntensity: 0.85,
      side: THREE.DoubleSide,
    }),
  );

  const woodWarm = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodWarmData.map,
      normalMap: woodWarmData.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: woodWarmData.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.65,
    }),
  );

  const woodDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodDarkData.map,
      normalMap: woodDarkData.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: woodDarkData.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.65,
    }),
  );

  const treeBark = trackMat(
    new THREE.MeshStandardMaterial({
      map: treeBarkData.map,
      normalMap: treeBarkData.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: treeBarkData.roughnessMap,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.52,
    }),
  );

  const mosaicTile = trackMat(
    new THREE.MeshStandardMaterial({
      map: mosaicData.map,
      normalMap: mosaicData.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: mosaicData.roughnessMap,
      roughness: 0.72,
      metalness: 0.05,
      envMapIntensity: 1.15,
    }),
  );

  const bamboo = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodWarmData.map,
      color: 0xc8b478,
      normalMap: woodWarmData.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.76,
      metalness: 0.0,
      envMapIntensity: 0.65,
    }),
  );

  const ironMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a2f36,
      roughness: 0.4,
      metalness: 0.84,
      envMapIntensity: 1.2,
    }),
  );

  const chromeMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeaf0f6,
      roughness: 0.09,
      metalness: 0.98,
      envMapIntensity: 1.95,
    }),
  );

  const rubberTire = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161719,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  const glassTinted = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x9bd2e8,
      roughness: 0.035,
      metalness: 0.18,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      ior: 1.52,
      reflectivity: 1.0,
      envMapIntensity: 2.05,
    }),
  );
  void isSoftwareGl;

  const mosqueMarble = trackMat(
    new THREE.MeshStandardMaterial({
      map: marbleData.map,
      normalMap: marbleData.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: marbleData.roughnessMap,
      roughness: 0.8,
      metalness: 0.06,
      envMapIntensity: 1.15,
    }),
  );

  const mosqueDomeGold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9a83e,
      roughness: 0.2,
      metalness: 0.9,
      envMapIntensity: 1.5,
    }),
  );

  const flagMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: flagTex,
      roughness: 0.72,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const contactShadow = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );

  const facadeConfigs: [string, string, number][] = [
    ['#d8cbb8', '#a39784', 4],
    ['#c89c84', '#9e725c', 5],
    ['#b9c7c4', '#7e918e', 3],
    ['#dfd4b7', '#ad9c7b', 4],
    ['#c7b7b4', '#8b7977', 5],
  ];

  const facades = facadeConfigs.map(([wall, accent, floors]) => {
    const texSet = trackPbr(createBuildingFacadeTexture(maxAniso, wall, accent, floors));
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: texSet.map,
        normalMap: texSet.normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: texSet.roughnessMap,
        roughness: 0.94,
        metalness: 0.12,
        emissive: new THREE.Color(0xffbe6e),
        emissiveMap: texSet.emissiveMap,
        emissiveIntensity: 0.08,
        envMapIntensity: 1.25,
      }),
    );
    // Subtle street-level ambient occlusion grounding so buildings sit heavily into the sidewalk
    mat.customProgramCacheKey = () => 'city-facade-ao-v1';
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vFacadeWorldY;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vFacadeWorldY = (modelMatrix * vec4(transformed, 1.0)).y;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying float vFacadeWorldY;`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           float groundAo = mix(0.68, 1.0, smoothstep(0.0, 2.6, vFacadeWorldY));
           diffuseColor.rgb *= groundAo;`,
        );
    };
    return mat;
  });

  const rickshawCanopies = [0, 1, 2].map((variant) => {
    const tex = trackTex(createRickshawArtTexture(maxAniso, variant));
    return trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.56,
        metalness: 0.08,
        envMapIntensity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
  });

  const cngGreen = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0e753d,
      roughness: 0.24,
      metalness: 0.62,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.45,
    }),
  );

  const cngYellow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b422,
      roughness: 0.42,
      metalness: 0.14,
      envMapIntensity: 1.0,
    }),
  );

  const busBodyRed = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb92228,
      roughness: 0.28,
      metalness: 0.5,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.35,
    }),
  );

  const busBodyGreen = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x16683f,
      roughness: 0.28,
      metalness: 0.5,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.35,
    }),
  );

  const headlightGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffe4a0,
      emissiveIntensity: 0.25,
      roughness: 0.16,
      metalness: 0.15,
    }),
  );

  const taillightGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );

  const warmBulb = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffb84d,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    }),
  );

  const streetLampGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe8b0,
      emissive: 0xffb347,
      emissiveIntensity: 0.12,
      roughness: 0.22,
    }),
  );

  const rflRed = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.28,
      metalness: 0.06,
      envMapIntensity: 1.1,
    }),
  );

  const rflBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.28,
      metalness: 0.06,
      envMapIntensity: 1.1,
    }),
  );

  const paddyGreen = trackMat(
    new THREE.MeshStandardMaterial({
      map: soilData.map,
      normalMap: soilData.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: 0x7eb844,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const attachFoliageShader = (mat: THREE.MeshStandardMaterial, swayAmount: number, key: string) => {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedWetUniforms.uTime;
      shader.uniforms.uWindStrength = sharedWetUniforms.uWindStrength;
      shader.uniforms.uSunDir = sharedWetUniforms.uSunDir;
      shader.uniforms.uSunColor = sharedWetUniforms.uSunColor;
      shader.uniforms.uNight = sharedWetUniforms.uNight;
      shader.uniforms.uUltraMode = sharedWetUniforms.uUltraMode;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uWindStrength;
           varying vec3 vLeafWorldPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 lwp = modelMatrix * vec4(transformed, 1.0);
           #ifdef USE_INSTANCING
             lwp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
           #endif
           float swayWeight = clamp(uv.y, 0.0, 1.0);
           float gust = sin(uTime * (1.5 + uWindStrength * 2.2) + lwp.x * 0.35 + lwp.z * 0.28);
           transformed.x += gust * ${swayAmount.toFixed(3)} * (0.3 + uWindStrength * 1.1) * swayWeight;
           transformed.z += cos(uTime * 1.2 + lwp.z * 0.31) * ${(swayAmount * 0.65).toFixed(3)} * (0.3 + uWindStrength) * swayWeight;
           vLeafWorldPos = lwp.xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uSunDir;
           uniform vec3 uSunColor;
           uniform float uNight;
           uniform float uUltraMode;
           varying vec3 vLeafWorldPos;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 lView = normalize(vLeafWorldPos - cameraPosition);
           float sss = pow(max(dot(lView, normalize(uSunDir)), 0.0), 3.0) * (1.0 - uNight);
           outgoingLight += uSunColor * vec3(0.42, 0.56, 0.18) * sss * (uUltraMode > 0.5 ? 0.62 : 0.28);
           if (uUltraMode > 0.5) {
             float rimBack = pow(max(dot(lView, normalize(uSunDir)), 0.0), 6.0) * (1.0 - uNight);
             outgoingLight += uSunColor * vec3(0.68, 0.78, 0.24) * rimBack * 0.30;
             outgoingLight *= 1.06;
           }
           #include <opaque_fragment>`,
        );
    };
  };

  const leafCluster = trackMat(
    new THREE.MeshStandardMaterial({
      map: leafClusterTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.65,
    }),
  );
  attachFoliageShader(leafCluster, 0.14, 'city-leaf-sway-v1');

  const palmFrond = trackMat(
    new THREE.MeshStandardMaterial({
      map: palmFrondTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.03,
      envMapIntensity: 0.75,
    }),
  );
  attachFoliageShader(palmFrond, 0.22, 'city-palm-sway-v1');

  const grassTuft = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTuftTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.5,
    }),
  );
  attachFoliageShader(grassTuft, 0.09, 'city-grass-sway-v1');

  return {
    asphaltRoad,
    asphaltPlain,
    sidewalk,
    brickRoad,
    villageDirt,
    grass,
    water,
    concreteWall,
    concreteDrain,
    exposedBrick,
    tinRoofSilver,
    tinRoofBlue,
    tinRoofRust,
    woodWarm,
    woodDark,
    treeBark,
    mosaicTile,
    bamboo,
    ironMetal,
    chromeMetal,
    rubberTire,
    glassTinted,
    mosqueMarble,
    mosqueDomeGold,
    flagMat,
    contactShadow,
    facades,
    rickshawCanopies,
    cngGreen,
    cngYellow,
    busBodyRed,
    busBodyGreen,
    headlightGlow,
    taillightGlow,
    warmBulb,
    streetLampGlow,
    rflRed,
    rflBlue,
    paddyGreen,
    leafCluster,
    palmFrond,
    grassTuft,
    fabricSet,
    attachPuddleReflectionShader,
    applyQualityTier: (quality) => {
      const isUltra = quality === 'ultra';
      const reflScale = quality === 'low' ? 0.72 : quality === 'medium' ? 0.95 : quality === 'high' ? 1.15 : 1.75;
      sharedWetUniforms.uReflectionBoost.value = reflScale;
      sharedWetUniforms.uUltraMode.value = isUltra ? 1.0 : 0.0;
      water.envMapIntensity = 1.9 * reflScale;
      glassTinted.envMapIntensity = 1.85 * reflScale;
      chromeMetal.envMapIntensity = 1.75 * reflScale;
      cngGreen.envMapIntensity = 1.45 * reflScale;
      busBodyRed.envMapIntensity = 1.35 * reflScale;
      busBodyGreen.envMapIntensity = 1.35 * reflScale;
      mosqueDomeGold.envMapIntensity = 1.45 * reflScale;
      // Restore exact baselines for Modes 1-3, enrich PBR sheen & env response strictly in Ultra
      mosaicTile.envMapIntensity = isUltra ? 1.85 : 1.15;
      mosqueMarble.envMapIntensity = isUltra ? 1.75 : 1.15;
      tinRoofSilver.envMapIntensity = isUltra ? 1.9 : 1.25;
      tinRoofBlue.envMapIntensity = isUltra ? 1.8 : 1.2;
      asphaltRoad.envMapIntensity = isUltra ? 1.55 : 1.0;
      asphaltPlain.envMapIntensity = isUltra ? 1.48 : 0.95;
      concreteWall.envMapIntensity = isUltra ? 1.12 : 0.7;
      exposedBrick.envMapIntensity = isUltra ? 1.02 : 0.65;
      const targetAniso = Math.max(
        1,
        Math.min(
          maxAniso,
          quality === 'low' ? 2 : quality === 'medium' ? 4 : quality === 'high' ? 8 : maxAniso,
        ),
      );
      for (const tex of textures) {
        if (tex.anisotropy !== targetAniso) {
          tex.anisotropy = targetAniso;
          tex.needsUpdate = true;
        }
      }
    },
    updateDynamicState: (elapsed, rainWetness, nightStrength, rainIntensity = rainWetness, atm) => {
      sharedWetUniforms.uTime.value = elapsed;
      sharedWetUniforms.uRainWetness.value = rainWetness;
      sharedWetUniforms.uRainIntensity.value = rainIntensity;
      sharedWetUniforms.uNight.value = nightStrength;
      if (atm) {
        sharedWetUniforms.uSunDir.value.copy(atm.sunDir);
        sharedWetUniforms.uSunColor.value.copy(atm.sunColor);
        sharedWetUniforms.uSkyTop.value.copy(atm.skyTop);
        sharedWetUniforms.uSkyHorizon.value.copy(atm.skyHorizon);
        sharedWetUniforms.uWindStrength.value = atm.windStrength;
        sharedWetUniforms.uLightning.value = atm.lightning;
      }
      const facadeGlow = nightStrength > 0.04 ? nightStrength * 1.28 : 0;
      for (const f of facades) {
        f.emissiveIntensity = facadeGlow;
      }
    },
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
