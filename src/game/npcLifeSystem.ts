import { NpcRole, PLAYER_NAME, WeatherType } from './types';
import { isRainWeather } from './weatherSystem';

export type DayPeriod = 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';

export type NpcLifeActivity =
  | 'walk'
  | 'shop'
  | 'chat'
  | 'cross'
  | 'phone'
  | 'wait_bus'
  | 'mosque_visit'
  | 'play'
  | 'sweep'
  | 'tea_sip';

export type NpcPropKind = 'none' | 'phone' | 'tea_cup' | 'broom';

export interface DialoguePair {
  bn: string;
  en: string;
}

export function getDayPeriod(timeOfDayNormalized: number): DayPeriod {
  const t = ((timeOfDayNormalized % 1) + 1) % 1;
  if (t >= 0.2 && t < 0.42) return 'morning';
  if (t >= 0.42 && t < 0.58) return 'midday';
  if (t >= 0.58 && t < 0.72) return 'afternoon';
  if (t >= 0.72 && t < 0.84) return 'evening';
  return 'night';
}

/**
 * Computes realistic dynamic pedestrian crowd density based on district type,
 * time of day, weather conditions, and device viewDistance budget.
 */
export function getDesiredCivilianCount(
  px: number,
  pz: number,
  viewDistance: number,
  timePeriod: DayPeriod,
  weather: WeatherType,
): number {
  const baseCap = viewDistance <= 135 ? 14 : viewDistance <= 185 ? 20 : 25;

  // Location multiplier (markets, Sadar Mor, bus stand, schools feel busier)
  let districtMult = 0.88;
  const distCenter = Math.hypot(px, pz);
  const nearBus = Math.hypot(px - 14, pz + 76) < 42;
  const nearSchool = Math.hypot(px + 38, pz + 36) < 42 || Math.hypot(px + 84, pz + 32) < 38;
  const nearMosque = Math.hypot(px - 42, pz + 32) < 38;
  const nearMarket = distCenter < 68 || Math.hypot(px - 255, pz + 196) < 48 || Math.hypot(px - 32, pz - 224) < 45;

  if (nearMarket || nearBus) districtMult = 1.15;
  else if (nearSchool && (timePeriod === 'morning' || timePeriod === 'afternoon')) districtMult = 1.08;
  else if (nearMosque && (timePeriod === 'midday' || timePeriod === 'evening')) districtMult = 1.05;
  else if (px < -195) districtMult = 0.78; // Quieter village lanes

  // Time-of-day multiplier
  const timeMult =
    timePeriod === 'morning'
      ? 1.05
      : timePeriod === 'midday'
        ? 0.92
        : timePeriod === 'afternoon'
          ? 1.0
          : timePeriod === 'evening'
            ? 1.12
            : 0.48; // Quiet late-night streets

  // Weather multiplier
  const weatherMult =
    weather === 'storm'
      ? 0.42
      : weather === 'heavy_rain'
        ? 0.54
        : weather === 'rain'
          ? 0.74
          : weather === 'fog'
            ? 0.78
            : 1.0;

  return Math.max(6, Math.min(28, Math.round(baseCap * districtMult * timeMult * weatherMult)));
}

/**
 * Selects a role- and time-appropriate everyday activity for ambient pedestrians.
 */
export function pickAmbientActivity(
  role: NpcRole,
  timePeriod: DayPeriod,
  px: number,
  pz: number,
): NpcLifeActivity {
  const nearSchool = Math.hypot(px + 38, pz + 36) < 48 || Math.hypot(px + 84, pz + 32) < 46;
  const nearBus = Math.hypot(px - 14, pz + 76) < 38;
  const nearMosque = Math.hypot(px - 42, pz + 32) < 36;
  const r = Math.random();

  if (role === 'student') {
    if (nearSchool && (timePeriod === 'morning' || timePeriod === 'afternoon')) {
      return r < 0.34 ? 'play' : r < 0.62 ? 'chat' : r < 0.8 ? 'phone' : 'walk';
    }
    return r < 0.32 ? 'phone' : r < 0.58 ? 'walk' : r < 0.8 ? 'chat' : 'cross';
  }

  if (role === 'office_worker') {
    if (nearBus && (timePeriod === 'morning' || timePeriod === 'evening')) {
      return r < 0.55 ? 'wait_bus' : 'phone';
    }
    return r < 0.28 ? 'phone' : r < 0.58 ? 'walk' : r < 0.76 ? 'cross' : r < 0.9 ? 'shop' : 'wait_bus';
  }

  if (role === 'vendor' || role === 'rickshaw_puller') {
    return r < 0.38 ? 'walk' : r < 0.62 ? 'shop' : r < 0.8 ? 'chat' : 'cross';
  }

  if (nearMosque && (timePeriod === 'morning' || timePeriod === 'midday' || timePeriod === 'evening')) {
    if (r < 0.42) return 'mosque_visit';
  }

  if (nearBus && r < 0.32) return 'wait_bus';
  if (timePeriod === 'night') {
    return r < 0.48 ? 'walk' : r < 0.74 ? 'phone' : 'cross';
  }
  return r < 0.36 ? 'walk' : r < 0.56 ? 'shop' : r < 0.7 ? 'cross' : r < 0.84 ? 'phone' : 'chat';
}

const WEATHER_GREETINGS: Partial<Record<WeatherType, DialoguePair[]>> = {
  rain: [
    {
      bn: `বৃষ্টি নেমেছে ${PLAYER_NAME} ভাই! ছাতা নিয়ে বের হয়েছেন তো?`,
      en: `Rain started, ${PLAYER_NAME}! Did you bring an umbrella?`,
    },
    {
      bn: 'আহা, বৃষ্টির দিনে এক কাপ গরম দুধ-চা হলে জমে যেত!',
      en: 'A hot cup of milk tea feels perfect in this rain!',
    },
  ],
  heavy_rain: [
    {
      bn: `উফ! ভারী বৃষ্টি হচ্ছে, একটু ছাউনির নিচে দাঁড়ান ${PLAYER_NAME}।`,
      en: `Heavy downpour! Better stand under an awning, ${PLAYER_NAME}.`,
    },
  ],
  storm: [
    {
      bn: `ভয়ানক ঝড়-বাতাস চলছে! নিরাপদ জায়গায় চলে যান ${PLAYER_NAME} ভাই!`,
      en: `Strong storm outside! Stay safe indoors, ${PLAYER_NAME}!`,
    },
  ],
  fog: [
    {
      bn: 'আজ খুব ঘন কুয়াশা পড়েছে, রাস্তা পার হতে সাবধান!',
      en: 'Thick fog today — be careful crossing the roads!',
    },
  ],
  cloudy: [
    {
      bn: 'আকাশটা বেশ মেঘলা, যে কোনো সময় বৃষ্টি নামতে পারে।',
      en: 'The sky looks cloudy — rain could start any minute.',
    },
  ],
};

const TIME_GREETINGS: Record<DayPeriod, DialoguePair[]> = {
  morning: [
    {
      bn: `সুপ্রভাত ${PLAYER_NAME}! সকালে বাজার আর চায়ের দোকানে বেশ ভিড়।`,
      en: `Good morning, ${PLAYER_NAME}! Markets and tea stalls are busy already.`,
    },
    {
      bn: 'সকালের রোদটা আজ দারুণ লাগছে!',
      en: 'The morning sunlight feels great today!',
    },
  ],
  midday: [
    {
      bn: 'দুপুরের রোদ বেশ কড়া, একটু ছায়ায় বিশ্রাম নিন।',
      en: 'Midday sun is strong — grab a moment in the shade.',
    },
    {
      bn: 'নামাজের সময় হয়ে গেল, মসজিদের দিকে যাচ্ছি।',
      en: 'Time for prayer — heading over to the mosque.',
    },
  ],
  afternoon: [
    {
      bn: `বিকেলের আড্ডা শুরু হচ্ছে ${PLAYER_NAME} ভাই, মাঠে আসবেন নাকি?`,
      en: `Afternoon hangout is starting, ${PLAYER_NAME}!`,
    },
    {
      bn: 'স্কুল ছুটি হলো, এখন রাস্তায় ছাত্রছাত্রীদের বেশ ভিড়।',
      en: 'School just let out — students are heading home everywhere.',
    },
  ],
  evening: [
    {
      bn: `সন্ধ্যা নেমেছে ${PLAYER_NAME}, চায়ের দোকানে দারুণ আড্ডা চলছে!`,
      en: `Evening lights are on, ${PLAYER_NAME} — lively crowd at the tea stalls!`,
    },
    {
      bn: 'অফিস ছুটির পর বাস স্ট্যান্ডে বেশ জ্যাম লেগেছে।',
      en: 'The bus stand gets busy right after office hours.',
    },
  ],
  night: [
    {
      bn: `অনেক রাত হয়েছে ${PLAYER_NAME} ভাই, সাবধানে বাসায় ফিরবেন।`,
      en: `Getting late tonight, ${PLAYER_NAME} — get home safely.`,
    },
    {
      bn: 'রাতে রাস্তা বেশ ফাঁকা, শান্ত পরিবেশ।',
      en: 'The streets are calm and quiet at night.',
    },
  ],
};

const ROLE_AMBIENT_GREETINGS: Partial<Record<NpcRole, DialoguePair[]>> = {
  shopkeeper: [
    {
      bn: `আসুন ${PLAYER_NAME} ভাই! দোকানে সব টাটকা জিনিস পাবেন।`,
      en: `Welcome, ${PLAYER_NAME}! Everything fresh in the shop.`,
    },
  ],
  student: [
    {
      bn: 'ক্লাস শেষ করে বন্ধুদের সাথে একটু খেলছি!',
      en: 'Playing a bit with friends after class!',
    },
  ],
  rickshaw_puller: [
    {
      bn: `মামা, কোথাও যাবেন নাকি ${PLAYER_NAME} ভাই?`,
      en: `Need a rickshaw ride, ${PLAYER_NAME}?`,
    },
  ],
  vendor: [
    {
      bn: 'টাটকা ফল ও নাস্তা আছে ভাই, দেখে যান!',
      en: 'Fresh fruit and snacks right here, brother!',
    },
  ],
  office_worker: [
    {
      bn: 'বাসের অপেক্ষায় আছি, আজ রাস্তায় একটু দেরি হচ্ছে।',
      en: 'Waiting for the bus — traffic is slow today.',
    },
  ],
};

/**
 * Picks a natural, concise Bengali (+ English) ambient line aware of time,
 * weather, role, and whether the NPC recognizes KAIRO.
 */
export function pickContextualGreeting(
  role: NpcRole,
  timePeriod: DayPeriod,
  weather: WeatherType,
): DialoguePair {
  const weatherLines = WEATHER_GREETINGS[weather];
  if (weatherLines && weatherLines.length > 0 && (isRainWeather(weather) || weather === 'fog' || Math.random() < 0.45)) {
    return weatherLines[Math.floor(Math.random() * weatherLines.length)];
  }
  const roleLines = ROLE_AMBIENT_GREETINGS[role];
  if (roleLines && roleLines.length > 0 && Math.random() < 0.5) {
    return roleLines[Math.floor(Math.random() * roleLines.length)];
  }
  const timeLines = TIME_GREETINGS[timePeriod];
  return timeLines[Math.floor(Math.random() * timeLines.length)];
}

/**
 * Determines whether a pedestrian should stay visible and active during the
 * given time of day (e.g. students leave schoolyard at night).
 */
export function isRoleActiveAtPeriod(role: NpcRole, timePeriod: DayPeriod, isStatic: boolean): boolean {
  if (isStatic) return true;
  if (timePeriod === 'night' && role === 'student') {
    return false;
  }
  return true;
}

export const CITY_ACTIVITY_ANCHORS = {
  teaStall: { x: 16, z: 12 },
  mosque: { x: 42, z: -32 },
  highSchool: { x: -38, z: -36 },
  modelCollege: { x: -84, z: -32 },
  busStand: { x: 14, z: -76 },
  sadarMarket: { x: 0, z: 0 },
  boroDighi: { x: 42, z: 26 },
} as const;
