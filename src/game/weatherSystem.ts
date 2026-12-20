import { WeatherHudState, WeatherType } from './types';

export interface WeatherPreset {
  id: WeatherType;
  labelBn: string;
  labelEn: string;
  shortEn: string;
  shortBn: string;
  tempOffsetC: number;
  humidityPct: number;
  windKmh: number;
  rainChancePct: number;
  cloudCover: number;
  cloudDarkness: number;
  cloudSpeed: number;
  sunDim: number;
  hemiMult: number;
  ambientMult: number;
  exposureMult: number;
  rainIntensity: number;
  rainSpeed: number;
  rainSlantX: number;
  rainSlantZ: number;
  windStrength: number;
  wetnessTarget: number;
  puddleOpacity: number;
  fogNearFactor: number;
  fogFarFactor: number;
  fogTintHex: number;
  fogTintMix: number;
  lightningEnabled: boolean;
  lightningMinSec: number;
  lightningMaxSec: number;
  thunderVolume: number;
  rainAudioLevel: number;
  rainFilterHz: number;
  windAudioLevel: number;
  windFilterHz: number;
  durationMinSec: number;
  durationMaxSec: number;
}

export const WEATHER_ORDER: WeatherType[] = [
  'clear',
  'cloudy',
  'rain',
  'heavy_rain',
  'fog',
  'storm',
];

export const WEATHER_PRESETS: Record<WeatherType, WeatherPreset> = {
  clear: {
    id: 'clear',
    labelBn: 'পরিষ্কার রোদ',
    labelEn: 'Clear Sunny',
    shortEn: 'Clear',
    shortBn: 'রোদ',
    tempOffsetC: 2,
    humidityPct: 54,
    windKmh: 9,
    rainChancePct: 5,
    cloudCover: 0.2,
    cloudDarkness: 0.0,
    cloudSpeed: 0.008,
    sunDim: 1.0,
    hemiMult: 1.0,
    ambientMult: 1.0,
    exposureMult: 1.0,
    rainIntensity: 0.0,
    rainSpeed: 20,
    rainSlantX: -0.6,
    rainSlantZ: 0.15,
    windStrength: 0.12,
    wetnessTarget: 0.0,
    puddleOpacity: 0.0,
    fogNearFactor: 0.56,
    fogFarFactor: 1.32,
    fogTintHex: 0x9ed3ef,
    fogTintMix: 0.0,
    lightningEnabled: false,
    lightningMinSec: 99,
    lightningMaxSec: 120,
    thunderVolume: 0,
    rainAudioLevel: 0,
    rainFilterHz: 1800,
    windAudioLevel: 0.012,
    windFilterHz: 320,
    durationMinSec: 75,
    durationMaxSec: 120,
  },
  cloudy: {
    id: 'cloudy',
    labelBn: 'মেঘলা আকাশ',
    labelEn: 'Cloudy',
    shortEn: 'Cloudy',
    shortBn: 'মেঘলা',
    tempOffsetC: -1,
    humidityPct: 68,
    windKmh: 16,
    rainChancePct: 35,
    cloudCover: 0.58,
    cloudDarkness: 0.26,
    cloudSpeed: 0.019,
    sunDim: 0.72,
    hemiMult: 0.94,
    ambientMult: 1.06,
    exposureMult: 0.98,
    rainIntensity: 0.0,
    rainSpeed: 21,
    rainSlantX: -1.1,
    rainSlantZ: 0.25,
    windStrength: 0.26,
    wetnessTarget: 0.04,
    puddleOpacity: 0.02,
    fogNearFactor: 0.36,
    fogFarFactor: 1.12,
    fogTintHex: 0x9caab8,
    fogTintMix: 0.38,
    lightningEnabled: false,
    lightningMinSec: 99,
    lightningMaxSec: 120,
    thunderVolume: 0,
    rainAudioLevel: 0,
    rainFilterHz: 1800,
    windAudioLevel: 0.04,
    windFilterHz: 380,
    durationMinSec: 55,
    durationMaxSec: 95,
  },
  rain: {
    id: 'rain',
    labelBn: 'বৃষ্টি',
    labelEn: 'Rain',
    shortEn: 'Rain',
    shortBn: 'বৃষ্টি',
    tempOffsetC: -4,
    humidityPct: 86,
    windKmh: 22,
    rainChancePct: 85,
    cloudCover: 0.74,
    cloudDarkness: 0.5,
    cloudSpeed: 0.024,
    sunDim: 0.48,
    hemiMult: 0.86,
    ambientMult: 1.08,
    exposureMult: 0.95,
    rainIntensity: 0.56,
    rainSpeed: 23,
    rainSlantX: -1.7,
    rainSlantZ: 0.45,
    windStrength: 0.38,
    wetnessTarget: 0.86,
    puddleOpacity: 0.78,
    fogNearFactor: 0.24,
    fogFarFactor: 0.84,
    fogTintHex: 0x6c7f92,
    fogTintMix: 0.58,
    lightningEnabled: false,
    lightningMinSec: 99,
    lightningMaxSec: 120,
    thunderVolume: 0,
    rainAudioLevel: 0.28,
    rainFilterHz: 1880,
    windAudioLevel: 0.075,
    windFilterHz: 430,
    durationMinSec: 55,
    durationMaxSec: 85,
  },
  heavy_rain: {
    id: 'heavy_rain',
    labelBn: 'ভারী বৃষ্টি',
    labelEn: 'Heavy Rain',
    shortEn: 'Heavy Rain',
    shortBn: 'ভারী বৃষ্টি',
    tempOffsetC: -6,
    humidityPct: 94,
    windKmh: 34,
    rainChancePct: 98,
    cloudCover: 0.89,
    cloudDarkness: 0.74,
    cloudSpeed: 0.033,
    sunDim: 0.3,
    hemiMult: 0.78,
    ambientMult: 1.05,
    exposureMult: 0.92,
    rainIntensity: 0.94,
    rainSpeed: 29,
    rainSlantX: -2.9,
    rainSlantZ: 0.95,
    windStrength: 0.64,
    wetnessTarget: 1.0,
    puddleOpacity: 0.92,
    fogNearFactor: 0.16,
    fogFarFactor: 0.62,
    fogTintHex: 0x4b5968,
    fogTintMix: 0.72,
    lightningEnabled: true,
    lightningMinSec: 8,
    lightningMaxSec: 17,
    thunderVolume: 0.78,
    rainAudioLevel: 0.44,
    rainFilterHz: 2150,
    windAudioLevel: 0.16,
    windFilterHz: 500,
    durationMinSec: 45,
    durationMaxSec: 75,
  },
  fog: {
    id: 'fog',
    labelBn: 'ঘন কুয়াশা',
    labelEn: 'Fog',
    shortEn: 'Fog',
    shortBn: 'কুয়াশা',
    tempOffsetC: -5,
    humidityPct: 92,
    windKmh: 7,
    rainChancePct: 18,
    cloudCover: 0.46,
    cloudDarkness: 0.32,
    cloudSpeed: 0.006,
    sunDim: 0.42,
    hemiMult: 0.92,
    ambientMult: 1.15,
    exposureMult: 0.94,
    rainIntensity: 0.0,
    rainSpeed: 18,
    rainSlantX: -0.4,
    rainSlantZ: 0.1,
    windStrength: 0.14,
    wetnessTarget: 0.2,
    puddleOpacity: 0.14,
    fogNearFactor: 0.055,
    fogFarFactor: 0.33,
    fogTintHex: 0xc2cbd2,
    fogTintMix: 0.84,
    lightningEnabled: false,
    lightningMinSec: 99,
    lightningMaxSec: 120,
    thunderVolume: 0,
    rainAudioLevel: 0,
    rainFilterHz: 1650,
    windAudioLevel: 0.02,
    windFilterHz: 290,
    durationMinSec: 50,
    durationMaxSec: 85,
  },
  storm: {
    id: 'storm',
    labelBn: 'কালবৈশাখী ঝড়',
    labelEn: 'Storm',
    shortEn: 'Storm',
    shortBn: 'ঝড়',
    tempOffsetC: -7,
    humidityPct: 96,
    windKmh: 58,
    rainChancePct: 100,
    cloudCover: 0.96,
    cloudDarkness: 0.88,
    cloudSpeed: 0.056,
    sunDim: 0.22,
    hemiMult: 0.72,
    ambientMult: 1.02,
    exposureMult: 0.9,
    rainIntensity: 1.0,
    rainSpeed: 35,
    rainSlantX: -7.8,
    rainSlantZ: -2.4,
    windStrength: 1.0,
    wetnessTarget: 1.0,
    puddleOpacity: 0.96,
    fogNearFactor: 0.13,
    fogFarFactor: 0.54,
    fogTintHex: 0x35404d,
    fogTintMix: 0.8,
    lightningEnabled: true,
    lightningMinSec: 4,
    lightningMaxSec: 10,
    thunderVolume: 1.0,
    rainAudioLevel: 0.52,
    rainFilterHz: 2350,
    windAudioLevel: 0.34,
    windFilterHz: 620,
    durationMinSec: 40,
    durationMaxSec: 65,
  },
};

const WEATHER_TRANSITIONS: Record<WeatherType, WeatherType[]> = {
  clear: ['cloudy', 'cloudy', 'fog', 'clear'],
  cloudy: ['clear', 'rain', 'rain', 'fog'],
  rain: ['heavy_rain', 'cloudy', 'cloudy', 'fog'],
  heavy_rain: ['storm', 'rain', 'rain'],
  fog: ['clear', 'cloudy', 'cloudy', 'rain'],
  storm: ['heavy_rain', 'rain', 'cloudy'],
};

export function pickNextWeather(current: WeatherType): WeatherType {
  const options = WEATHER_TRANSITIONS[current];
  return options[Math.floor(Math.random() * options.length)] ?? 'cloudy';
}

export function getWeatherDurationSec(weather: WeatherType): number {
  const preset = WEATHER_PRESETS[weather];
  return preset.durationMinSec + Math.random() * (preset.durationMaxSec - preset.durationMinSec);
}

export function isRainWeather(weather: WeatherType): boolean {
  return weather === 'rain' || weather === 'heavy_rain' || weather === 'storm';
}

export function computeCityTempC(weather: WeatherType, timeOfDayNormalized: number): number {
  const preset = WEATHER_PRESETS[weather];
  // Warmest around mid-afternoon (t ~ 0.62), coolest before dawn (t ~ 0.22)
  const diurnal = Math.sin((timeOfDayNormalized - 0.34) * Math.PI * 2) * 4.2;
  return Math.round(28 + diurnal + preset.tempOffsetC);
}

export function buildWeatherHudState(
  weather: WeatherType,
  timeOfDayNormalized: number,
  rainWetness: number,
  autoCycle: boolean,
  weatherTimer: number,
  windGust = 0,
): WeatherHudState {
  const preset = WEATHER_PRESETS[weather];
  return {
    current: weather,
    labelBn: preset.labelBn,
    labelEn: preset.labelEn,
    tempC: computeCityTempC(weather, timeOfDayNormalized),
    humidityPct: preset.humidityPct,
    windKmh: Math.max(4, Math.round(preset.windKmh + windGust * 10)),
    rainChancePct: preset.rainChancePct,
    wetnessPct: Math.round(Math.max(0, Math.min(1, rainWetness)) * 100),
    isRaining: isRainWeather(weather),
    hasLightning: preset.lightningEnabled,
    autoCycle,
    nextChangeSec: Math.max(0, Math.ceil(weatherTimer)),
  };
}

export const INITIAL_WEATHER_HUD: WeatherHudState = buildWeatherHudState('clear', 0.43, 0, true, 85, 0);
