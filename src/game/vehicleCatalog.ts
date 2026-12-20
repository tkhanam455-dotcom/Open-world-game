import {
  VehicleAccessoryStyle,
  VehicleCatalogEntry,
  VehicleCustomization,
  VehicleHeadlightStyle,
  VehicleInteriorColor,
  VehicleVariantName,
  VehicleWheelStyle,
} from './types';

const GARAGE_STORAGE_KEY = 'bangladeshi_city_garage_v1';

export const PAINT_SWATCHES_DEFAULT: { name: string; hex: string }[] = [
  { name: 'Pearl White', hex: '#f4f4f1' },
  { name: 'Silver Metallic', hex: '#cbd5e1' },
  { name: 'Royal Navy', hex: '#1e3a5f' },
  { name: 'Crimson Red', hex: '#b91c1c' },
  { name: 'Emerald Teal', hex: '#0f766e' },
  { name: 'Jet Black', hex: '#18181b' },
  { name: 'Burnt Amber', hex: '#c2410c' },
  { name: 'Gunmetal Grey', hex: '#475569' },
];

export const WHEEL_STYLE_LABELS: Record<VehicleWheelStyle, string> = {
  stock: 'Factory Stock',
  sport5: '5-Spoke Sport',
  luxury10: '10-Spoke Twin-V',
  deepdish: 'Dark Deep-Dish',
  wire: 'Classic Wire Spoke',
};

export const HEADLIGHT_STYLE_LABELS: Record<VehicleHeadlightStyle, { label: string; color: number; emissive: number }> = {
  halogen: { label: 'Halogen Warm', color: 0xfff5d6, emissive: 0xffe4a0 },
  hid: { label: 'HID Ice White', color: 0xf8fafc, emissive: 0xe0f2fe },
  xenon: { label: 'Xenon Blue', color: 0xe0f2fe, emissive: 0x60a5fa },
  amber: { label: 'JDM Amber Fog', color: 0xfef3c7, emissive: 0xf59e0b },
};

export const ACCESSORY_LABELS: Record<VehicleAccessoryStyle, string> = {
  none: 'Factory Clean',
  spoiler: 'Sport Spoiler',
  roofrack: 'Roof Carrier',
  visors: 'Rain Visors',
  crashguard: 'Steel Crash Guard',
};

export const INTERIOR_COLOR_LABELS: Record<VehicleInteriorColor, { label: string; hex: number }> = {
  charcoal: { label: 'Charcoal Black', hex: 0x1f242b },
  tan: { label: 'Ivory Tan', hex: 0xd6c7b2 },
  cognac: { label: 'Saddle Cognac', hex: 0x854d27 },
  crimson: { label: 'Sport Crimson', hex: 0x7f1d1d },
};

export const VEHICLE_CATALOG: VehicleCatalogEntry[] = [
  // CARS
  {
    variantName: 'premio',
    kind: 'car',
    category: 'car',
    nameBn: 'টয়োটা প্রিমিও (F-EX)',
    nameEn: 'Toyota Premio F-EX',
    subtitle: '260-Series Executive Sedan · Chrome Matrix Grille',
    yearRange: '2016–2021',
    defaultColor: '#f5f6f3',
    swatches: PAINT_SWATCHES_DEFAULT,
    specs: { topSpeedKmh: 185, acceleration: 78, handling: 84, seats: 5 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'spoiler', 'visors'],
    supportsInterior: true,
    defaultPlate: 'PREMIO',
  },
  {
    variantName: 'premio_2016',
    kind: 'car',
    category: 'car',
    nameBn: 'টয়োটা প্রিমিও (২০১৬)',
    nameEn: 'Toyota Premio (2016)',
    subtitle: '2016 NZT260 Facelift · Executive Multi-Bar Chrome Grille',
    yearRange: '2016',
    defaultColor: '#f4f4f1',
    swatches: [
      { name: 'Pearl White', hex: '#f4f4f1' },
      { name: 'Champagne Silver', hex: '#d1cdc2' },
      { name: 'Jet Black', hex: '#141619' },
      { name: 'Wine Red', hex: '#6e1d26' },
      { name: 'Midnight Blue', hex: '#172542' },
    ],
    specs: { topSpeedKmh: 186, acceleration: 79, handling: 85, seats: 5 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'spoiler', 'visors'],
    supportsInterior: true,
    defaultPlate: 'DHAKA METRO GA 42',
  },
  {
    variantName: 'corolla_axio_2018',
    kind: 'car',
    category: 'car',
    nameBn: 'টয়োটা করোলা অ্যাক্সিও (২০১৮)',
    nameEn: 'Toyota Corolla Axio (2018)',
    subtitle: '2018 NZE161 Facelift · Sharp LED Grille & Sport Intake',
    yearRange: '2018',
    defaultColor: '#cbd5e1',
    swatches: [
      { name: 'Silver Metallic', hex: '#cbd5e1' },
      { name: 'Super White', hex: '#f4f4f2' },
      { name: 'Obsidian Black', hex: '#18181b' },
      { name: 'Slate Blue', hex: '#334e68' },
      { name: 'Bronze Mica', hex: '#5c4b3c' },
    ],
    specs: { topSpeedKmh: 180, acceleration: 77, handling: 86, seats: 5 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'spoiler', 'visors'],
    supportsInterior: true,
    defaultPlate: 'DHAKA METRO GA 37',
  },
  {
    variantName: 'allion',
    kind: 'car',
    category: 'car',
    nameBn: 'টয়োটা এলিয়ন (A15)',
    nameEn: 'Toyota Allion A15',
    subtitle: 'NZT260 Sport-Executive Sedan · 3-Bar Chrome Grille',
    yearRange: '2012–2020',
    defaultColor: '#1e3a5f',
    swatches: PAINT_SWATCHES_DEFAULT,
    specs: { topSpeedKmh: 182, acceleration: 76, handling: 82, seats: 5 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'spoiler', 'visors'],
    supportsInterior: true,
    defaultPlate: 'DHAKA METRO GA 21',
  },
  {
    variantName: 'chr',
    kind: 'car',
    category: 'car',
    nameBn: 'টয়োটা C-HR (হাইব্রিড)',
    nameEn: 'Toyota C-HR Hybrid',
    subtitle: 'Compact Coupe-SUV · Contrast Roof & Sculpted Fenders',
    yearRange: '2018–2023',
    defaultColor: '#0f766e',
    swatches: PAINT_SWATCHES_DEFAULT,
    specs: { topSpeedKmh: 190, acceleration: 84, handling: 88, seats: 5 },
    unlockCost: 180,
    starterUnlocked: false,
    supportedAccessories: ['none', 'spoiler', 'roofrack', 'visors'],
    supportsInterior: true,
    defaultPlate: 'DHAKA GHA 15-88',
  },
  {
    variantName: 'honda_civic',
    kind: 'car',
    category: 'car',
    nameBn: 'ক্লাসিক হোন্ডা সিভিক',
    nameEn: 'Classic Honda Civic',
    subtitle: '90s JDM Hatchback/Sedan · Low-Slung Street Icon',
    yearRange: '1992–1999',
    defaultColor: '#991b1b',
    swatches: PAINT_SWATCHES_DEFAULT,
    specs: { topSpeedKmh: 178, acceleration: 80, handling: 86, seats: 4 },
    unlockCost: 120,
    starterUnlocked: false,
    supportedAccessories: ['none', 'spoiler', 'visors'],
    supportsInterior: true,
    defaultPlate: 'DHAKA KA 11-409',
  },

  // MOTORCYCLES
  {
    variantName: 'cb_hornet_160r',
    kind: 'motorcycle',
    category: 'motorcycle',
    nameBn: 'হোন্ডা CB হর্নেট ১৬০R',
    nameEn: 'Honda CB Hornet 160R',
    subtitle: '162.7cc Streetfighter · Angular LED Headlamp & X-Taillight',
    yearRange: '2016–2024',
    defaultColor: '#2f9e1f',
    swatches: [
      { name: 'Striking Green', hex: '#2f9e1f' },
      { name: 'Sports Red', hex: '#dc2626' },
      { name: 'Mars Orange', hex: '#ea580c' },
      { name: 'Athletic Blue', hex: '#1d4ed8' },
      { name: 'Pearl Nightstar Black', hex: '#18181b' },
    ],
    specs: { topSpeedKmh: 124, acceleration: 81, handling: 91, seats: 2 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'crashguard'],
    supportsInterior: false,
    defaultPlate: 'DHAKA LA 48-16',
  },
  {
    variantName: 'yamaha_r15_v4',
    kind: 'motorcycle',
    category: 'motorcycle',
    nameBn: 'ইয়ামাহা R15 V4',
    nameEn: 'Yamaha R15 V4',
    subtitle: '155cc VVA Supersport · M-Duct Bi-LED & Gold USD Forks',
    yearRange: '2022–2025',
    defaultColor: '#1a45c8',
    swatches: [
      { name: 'Racing Blue', hex: '#1a45c8' },
      { name: 'Metallic Red', hex: '#b91c1c' },
      { name: 'Dark Knight Matte', hex: '#1f2329' },
      { name: 'Intensity White', hex: '#f4f4f2' },
    ],
    specs: { topSpeedKmh: 152, acceleration: 94, handling: 96, seats: 2 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'crashguard'],
    supportsInterior: false,
    defaultPlate: 'DHAKA LA 44-V4',
  },
  {
    variantName: 'r15',
    kind: 'motorcycle',
    category: 'motorcycle',
    nameBn: 'ইয়ামাহা YZF-R15',
    nameEn: 'Yamaha YZF-R15 V3/V4',
    subtitle: '155cc Full-Faired Supersport · USD Gold Forks',
    yearRange: '2019–2025',
    defaultColor: '#1d4ed8',
    swatches: [
      { name: 'Racing Blue', hex: '#1d4ed8' },
      { name: 'Monster Black', hex: '#18181b' },
      { name: 'Pearl White', hex: '#f4f4f1' },
      { name: 'MotoGP Crimson', hex: '#b91c1c' },
      { name: 'Cyan Storm', hex: '#0891b2' },
    ],
    specs: { topSpeedKmh: 148, acceleration: 92, handling: 94, seats: 2 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'crashguard'],
    supportsInterior: false,
    defaultPlate: 'DHAKA LA 44-15',
  },
  {
    variantName: 'fzs',
    kind: 'motorcycle',
    category: 'motorcycle',
    nameBn: 'ইয়ামাহা FZ-S FI V3',
    nameEn: 'Yamaha FZ-S FI',
    subtitle: '149cc Streetfighter · Muscular Tank Shrouds & Stepped Seat',
    yearRange: '2019–2024',
    defaultColor: '#27272a',
    swatches: [
      { name: 'Knight Matte Black', hex: '#27272a' },
      { name: 'Imperial Red', hex: '#b91c1c' },
      { name: 'Racing Cyan', hex: '#0284c7' },
      { name: 'Metallic Olive', hex: '#3f6212' },
    ],
    specs: { topSpeedKmh: 128, acceleration: 82, handling: 90, seats: 2 },
    unlockCost: 90,
    starterUnlocked: false,
    supportedAccessories: ['none', 'crashguard'],
    supportsInterior: false,
    defaultPlate: 'DHAKA LA 38-92',
  },
  {
    variantName: 'classic_honda',
    kind: 'motorcycle',
    category: 'motorcycle',
    nameBn: 'ক্লাসিক ভিন্টেজ হোন্ডা',
    nameEn: 'Classic Vintage Honda',
    subtitle: 'Heritage CD/CG 125 · Chrome Fenders, Teardrop Tank & Twin Shocks',
    yearRange: '1984–1998',
    defaultColor: '#991b1b',
    swatches: [
      { name: 'Heritage Candy Red', hex: '#991b1b' },
      { name: 'Classic Black', hex: '#18181b' },
      { name: 'Royal Teal', hex: '#115e59' },
      { name: 'Vintage Cream', hex: '#e7e5e4' },
    ],
    specs: { topSpeedKmh: 108, acceleration: 68, handling: 82, seats: 2 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'crashguard'],
    supportsInterior: false,
    defaultPlate: 'DHAKA HA 07-12',
  },
  {
    variantName: 'commuter_bike',
    kind: 'motorcycle',
    category: 'motorcycle',
    nameBn: 'কমিউটার ১১০cc বাইক',
    nameEn: 'Commuter 110cc Street',
    subtitle: 'Daily Street Workhorse · Bikini Cowl, Saree Guard & Grab Rail',
    yearRange: '2016–2024',
    defaultColor: '#1e293b',
    swatches: [
      { name: 'Graphite Black', hex: '#1e293b' },
      { name: 'Cobalt Blue', hex: '#1e40af' },
      { name: 'Burgundy Red', hex: '#7f1d1d' },
      { name: 'Silver Slate', hex: '#64748b' },
    ],
    specs: { topSpeedKmh: 104, acceleration: 66, handling: 85, seats: 2 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'crashguard'],
    supportsInterior: false,
    defaultPlate: 'DHAKA HA 52-11',
  },

  // LOCAL & COMMERCIAL
  {
    variantName: 'mishuk',
    kind: 'mishuk',
    category: 'utility',
    nameBn: 'অটো মিশুক (ইজি বাইক)',
    nameEn: 'Auto Mishuk',
    subtitle: 'Bangladeshi Electric Neighborhood 3-Wheeler',
    yearRange: 'City Fleet',
    defaultColor: '#166534',
    swatches: [
      { name: 'City Forest Green', hex: '#166534' },
      { name: 'Dhaka Cobalt Blue', hex: '#1e40af' },
      { name: 'Crimson Red', hex: '#b91c1c' },
      { name: 'Mustard Yellow', hex: '#ca8a04' },
    ],
    specs: { topSpeedKmh: 62, acceleration: 58, handling: 78, seats: 5 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'roofrack'],
    supportsInterior: false,
    defaultPlate: 'MISHUK-204',
  },
  {
    variantName: 'cng',
    kind: 'cng',
    category: 'utility',
    nameBn: 'সিএনজি অটো-রিকশা',
    nameEn: 'CNG Auto-Rickshaw',
    subtitle: 'Iconic Green-Yellow Gas-Powered 3-Wheeler',
    yearRange: 'Standard Meter',
    defaultColor: '#0e753d',
    swatches: [
      { name: 'Dhaka Emerald Green', hex: '#0e753d' },
      { name: 'Teal Green', hex: '#0f766e' },
      { name: 'Slate Grey', hex: '#334155' },
    ],
    specs: { topSpeedKmh: 68, acceleration: 64, handling: 80, seats: 4 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none', 'roofrack'],
    supportsInterior: false,
    defaultPlate: 'DHAKA THA 11',
  },
  {
    variantName: 'rickshaw',
    kind: 'rickshaw',
    category: 'utility',
    nameBn: 'ঐতিহ্যবাহী রিকশা',
    nameEn: 'Cycle Rickshaw',
    subtitle: 'Hand-Painted Folk Art Canopy · Brass Bell',
    yearRange: 'Heritage Craft',
    defaultColor: '#dc2626',
    swatches: [
      { name: 'Folk Crimson', hex: '#dc2626' },
      { name: 'Peacock Blue', hex: '#2563eb' },
      { name: 'Bengal Green', hex: '#16a34a' },
    ],
    specs: { topSpeedKmh: 32, acceleration: 42, handling: 88, seats: 3 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none'],
    supportsInterior: false,
    defaultPlate: 'CITY-714',
  },
  {
    variantName: 'van',
    kind: 'van',
    category: 'utility',
    nameBn: 'ডেলিভারি ভ্যান (পিকআপ)',
    nameEn: 'Commercial Delivery Van',
    subtitle: 'Covered Box Pickup · Bazaar Logistics Carrier',
    yearRange: 'Commercial',
    defaultColor: '#f8fafc',
    swatches: [
      { name: 'Commercial White', hex: '#f8fafc' },
      { name: 'Utility Blue', hex: '#1d4ed8' },
      { name: 'Industrial Silver', hex: '#94a3b8' },
    ],
    specs: { topSpeedKmh: 76, acceleration: 52, handling: 64, seats: 2 },
    unlockCost: 100,
    starterUnlocked: false,
    supportedAccessories: ['none', 'roofrack'],
    supportsInterior: true,
    defaultPlate: 'DHAKA DA 14',
  },
  {
    variantName: 'bus',
    kind: 'bus',
    category: 'utility',
    nameBn: 'লোকাল সিটি বাস',
    nameEn: 'Local City Bus',
    subtitle: 'Express Route Transit · Twin Headlamps & Roof Carrier',
    yearRange: 'City Line',
    defaultColor: '#b92228',
    swatches: [
      { name: 'Express Crimson', hex: '#b92228' },
      { name: 'Metro Green', hex: '#16683f' },
      { name: 'Royal Blue', hex: '#1e3a8a' },
    ],
    specs: { topSpeedKmh: 70, acceleration: 44, handling: 52, seats: 36 },
    unlockCost: 140,
    starterUnlocked: false,
    supportedAccessories: ['none', 'roofrack'],
    supportsInterior: true,
    defaultPlate: 'DHAKA BA 11',
  },
  {
    variantName: 'truck',
    kind: 'truck',
    category: 'utility',
    nameBn: 'কার্গো ট্রাক',
    nameEn: 'Bangladeshi Cargo Truck',
    subtitle: 'Heavy Steel Bumper · Decorated Timber Freight Bed',
    yearRange: 'Highway Freight',
    defaultColor: '#b45309',
    swatches: [
      { name: 'Timber Amber', hex: '#b45309' },
      { name: 'Emerald Green', hex: '#15803d' },
      { name: 'Royal Maroon', hex: '#7f1d1d' },
    ],
    specs: { topSpeedKmh: 66, acceleration: 38, handling: 48, seats: 2 },
    unlockCost: 160,
    starterUnlocked: false,
    supportedAccessories: ['none', 'roofrack'],
    supportsInterior: true,
    defaultPlate: 'DHAKA TA 16',
  },
  {
    variantName: 'bicycle',
    kind: 'bicycle',
    category: 'utility',
    nameBn: 'রোড বাইসাইকেল',
    nameEn: 'Road Bicycle',
    subtitle: 'Lightweight Steel Frame · Wire Spoke Rims',
    yearRange: 'Classic',
    defaultColor: '#1e293b',
    swatches: [
      { name: 'Matte Slate', hex: '#1e293b' },
      { name: 'Signal Red', hex: '#b91c1c' },
      { name: 'Forest Green', hex: '#166534' },
    ],
    specs: { topSpeedKmh: 35, acceleration: 55, handling: 95, seats: 1 },
    unlockCost: 0,
    starterUnlocked: true,
    supportedAccessories: ['none'],
    supportsInterior: false,
    defaultPlate: 'CYCLE',
  },
];

export function getVehicleCatalogEntry(variantName: VehicleVariantName): VehicleCatalogEntry {
  return (
    VEHICLE_CATALOG.find((e) => e.variantName === variantName) ??
    VEHICLE_CATALOG[0]
  );
}

export function getDefaultCustomization(variantName: VehicleVariantName): VehicleCustomization {
  const entry = getVehicleCatalogEntry(variantName);
  return {
    paintColor: entry.defaultColor,
    wheelStyle: 'stock',
    headlightStyle:
      variantName === 'cb_hornet_160r' ||
      variantName === 'yamaha_r15_v4' ||
      variantName === 'r15' ||
      variantName === 'fzs' ||
      variantName === 'chr' ||
      variantName === 'corolla_axio_2018' ||
      variantName === 'premio_2016'
        ? 'hid'
        : 'halogen',
    plateText: entry.defaultPlate,
    accessory: 'none',
    interiorColor: variantName === 'premio' || variantName === 'premio_2016' ? 'tan' : 'charcoal',
  };
}

interface StoredGarageState {
  unlocked: VehicleVariantName[];
  customizations: Partial<Record<VehicleVariantName, VehicleCustomization>>;
}

function readStoredGarage(): StoredGarageState {
  const defaultUnlocked = VEHICLE_CATALOG.filter((v) => v.starterUnlocked).map((v) => v.variantName);
  try {
    const raw = localStorage.getItem(GARAGE_STORAGE_KEY);
    if (!raw) return { unlocked: defaultUnlocked, customizations: {} };
    const parsed = JSON.parse(raw) as Partial<StoredGarageState>;
    const mergedUnlocked = Array.from(new Set([...defaultUnlocked, ...(parsed.unlocked ?? [])]));
    return {
      unlocked: mergedUnlocked,
      customizations: parsed.customizations ?? {},
    };
  } catch {
    return { unlocked: defaultUnlocked, customizations: {} };
  }
}

function writeStoredGarage(state: StoredGarageState): void {
  try {
    localStorage.setItem(GARAGE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function getVehicleCustomization(variantName: VehicleVariantName): VehicleCustomization {
  const stored = readStoredGarage().customizations[variantName];
  const def = getDefaultCustomization(variantName);
  return stored ? { ...def, ...stored } : def;
}

export function saveVehicleCustomization(
  variantName: VehicleVariantName,
  custom: VehicleCustomization,
): void {
  const state = readStoredGarage();
  state.customizations[variantName] = custom;
  writeStoredGarage(state);
}

export function getUnlockedVehicles(): VehicleVariantName[] {
  return readStoredGarage().unlocked;
}

export function unlockVehicleInStorage(variantName: VehicleVariantName): VehicleVariantName[] {
  const state = readStoredGarage();
  if (!state.unlocked.includes(variantName)) {
    state.unlocked.push(variantName);
    writeStoredGarage(state);
  }
  return state.unlocked;
}
