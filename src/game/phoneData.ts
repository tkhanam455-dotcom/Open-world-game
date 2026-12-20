import { LastSignalHudState, MissingBusHudState, StoryMissionHudState, WaypointTarget, WeatherType } from './types';
import { isRainWeather } from './weatherSystem';

export type PhoneAppId =
  | 'home'
  | 'map'
  | 'missions'
  | 'contacts'
  | 'messages'
  | 'camera'
  | 'weather'
  | 'profile'
  | 'settings';

export interface PhoneSettingsState {
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  brightness: number; // 0.35 .. 1.0
}

export const DEFAULT_PHONE_SETTINGS: PhoneSettingsState = {
  soundEnabled: true,
  notificationsEnabled: true,
  brightness: 1.0,
};

const PHONE_SETTINGS_KEY = 'streetverse_phone_settings_v1';
const CHAT_THREADS_KEY = 'streetverse_chat_threads_v1';

export function loadPhoneSettings(): PhoneSettingsState {
  try {
    const raw = window.localStorage.getItem(PHONE_SETTINGS_KEY);
    if (!raw) return DEFAULT_PHONE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PhoneSettingsState>;
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      notificationsEnabled:
        typeof parsed.notificationsEnabled === 'boolean' ? parsed.notificationsEnabled : true,
      brightness:
        typeof parsed.brightness === 'number'
          ? Math.min(1, Math.max(0.35, parsed.brightness))
          : 1.0,
    };
  } catch {
    return DEFAULT_PHONE_SETTINGS;
  }
}

export function savePhoneSettings(settings: PhoneSettingsState): void {
  try {
    window.localStorage.setItem(PHONE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors on restricted mobile webviews
  }
}

export interface CallDialogueLine {
  speaker: 'them' | 'kairo';
  bn: string;
  en: string;
}

export interface QuickReplyOption {
  id: string;
  textBn: string;
}

export interface PhoneContact {
  id: string;
  nameBn: string;
  nameEn: string;
  roleBn: string;
  roleEn: string;
  personalityBn: string;
  statusTextBn: string;
  phoneNumber: string;
  photoUrl: string;
  avatarBg: string;
  initials: string;
  waypoint?: WaypointTarget;
  callLines: CallDialogueLine[];
  quickReplies: QuickReplyOption[];
}

export const PHONE_CONTACTS: readonly PhoneContact[] = [
  {
    id: 'rahat',
    nameBn: 'রাহাত ভাই',
    nameEn: 'Rahat',
    roleBn: 'গ্রিন গ্যাং লিডার',
    roleEn: 'Green Gang Leader',
    personalityBn: 'দৃঢ় ও নির্ভরযোগ্য',
    statusTextBn: 'সদর মোড়ে আছেন',
    phoneNumber: '01711-204890',
    photoUrl: '/assets/contacts/rahat.jpg',
    avatarBg: 'bg-emerald-700',
    initials: 'RH',
    waypoint: { x: 14.5, z: 27.5, labelBn: 'সদর মোড় বেস', labelEn: 'Sadar Mor Base' },
    callLines: [
      {
        speaker: 'them',
        bn: 'কিরে কাইরো! শহরে সব ঠিক আছে তো? সদর মোড়ের দিকে একবার আয়।',
        en: 'Hey Kairo! Everything good in town? Drop by Sadar Mor soon.',
      },
      {
        speaker: 'kairo',
        bn: 'হ্যাঁ ভাই, আমি আশেপাশেই আছি। কোনো খবর আছে নাকি?',
        en: "Yeah brother, I'm nearby. Anything new?",
      },
      {
        speaker: 'them',
        bn: 'রেড গ্যাংয়ের লোকজন টাউন হলের দিকে ঘুরছে। চোখ খোলা রাখিস, ভাই!',
        en: 'Red Gang folks are hanging around Town Hall. Stay sharp, brother!',
      },
    ],
    quickReplies: [
      { id: 'rh_1', textBn: 'কেমন আছেন ভাই?' },
      { id: 'rh_2', textBn: 'আপনি এখন কোথায়?' },
      { id: 'rh_3', textBn: 'শহরের খবর কী?' },
      { id: 'rh_4', textBn: 'একটু পরে আসছি' },
    ],
  },
  {
    id: 'mama',
    nameBn: 'মামা',
    nameEn: 'Mama',
    roleBn: 'চায়ের দোকানদার',
    roleEn: 'Tea Stall Owner',
    personalityBn: 'রসিক ও আন্তরিক',
    statusTextBn: 'দোকানে আছেন',
    phoneNumber: '01812-339104',
    photoUrl: '/assets/contacts/mama.jpg',
    avatarBg: 'bg-amber-700',
    initials: 'MM',
    waypoint: { x: 16, z: 12, labelBn: 'মামার চায়ের দোকান', labelEn: "Mama's Tea Stall" },
    callLines: [
      {
        speaker: 'them',
        bn: 'হ্যালো কাইরো বাবা! গরম আদা চা আর ফুচকা রেডি আছে, আইসা পড়ো।',
        en: 'Hello Kairo! Hot ginger tea and fuchka are ready, swing by.',
      },
      {
        speaker: 'kairo',
        bn: 'এনার্জি কম হলেই আসছি মামা, এক কাপ কড়া চা রেখো।',
        en: "I'll stop by when my energy runs low. Save me a strong cup!",
      },
      {
        speaker: 'them',
        bn: 'অবশ্যই বাবা! বৃষ্টি শুরু হলে ছাউনির নিচে আইসা বসো।',
        en: 'Sure thing! Come sit under the awning if it starts raining.',
      },
    ],
    quickReplies: [
      { id: 'mm_1', textBn: 'কেমন আছেন মামা?' },
      { id: 'mm_2', textBn: 'কড়া আদা চা রেখো' },
      { id: 'mm_3', textBn: 'দোকান কি খোলা?' },
      { id: 'mm_4', textBn: 'বৃষ্টির খবর কী?' },
    ],
  },
  {
    id: 'arif',
    nameBn: 'আরিফ ভাই',
    nameEn: 'Arif',
    roleBn: 'দোকান মালিক',
    roleEn: 'Shopkeeper',
    personalityBn: 'হিসাবি ও বন্ধুসুলভ',
    statusTextBn: 'আরিফ স্টোরে আছেন',
    phoneNumber: '01914-882311',
    photoUrl: '/assets/contacts/arif.jpg',
    avatarBg: 'bg-sky-700',
    initials: 'AR',
    waypoint: { x: -18, z: 15, labelBn: 'আরিফ জেনারেল স্টোর', labelEn: 'Arif General Store' },
    callLines: [
      {
        speaker: 'them',
        bn: 'সালাম কাইরো! নতুন খাবার আর ড্রিংকস দোকানে উঠেছে।',
        en: 'Salam Kairo! Fresh snacks and drinks just arrived at the store.',
      },
      {
        speaker: 'kairo',
        bn: 'ভালো খবর! রাস্তা থেকে এদিকে এলেই ঢুকব।',
        en: "Good to know! I'll swing by next time I'm on that street.",
      },
      {
        speaker: 'them',
        bn: 'ঠিক আছে ভাই, ভালো থেকো।',
        en: 'Sounds good brother, stay safe out there.',
      },
    ],
    quickReplies: [
      { id: 'ar_1', textBn: 'আসসালামু আলাইকুম ভাই' },
      { id: 'ar_2', textBn: 'নতুন কী এসেছে?' },
      { id: 'ar_3', textBn: 'দোকান কোথায়?' },
      { id: 'ar_4', textBn: 'পরে আসছি ভাই' },
    ],
  },
  {
    id: 'rafiq',
    nameBn: 'ইন্সপেক্টর রফিক',
    nameEn: 'Inspector Rafiq',
    roleBn: 'সদর পুলিশ ফাঁড়ি',
    roleEn: 'Sadar Police Station',
    personalityBn: 'শান্ত ও দায়িত্বশীল',
    statusTextBn: 'ডিউটিতে আছেন',
    phoneNumber: '999',
    photoUrl: '/assets/contacts/rafiq.jpg',
    avatarBg: 'bg-blue-800',
    initials: 'RF',
    waypoint: { x: -64, z: -20, labelBn: 'সদর পুলিশ ফাঁড়ি', labelEn: 'Sadar Police Station' },
    callLines: [
      {
        speaker: 'them',
        bn: 'সদর পুলিশ ফাঁড়ি থেকে বলছি। শহরের রাস্তায় সাবধানে গাড়ি চালাবেন।',
        en: 'This is Sadar Police Station. Please drive carefully in city traffic.',
      },
      {
        speaker: 'kairo',
        bn: 'জি স্যার, সব নিয়ম মেনেই চলছি।',
        en: "Yes sir, I'm following the rules.",
      },
      {
        speaker: 'them',
        bn: 'ভালো। কোনো ঝামেলা বা গ্যাং সংঘর্ষ দেখলে দূর থেকে সরে থাকুন।',
        en: 'Good. Stay clear if you spot any street trouble or gang clashes.',
      },
    ],
    quickReplies: [
      { id: 'rf_1', textBn: 'সালাম স্যার' },
      { id: 'rf_2', textBn: 'রাস্তার অবস্থা কেমন?' },
      { id: 'rf_3', textBn: 'ফাঁড়িটা কোথায়?' },
      { id: 'rf_4', textBn: 'ধন্যবাদ স্যার' },
    ],
  },
  {
    id: 'kabir',
    nameBn: 'কবির মেকানিক',
    nameEn: 'Kabir',
    roleBn: 'সিটি গ্যারেজ',
    roleEn: 'City Garage',
    personalityBn: 'হাসিখুশি ও কাজের লোক',
    statusTextBn: 'গ্যারেজে আছেন',
    phoneNumber: '01675-551920',
    photoUrl: '/assets/contacts/kabir.jpg',
    avatarBg: 'bg-orange-700',
    initials: 'KB',
    waypoint: { x: -20, z: 74, labelBn: 'সিটি রিকশা গ্যারেজ', labelEn: 'City Rickshaw Garage' },
    callLines: [
      {
        speaker: 'them',
        bn: 'ভাই, নতুন গাড়ি আর রিকশা রং করার সেটআপ রেডি! গ্যারেজে ঘুরে যেও।',
        en: 'Bro, custom paint and tune-ups are ready! Stop by the garage.',
      },
      {
        speaker: 'kairo',
        bn: 'দারুণ! কিছু টাকা জমলে রাইডটা আপগ্রেড করব।',
        en: "Awesome! Once I save up some Taka I'll upgrade my ride.",
      },
      {
        speaker: 'them',
        bn: 'যেকোনো সময় চলে এসো, ফুয়েল আর রিপেয়ারে ডিসকাউন্ট দেব।',
        en: 'Come by anytime, I got you covered on fuel and repairs.',
      },
    ],
    quickReplies: [
      { id: 'kb_1', textBn: 'কী অবস্থা কবির ভাই?' },
      { id: 'kb_2', textBn: 'গাড়ি রিপেয়ার করা যাবে?' },
      { id: 'kb_3', textBn: 'গ্যারেজের লোকেশন দাও' },
      { id: 'kb_4', textBn: 'ঠিক আছে, আসছি' },
    ],
  },
  {
    id: 'sadia',
    nameBn: 'সাদিয়া',
    nameEn: 'Sadia',
    roleBn: 'কলেজ বন্ধু',
    roleEn: 'College Friend',
    personalityBn: 'প্রাণবন্ত ও বন্ধুবৎসল',
    statusTextBn: 'অনলাইনে আছেন',
    phoneNumber: '01755-662019',
    photoUrl: '/assets/contacts/sadia.jpg',
    avatarBg: 'bg-rose-700',
    initials: 'SD',
    waypoint: { x: 42, z: 26, labelBn: 'বড় দীঘি ও পার্ক', labelEn: 'Boro Dighi Park' },
    callLines: [
      {
        speaker: 'them',
        bn: 'হাই কাইরো! আজ বিকেলে বড় দীঘি পার্কে দারুণ বাতাস দিচ্ছে। ছবি তুলতে আসো!',
        en: 'Hi Kairo! The breeze at Boro Dighi Park is amazing today. Come take photos!',
      },
      {
        speaker: 'kairo',
        bn: 'ফোনের ক্যামেরাটা নিয়ে আসছি, সূর্যাস্তের শট নেওয়া যাবে!',
        en: "I'll bring the phone camera — great lighting for a sunset shot!",
      },
      {
        speaker: 'them',
        bn: 'দারুণ! দেখা হবে তাহলে।',
        en: 'Awesome! See you around town.',
      },
    ],
    quickReplies: [
      { id: 'sd_1', textBn: 'কেমন আছো সাদিয়া?' },
      { id: 'sd_2', textBn: 'তুমি এখন কোথায়?' },
      { id: 'sd_3', textBn: 'ছবি তুলতে যাবে?' },
      { id: 'sd_4', textBn: 'আজকের আবহাওয়া ভালো' },
    ],
  },
  {
    id: 'karim',
    nameBn: 'ডা. করিম',
    nameEn: 'Dr. Karim',
    roleBn: 'শহর হাসপাতাল',
    roleEn: 'City Hospital',
    personalityBn: 'স্নেহশীল ও সতর্ক',
    statusTextBn: 'হাসপাতালে আছেন',
    phoneNumber: '01790-108108',
    photoUrl: '/assets/contacts/karim.jpg',
    avatarBg: 'bg-teal-700',
    initials: 'DK',
    callLines: [
      {
        speaker: 'them',
        bn: 'হ্যালো কাইরো। ঝগড়া বা দুর্ঘটনা এড়িয়ে চলো, আর নিয়মিত খাবার খাও।',
        en: 'Hello Kairo. Avoid fights and crashes, and keep your meals up.',
      },
      {
        speaker: 'kairo',
        bn: 'ধন্যবাদ ডাক্তার সাহেব, খেয়াল রাখব।',
        en: "Thanks doctor, I'll take care of myself.",
      },
    ],
    quickReplies: [
      { id: 'kr_1', textBn: 'সালাম ডাক্তার সাহেব' },
      { id: 'kr_2', textBn: 'শরীর দুর্বল লাগছে' },
      { id: 'kr_3', textBn: 'কোনো পরামর্শ আছে?' },
      { id: 'kr_4', textBn: 'ধন্যবাদ স্যার' },
    ],
  },
];

export function getContactById(id: string): PhoneContact | undefined {
  return PHONE_CONTACTS.find((c) => c.id === id);
}

/**
 * Matches a world or interior NPC to one of KAIRO's familiar phone contacts.
 */
export function matchFamiliarContact(
  labelBn?: string | null,
  labelEn?: string | null,
  npcRole?: string | null,
): PhoneContact | null {
  const bn = (labelBn ?? '').trim();
  const en = (labelEn ?? '').trim().toLowerCase();
  const role = (npcRole ?? '').trim().toLowerCase();
  const combined = `${bn} ${en}`;

  if (bn.includes('মামা') || en.includes('mama') || en.includes('tea stall')) {
    return getContactById('mama') ?? null;
  }
  if (bn.includes('আরিফ') || en.includes('arif') || bn.includes('দোকানদার')) {
    return getContactById('arif') ?? null;
  }
  if (bn.includes('সাদিয়া') || en.includes('sadia')) {
    return getContactById('sadia') ?? null;
  }
  if (bn.includes('কবির') || bn.includes('মেকানিক') || en.includes('kabir') || en.includes('mechanic')) {
    return getContactById('kabir') ?? null;
  }
  if (
    bn.includes('ডা. করিম') ||
    bn.includes('ডাক্তার') ||
    en.includes('doctor') ||
    en.includes('karim')
  ) {
    return getContactById('karim') ?? null;
  }
  if (bn.includes('রাহাত ভাই') || (en.includes('rahat') && !bn.includes('ছাত্র'))) {
    return getContactById('rahat') ?? null;
  }
  if (
    bn.includes('ইন্সপেক্টর রফিক') ||
    bn.includes('পুলিশ') ||
    role === 'police' ||
    en.includes('rafiq')
  ) {
    return getContactById('rafiq') ?? null;
  }
  return null;
}

export interface ChatMessage {
  id: string;
  sender: 'kairo' | 'npc';
  textBn: string;
  timestamp: number;
  timeText: string;
  read: boolean;
  waypoint?: WaypointTarget;
  openApp?: PhoneAppId;
}

export interface ChatThread {
  contactId: string;
  messages: ChatMessage[];
  unreadCount: number;
  lastUpdated: number;
}

export function formatMessageTimestamp(date: Date = new Date()): string {
  const h24 = date.getHours();
  const min = date.getMinutes();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const period = h24 >= 12 ? 'PM' : 'AM';
  return `${h12}:${String(min).padStart(2, '0')} ${period}`;
}

export function createInitialChatThreads(): Record<string, ChatThread> {
  const now = Date.now();
  const tMama = now - 8 * 60 * 1000;
  const tSadia = now - 32 * 60 * 1000;

  return {
    mama: {
      contactId: 'mama',
      unreadCount: 1,
      lastUpdated: tMama,
      messages: [
        {
          id: 'init_mama_1',
          sender: 'npc',
          textBn: 'কিরে কাইরো! গরম আদা চা বসিয়েছি। সদর মোড়ের দিকে এলে এক কাপ খেয়ে যাও।',
          timestamp: tMama,
          timeText: formatMessageTimestamp(new Date(tMama)),
          read: false,
          waypoint: { x: 16, z: 12, labelBn: 'মামার চায়ের দোকান', labelEn: "Mama's Tea Stall" },
        },
      ],
    },
    sadia: {
      contactId: 'sadia',
      unreadCount: 0,
      lastUpdated: tSadia,
      messages: [
        {
          id: 'init_sadia_1',
          sender: 'npc',
          textBn: 'হাই কাইরো! বিকেলে বড় দীঘি পার্কে দারুণ আলো থাকে, সময় পেলে ছবি তুলতে আসো।',
          timestamp: tSadia,
          timeText: formatMessageTimestamp(new Date(tSadia)),
          read: true,
          waypoint: { x: 42, z: 26, labelBn: 'বড় দীঘি ও পার্ক', labelEn: 'Boro Dighi Park' },
        },
      ],
    },
  };
}

export function loadChatThreads(): Record<string, ChatThread> {
  try {
    const raw = window.localStorage.getItem(CHAT_THREADS_KEY);
    if (!raw) return createInitialChatThreads();
    const parsed = JSON.parse(raw) as Record<string, ChatThread>;
    if (!parsed || typeof parsed !== 'object') return createInitialChatThreads();
    // Validate minimally
    const valid: Record<string, ChatThread> = {};
    for (const [cid, thread] of Object.entries(parsed)) {
      if (
        getContactById(cid) &&
        thread &&
        Array.isArray(thread.messages)
      ) {
        valid[cid] = {
          contactId: cid,
          messages: thread.messages.slice(-60),
          unreadCount: Math.max(0, Number(thread.unreadCount) || 0),
          lastUpdated: Number(thread.lastUpdated) || Date.now(),
        };
      }
    }
    return Object.keys(valid).length > 0 ? valid : createInitialChatThreads();
  } catch {
    return createInitialChatThreads();
  }
}

export function saveChatThreads(threads: Record<string, ChatThread>): void {
  try {
    window.localStorage.setItem(CHAT_THREADS_KEY, JSON.stringify(threads));
  } catch {
    // ignore storage errors on restricted mobile webviews
  }
}

export interface ReplyContext {
  zoneNameBn: string;
  weather: WeatherType;
  timeLabelBn: string;
  taka: number;
  level: number;
  isNight: boolean;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates a natural, personality-true Bengali contextual reply offline.
 */
export function generateContextualNpcReply(
  contactId: string,
  userText: string,
  ctx: ReplyContext,
): { textBn: string; waypoint?: WaypointTarget; openApp?: PhoneAppId } {
  const contact = getContactById(contactId);
  const text = userText.toLowerCase();
  const isRainy = isRainWeather(ctx.weather);
  const isFoggy = ctx.weather === 'fog';

  const hasGreeting = /হ্যালো|হাই|সালাম|আসসালামু|hello|hi|salam|hey/.test(text);
  const hasHowAreYou = /কেমন|খবর|অবস্থা|kemon|khobor|obostha|how are/.test(text);
  const hasWhere = /কোথায়|লোকেশন|ঠিকানা|ম্যাপ|kothay|location|where|map|খোলা/.test(text);
  const hasTeaFood = /চা|খাবার|নাস্তা|ফুচকা|ক্ষুধা|tea|cha|food|eat|নতুন/.test(text);
  const hasWeather = /বৃষ্টি|ঝড়|গরম|রোদ|আবহাওয়া|কুয়াশা|rain|weather|storm|fog/.test(text);
  const hasVehicle = /গাড়ি|বাইক|রিকশা|রিপেয়ার|মেরামত|গ্যারেজ|তেল|ফুয়েল|car|bike|repair/.test(text);
  const hasHealth = /শরীর|দুর্বল|ডাক্তার|হাসপাতাল|চিকিৎসা|পরামর্শ|ওষুধ|ব্যথা|health|sick/.test(text);
  const hasPhoto = /ছবি|ক্যামেরা|ফটো|পার্ক|দীঘি|photo|camera|park/.test(text);
  const hasThanks = /ধন্যবাদ|থ্যাংকস|শুকরিয়া|thanks|thank/.test(text);
  const hasBye = /পরে|বিদায়|আসছি|যাই|bye|later/.test(text);
  const hasMoney = /টাকা|কাজ|আয়|taka|money|work/.test(text);

  switch (contactId) {
    case 'rahat': {
      if (hasWhere) {
        return {
          textBn: 'আমি সদর মোড়ের বেসেই আছি। ম্যাপে পিন করে দিলাম, সময় করে আয়।',
          waypoint: contact?.waypoint,
        };
      }
      if (hasWeather && isRainy) {
        return {
          textBn: 'বৃষ্টিতে রাস্তা একটু পিচ্ছিল, ভাই। বাইক বা গাড়ি ধীরে চালাস।',
        };
      }
      if (hasMoney) {
        return {
          textBn: `তোর কাছে এখন ৳${ctx.taka} আছে দেখলাম। মাথা ঠান্ডা রেখে চল, বড় সুযোগ সামনে আছে।`,
        };
      }
      if (hasBye) {
        return { textBn: 'ঠিক আছে ভাই, সাবধানে থাকিস। দরকার হলে নক দিস।' };
      }
      if (hasThanks) {
        return { textBn: 'আরে ধন্যবাদের কী আছে! আমরা তো একসাথেই আছি।' };
      }
      if (hasGreeting || hasHowAreYou) {
        return {
          textBn: pickRandom([
            'আলহামদুলিল্লাহ ভালো আছি কাইরো! শহরে এখন বেশ শান্তই আছে, তোর কী খবর?',
            `ভালোই আছি ভাই। ${ctx.zoneNameBn} এর দিকে সব ঠিক আছে তো?`,
            'সব ঠিকঠাক ভাই! দরকার হলে সদর মোড়ে চলে আয়, কথা হবে।',
          ]),
        };
      }
      return {
        textBn: pickRandom([
          'শহরে সবকিছু নজরদারিতে রাখছি। তুই নিরাপদে ঘুরে বেড়া।',
          'ভালো বলেছিস কাইরো। সদর মোড়ে দেখা হলে বিস্তারিত বলব।',
          'সন্ধ্যার পর রাস্তায় একটু সতর্ক থাকিস, ভাই।',
        ]),
      };
    }

    case 'mama': {
      if (hasWhere) {
        return {
          textBn: 'আমার দোকান তো সদর মোড়েই, বাবা! ভোর থেকে রাত পর্যন্ত খোলা থাকে।',
          waypoint: contact?.waypoint,
        };
      }
      if (hasTeaFood) {
        return {
          textBn: pickRandom([
            'একদম কড়া আদা-এলাচ চা রেডি রাখছি! সাথে গরম সিঙ্গারাও আছে।',
            'আরে বললেই হলো! দুধ চা আর একটা বিস্কুট তোমার জন্য আলাদা রাখলাম।',
            'এই তো চুলায় চা ফুটছে, এনার্জি কম হলেই চলে এসো!',
          ]),
        };
      }
      if (hasWeather) {
        return {
          textBn: isRainy
            ? 'বৃষ্টির দিনে গরম চায়ের কোনো জুড়ি নেই বাবা! ছাউনির নিচে চলে এসো।'
            : isFoggy
              ? 'বেশ কুয়াশা পড়েছে আজ! গরম চা খেয়ে শরীরটা গরম করে নাও।'
              : 'আজকের আবহাওয়া দারুণ! বিকেলের আড্ডাটা জমে উঠবে।',
        };
      }
      if (hasBye) {
        return { textBn: 'আসো বাবা, চা ঠান্ডা হওয়ার আগেই চলে এসো!' };
      }
      if (hasThanks) {
        return { textBn: 'দোয়া করি বাবা, ভালো থাকো!' };
      }
      if (hasGreeting || hasHowAreYou) {
        return {
          textBn: pickRandom([
            'এই তো বাবা, দোকানে কাস্টমারের ভিড় সামলাচ্ছি! তুমি কেমন আছো?',
            'আলহামদুলিল্লাহ ভালো আছি! চা-সিঙ্গারা সব গরম আছে, একবার ঢুঁ মেরে যাও।',
          ]),
        };
      }
      return {
        textBn: pickRandom([
          'হাহা, ঠিকই বলেছো বাবা! শহরে ঘোরাঘুরি করে ক্লান্ত হলে একটু বসে যাও।',
          'মামার দোকানে তোমার জন্য সবসময় একটা সিট খালি আছে।',
          `${ctx.isNight ? 'রাত হয়ে গেছে, সাবধানে থেকো' : 'দিনটা ভালো কাটুক'}, কাইরো!`,
        ]),
      };
    }

    case 'arif': {
      if (hasWhere) {
        return {
          textBn: 'আরিফ জেনারেল স্টোর সদর মোড়ের পশ্চিম পাশেই। ম্যাপে লোকেশন দিলাম।',
          waypoint: contact?.waypoint,
        };
      }
      if (hasTeaFood) {
        return {
          textBn: 'আজকে নতুন বিস্কুট, কোল্ড ড্রিংকস আর তাজা রুটি এসেছে। দাম একদম ন্যায্য!',
        };
      }
      if (hasMoney) {
        return { textBn: 'নগদ আর হিসাব দুটোই পরিষ্কার রাখি ভাই। দোকানে এলে দেখাব।' };
      }
      if (hasBye) {
        return { textBn: 'আচ্ছা ভাই, আসবেন অবশ্যই। ভালো থাকবেন!' };
      }
      if (hasThanks) {
        return { textBn: 'কোনো ব্যাপার না ভাই, সবসময় স্বাগতম।' };
      }
      if (hasGreeting || hasHowAreYou) {
        return {
          textBn: pickRandom([
            'ওয়ালাইকুম সালাম কাইরো! ব্যবসা আলহামদুলিল্লাহ ভালো চলছে। তোমার কী লাগবে?',
            'ভালো আছি ভাই। আজকে দোকানে বেশ নতুন মাল উঠেছে।',
          ]),
        };
      }
      return {
        textBn: pickRandom([
          'বুঝলাম ভাই। নিত্যপ্রয়োজনীয় কিছু লাগলে নিঃসংকোচে চলে এসো।',
          'দোকান খোলাই আছে, রাস্তা দিয়ে গেলে একবার খোঁজ নিও।',
        ]),
      };
    }

    case 'rafiq': {
      if (hasWhere) {
        return {
          textBn: 'সদর পুলিশ ফাঁড়িতেই আছি। জরুরি কিছু হলে সরাসরি চলে আসবেন।',
          waypoint: contact?.waypoint,
        };
      }
      if (hasWeather) {
        return {
          textBn: isRainy
            ? 'বৃষ্টির কারণে রাস্তা পিচ্ছিল — গতি সীমিত রাখবেন।'
            : isFoggy
              ? 'ঘন কুয়াশায় অবশ্যই হেডলাইট চালু রেখে চলাচল করবেন।'
              : 'রাস্তায় স্বাভাবিক যান চলাচল চলছে। ট্রাফিক নিয়ম মেনে চলুন।',
        };
      }
      if (hasThanks) {
        return { textBn: 'দায়িত্ব পালন করছি মাত্র। নিরাপদে থাকুন।' };
      }
      if (hasBye) {
        return { textBn: 'ঠিক আছে। সাবধানে চলাচল করবেন।' };
      }
      if (hasGreeting || hasHowAreYou) {
        return {
          textBn: pickRandom([
            'ওয়ালাইকুম সালাম। শহরে আইনশৃঙ্খলা স্বাভাবিক আছে। কোনো সমস্যা?',
            'আমি ভালো আছি, ডিউটিতে আছি। রাস্তায় গাড়ি সাবধানে চালাবেন।',
          ]),
        };
      }
      return {
        textBn: pickRandom([
          'বিষয়টি নজরে রাখছি। কোনো সন্দেহজনক কিছু দেখলে জানাবেন।',
          'নিয়ম মেনে চললে শহরে সবার জন্যই ভালো।',
        ]),
      };
    }

    case 'kabir': {
      if (hasWhere) {
        return {
          textBn: 'সিটি রিকশা গ্যারেজে আছি ভাই, হাতে রেঞ্চ! লোকেশন পাঠালাম।',
          waypoint: contact?.waypoint,
        };
      }
      if (hasVehicle) {
        return {
          textBn: pickRandom([
            'যেকোনো গাড়ি বা বাইক নিয়ে চলে এসো! ব্রেক, ইঞ্জিন, রং — সব ঝকঝকে করে দেব।',
            'একদম রেডি! গ্যারেজে নিয়ে এসো, বন্ধুর ডিসকাউন্টে কাজ করে দেব।',
          ]),
        };
      }
      if (hasWeather && isRainy) {
        return {
          textBn: 'বৃষ্টিতে ব্রেক আর টায়ার চেক করে নিও ভাই, নাহলে স্কিড করতে পারে!',
        };
      }
      if (hasBye) {
        return { textBn: 'আচ্ছা ভাই, রাইড নিয়ে যেকোনো সময় চলে এসো!' };
      }
      if (hasThanks) {
        return { textBn: 'আরে ভাই, তোমার জন্য সবসময়!' };
      }
      if (hasGreeting || hasHowAreYou) {
        return {
          textBn: pickRandom([
            'দারুণ আছি ভাই! গ্যারেজে দুটো গাড়ি টিউন করছি। তোমার রাইড কেমন চলছে?',
            'সব জমে আছে ভাই! ইঞ্জিনের কোনো আওয়াজ বা রঙের কাজ লাগলে জানিও।',
          ]),
        };
      }
      return {
        textBn: pickRandom([
          'হাহা ঠিক আছে ভাই! নতুন রং করতে চাইলে গ্যারেজে চলে এসো।',
          'গাড়ির যত্ন নিলে অনেকদিন ঝামেলা ছাড়া চলে, মনে রেখো।',
        ]),
      };
    }

    case 'sadia': {
      if (hasWhere) {
        return {
          textBn: 'আমি এখন বড় দীঘি পার্কের দিকেই আছি। দারুণ বাতাস দিচ্ছে, আসো!',
          waypoint: contact?.waypoint,
        };
      }
      if (hasPhoto) {
        return {
          textBn: 'অবশ্যই! ফোনের ক্যামেরাটা অন করে বিকেলের আলোয় দারুণ শট নেওয়া যাবে।',
          openApp: 'camera',
        };
      }
      if (hasWeather) {
        return {
          textBn: isRainy
            ? 'বৃষ্টি দেখতে খুব সুন্দর লাগে, তবে ফোনটা ভিজিও না কিন্তু!'
            : 'আকাশটা আজ খুব সুন্দর! পার্কে বসে গল্প করার মতো আবহাওয়া।',
        };
      }
      if (hasBye) {
        return { textBn: 'ওকে, পরে কথা হবে! ভালো থেকো কাইরো।' };
      }
      if (hasThanks) {
        return { textBn: 'তুমিও খুব ভালো থেকো!' };
      }
      if (hasGreeting || hasHowAreYou) {
        return {
          textBn: pickRandom([
            'এই তো ভালো আছি কাইরো! তুমি কেমন আছো? এখন কোন এলাকায়?',
            `ভালো আছি! শুনলাম তুমি ${ctx.zoneNameBn} এর দিকে ঘুরছো।`,
          ]),
        };
      }
      return {
        textBn: pickRandom([
          'সত্যি? শুনে ভালো লাগল! সময় পেলে একদিন চা খেতে বসবো সবাই মিলে।',
          'আচ্ছা, তুমি দারুণ ছবি তুলতে পারো কিন্তু! পার্কের একটা শট নিও।',
          'শহরে নতুন কিছু দেখলে আমাকে জানিও কিন্তু!',
        ]),
      };
    }

    case 'karim': {
      if (hasHealth) {
        return {
          textBn:
            'শরীর দুর্বল লাগলে দেরি না করে কিছু পুষ্টিকর খাবার খাও আর একটু বিশ্রাম নাও। প্রয়োজনে হাসপাতালে চলে এসো।',
        };
      }
      if (hasWeather && isRainy) {
        return {
          textBn: 'বৃষ্টিতে ভিজে জ্বর বাধিয়ে নিও না। শুকনো জামা পরো আর গরম চা খাও।',
        };
      }
      if (hasThanks) {
        return { textBn: 'সর্বদা সুস্থ থাকো কাইরো, এটাই চাই।' };
      }
      if (hasBye) {
        return { textBn: 'নিজের যত্ন নিও। প্রয়োজন হলে জানিও।' };
      }
      if (hasGreeting || hasHowAreYou) {
        return {
          textBn:
            'ওয়ালাইকুম সালাম কাইরো। আমি ভালো আছি। তুমি নিয়মিত খাবার আর বিশ্রাম নিচ্ছো তো?',
        };
      }
      return {
        textBn: pickRandom([
          'রাস্তায় সাবধানে চলাচল করো আর ঝগড়া-বিবাদ এড়িয়ে চলো।',
          'স্বাস্থ্যই বড় সম্পদ কাইরো। ক্লান্ত লাগলে একটু জিরিয়ে নিও।',
        ]),
      };
    }

    default:
      return { textBn: 'ঠিক আছে, কথা শুনে ভালো লাগল!' };
  }
}

export interface PhoneMissionItem {
  id: string;
  titleBn: string;
  titleEn: string;
  descBn: string;
  status: 'active' | 'available' | 'completed' | 'locked';
  rewardText: string;
  stepText?: string;
  waypoint?: WaypointTarget;
}

export function buildPhoneMissionsList(
  storyMission: StoryMissionHudState,
  _completedActivities: string[],
  missingBus?: MissingBusHudState,
  lastSignal?: LastSignalHudState,
): PhoneMissionItem[] {
  const firstMoveStatus: PhoneMissionItem['status'] = storyMission.active
    ? 'active'
    : storyMission.completed
      ? 'completed'
      : 'available';

  const missingBusStatus: PhoneMissionItem['status'] = missingBus?.active
    ? 'active'
    : missingBus?.completed
      ? 'completed'
      : 'available';

  const lastSignalStatus: PhoneMissionItem['status'] = lastSignal?.active
    ? 'active'
    : lastSignal?.completed
      ? 'completed'
      : 'available';

  return [
    {
      id: storyMission.id,
      titleBn: storyMission.titleBn,
      titleEn: storyMission.titleEn,
      descBn:
        storyMission.active && storyMission.objectiveBn
          ? storyMission.objectiveBn
          : storyMission.completed
            ? 'সদর মোড়ে প্রথম মিশন সফলভাবে সম্পন্ন হয়েছে।'
            : 'সদর মোড়ে রাহাত ভাইয়ের সাথে দেখা করে প্রথম পদক্ষেপ শুরু করুন।',
      status: firstMoveStatus,
      rewardText: storyMission.completed ? 'Reward Claimed · +50 XP Replay' : '$2,500 · +150 XP',
      stepText: storyMission.active
        ? `Step ${storyMission.step}/${storyMission.totalSteps}`
        : undefined,
      waypoint: {
        x: storyMission.startX,
        z: storyMission.startZ,
        labelBn: storyMission.titleBn,
        labelEn: storyMission.titleEn,
      },
    },
    {
      id: missingBus?.id ?? 'story_02_missing_bus',
      titleBn: missingBus?.titleBn ?? 'হারিয়ে যাওয়া বাস',
      titleEn: missingBus?.titleEn ?? 'THE MISSING BUS',
      descBn:
        missingBus?.active && missingBus.objectiveBn
          ? missingBus.objectiveBn
          : missingBus?.completed
            ? 'জালাল চাচা ও মেঘনা এক্সপ্রেস বাস নিরাপদে টার্মিনালে ফিরে এসেছে।'
            : 'কুমিল্লা বাস টার্মিনালে রাফি ভাইয়ের সাথে দেখা করে নিখোঁজ বাস ও জালাল চাচার খোঁজ নিন।',
      status: missingBusStatus,
      rewardText: missingBus?.completed ? 'Reward Claimed · +80 XP Replay' : '$5,000 · +240 XP',
      stepText: missingBus?.active
        ? `Step ${missingBus.step}/${missingBus.totalSteps}`
        : undefined,
      waypoint: missingBus?.active && missingBus.objectiveTarget
        ? {
            x: missingBus.objectiveTarget.x,
            z: missingBus.objectiveTarget.z,
            labelBn: missingBus.objectiveTarget.labelBn,
            labelEn: missingBus.titleEn,
          }
        : {
            x: missingBus?.startX ?? 11.2,
            z: missingBus?.startZ ?? -72.0,
            labelBn: 'কুমিল্লা বাস টার্মিনাল',
            labelEn: 'Cumilla Bus Terminal',
          },
    },
    {
      id: lastSignal?.id ?? 'story_03_last_signal',
      titleBn: lastSignal?.titleBn ?? 'শেষ সংকেত',
      titleEn: lastSignal?.titleEn ?? 'THE LAST SIGNAL',
      descBn:
        lastSignal?.active && lastSignal.objectiveBn
          ? lastSignal.objectiveBn
          : lastSignal?.completed
            ? 'রহস্যময় সংকেতের সূত্র ধরে গোপন গুদামের সত্য উদঘাটিত হয়েছে — তবে গল্প এখনও শেষ হয়নি।'
            : 'রাতের আঁধারে বাড়ির সামনে রহস্যময় একটি ফোন কল অপেক্ষা করছে।',
      status: lastSignalStatus,
      rewardText: lastSignal?.completed ? 'Reward Claimed · +120 XP Replay' : '$8,500 · +380 XP',
      stepText: lastSignal?.active
        ? `Step ${lastSignal.step}/${lastSignal.totalSteps}`
        : undefined,
      waypoint: lastSignal?.active && lastSignal.objectiveTarget
        ? {
            x: lastSignal.objectiveTarget.x,
            z: lastSignal.objectiveTarget.z,
            labelBn: lastSignal.objectiveTarget.labelBn,
            labelEn: lastSignal.titleEn,
          }
        : {
            x: lastSignal?.startX ?? 14.5,
            z: lastSignal?.startZ ?? 41.0,
            labelBn: 'শেষ সংকেত · বাড়ির সামনে',
            labelEn: 'The Last Signal',
          },
    },
  ];
}
