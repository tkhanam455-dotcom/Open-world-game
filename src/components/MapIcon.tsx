import React from 'react';
import { LandmarkMarker } from '../game/types';

export type LandmarkCategory = LandmarkMarker['category'];

export type LegendGroupId = 'essential' | 'commerce' | 'transport' | 'outdoors';

export interface CategoryVisualMeta {
  category: LandmarkCategory;
  group: LegendGroupId;
  labelBn: string;
  labelEn: string;
  bg: string;
  stroke: string;
  fg: string;
  /** Higher priority stays visible when icons are close together at low zoom */
  priority: number;
}

export const LEGEND_GROUPS: readonly { id: LegendGroupId; titleBn: string; titleEn: string }[] = [
  { id: 'essential', titleBn: 'জরুরি ও নিরাপদ স্থান', titleEn: 'Essential & Safe' },
  { id: 'commerce', titleBn: 'বাজার ও খাবার', titleEn: 'Markets & Dining' },
  { id: 'transport', titleBn: 'যানবাহন ও জ্বালানি', titleEn: 'Auto & Transit' },
  { id: 'outdoors', titleBn: 'পার্ক, গ্রাম ও খেলা', titleEn: 'Outdoors & Leisure' },
];

export const CATEGORY_META: Record<LandmarkCategory, CategoryVisualMeta> = {
  safe_house: {
    category: 'safe_house',
    group: 'essential',
    labelBn: 'সেফ হাউস',
    labelEn: 'Safe House',
    bg: '#059669',
    stroke: '#a7f3d0',
    fg: '#ffffff',
    priority: 100,
  },
  police: {
    category: 'police',
    group: 'essential',
    labelBn: 'পুলিশ স্টেশন',
    labelEn: 'Police Station',
    bg: '#1d4ed8',
    stroke: '#bfdbfe',
    fg: '#ffffff',
    priority: 95,
  },
  hospital: {
    category: 'hospital',
    group: 'essential',
    labelBn: 'হাসপাতাল / ক্লিনিক',
    labelEn: 'Hospital',
    bg: '#dc2626',
    stroke: '#fecaca',
    fg: '#ffffff',
    priority: 92,
  },
  school: {
    category: 'school',
    group: 'essential',
    labelBn: 'স্কুল / বিশ্ববিদ্যালয়',
    labelEn: 'School / Uni',
    bg: '#4f46e5',
    stroke: '#c7d2fe',
    fg: '#ffffff',
    priority: 72,
  },
  mosque: {
    category: 'mosque',
    group: 'essential',
    labelBn: 'মসজিদ',
    labelEn: 'Mosque',
    bg: '#047857',
    stroke: '#99f6e4',
    fg: '#fef08a',
    priority: 76,
  },
  market: {
    category: 'market',
    group: 'commerce',
    labelBn: 'মার্কেট / বাজার',
    labelEn: 'Market',
    bg: '#d97706',
    stroke: '#fde68a',
    fg: '#ffffff',
    priority: 82,
  },
  restaurant: {
    category: 'restaurant',
    group: 'commerce',
    labelBn: 'রেস্তোরাঁ / ক্যাফে',
    labelEn: 'Restaurant',
    bg: '#ea580c',
    stroke: '#fed7aa',
    fg: '#ffffff',
    priority: 74,
  },
  street_food: {
    category: 'street_food',
    group: 'commerce',
    labelBn: 'স্ট্রিট ফুড',
    labelEn: 'Street Food',
    bg: '#c2410c',
    stroke: '#fdba74',
    fg: '#fef9c3',
    priority: 70,
  },
  tea: {
    category: 'tea',
    group: 'commerce',
    labelBn: 'চায়ের দোকান',
    labelEn: 'Tea Stall',
    bg: '#92400e',
    stroke: '#fde68a',
    fg: '#fef3c7',
    priority: 58,
  },
  shop: {
    category: 'shop',
    group: 'commerce',
    labelBn: 'দোকান / স্টোর',
    labelEn: 'Shop',
    bg: '#b45309',
    stroke: '#fef08a',
    fg: '#ffffff',
    priority: 52,
  },
  weapon_shop: {
    category: 'weapon_shop',
    group: 'commerce',
    labelBn: 'গিয়ার ও আর্মরি',
    labelEn: 'Gear Shop',
    bg: '#be123c',
    stroke: '#fecdd3',
    fg: '#ffffff',
    priority: 88,
  },
  garage: {
    category: 'garage',
    group: 'transport',
    labelBn: 'গ্যারেজ ও ওয়ার্কশপ',
    labelEn: 'Garage',
    bg: '#475569',
    stroke: '#e2e8f0',
    fg: '#fbbf24',
    priority: 86,
  },
  fuel: {
    category: 'fuel',
    group: 'transport',
    labelBn: 'ফুয়েল স্টেশন',
    labelEn: 'Fuel Station',
    bg: '#ca8a04',
    stroke: '#fef08a',
    fg: '#0c0a09',
    priority: 84,
  },
  bus: {
    category: 'bus',
    group: 'transport',
    labelBn: 'বাস স্ট্যান্ড',
    labelEn: 'Bus Stand',
    bg: '#0284c7',
    stroke: '#bae6fd',
    fg: '#ffffff',
    priority: 80,
  },
  bridge: {
    category: 'bridge',
    group: 'transport',
    labelBn: 'নদী সেতু',
    labelEn: 'River Bridge',
    bg: '#0f766e',
    stroke: '#99f6e4',
    fg: '#ffffff',
    priority: 78,
  },
  airport: {
    category: 'airport',
    group: 'transport',
    labelBn: 'বিমানবন্দর',
    labelEn: 'Airport',
    bg: '#0369a1',
    stroke: '#bae6fd',
    fg: '#ffffff',
    priority: 99,
  },
  parking: {
    category: 'parking',
    group: 'transport',
    labelBn: 'পার্কিং',
    labelEn: 'Parking',
    bg: '#334155',
    stroke: '#cbd5e1',
    fg: '#ffffff',
    priority: 45,
  },
  park: {
    category: 'park',
    group: 'outdoors',
    labelBn: 'পার্ক ও লেক',
    labelEn: 'Park / Lake',
    bg: '#16a34a',
    stroke: '#bbf7d0',
    fg: '#ffffff',
    priority: 68,
  },
  village: {
    category: 'village',
    group: 'outdoors',
    labelBn: 'গ্রাম / জনপদ',
    labelEn: 'Village',
    bg: '#4d7c0f',
    stroke: '#d9f99d',
    fg: '#ffffff',
    priority: 66,
  },
  sports: {
    category: 'sports',
    group: 'outdoors',
    labelBn: 'খেলার মাঠ / স্টেডিয়াম',
    labelEn: 'Sports / Field',
    bg: '#15803d',
    stroke: '#fde047',
    fg: '#ffffff',
    priority: 64,
  },
  fishing: {
    category: 'fishing',
    group: 'outdoors',
    labelBn: 'মাছ ধরার ঘাট',
    labelEn: 'Fishing Spot',
    bg: '#0369a1',
    stroke: '#7dd3fc',
    fg: '#ffffff',
    priority: 54,
  },
  racing: {
    category: 'racing',
    group: 'outdoors',
    labelBn: 'রেসিং জোন',
    labelEn: 'Racing',
    bg: '#9333ea',
    stroke: '#e9d5ff',
    fg: '#ffffff',
    priority: 62,
  },
};

export const ALL_CATEGORIES: LandmarkCategory[] = Object.keys(CATEGORY_META) as LandmarkCategory[];

/**
 * Pure vector glyph centered inside a [-8..8, -8..8] coordinate box.
 * Identical rendering in SVG map, SVG minimap, and DOM legend badges.
 */
export const MapGlyphPaths: React.FC<{ category: LandmarkCategory; color: string }> = ({
  category,
  color,
}) => {
  switch (category) {
    case 'safe_house':
      return (
        <g fill="none" stroke={color} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-5.5 0.2 L0 -4.8 L5.5 0.2" />
          <path d="M-3.8 -0.8 V4.8 H3.8 V-0.8" />
          <path d="M-1.2 4.8 V2.0 H1.2 V4.8" />
        </g>
      );
    case 'police':
      return (
        <path
          d="M0 -5.2 L4.4 -3.2 V0.4 C4.4 3.1 2.4 4.8 0 5.6 C-2.4 4.8 -4.4 3.1 -4.4 0.4 V-3.2 Z"
          fill="none"
          stroke={color}
          strokeWidth="1.65"
          strokeLinejoin="round"
        />
      );
    case 'hospital':
      return (
        <path
          d="M-1.6 -4.6 H1.6 V-1.6 H4.6 V1.6 H1.6 V4.6 H-1.6 V1.6 H-4.6 V-1.6 H-1.6 Z"
          fill={color}
        />
      );
    case 'school':
      return (
        <g fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="0,-4.8 5.6,-1.8 0,1.2 -5.6,-1.8" fill={color} fillOpacity="0.22" />
          <path d="M-3.4 -0.4 V2.8 C-1.8 4.2 1.8 4.2 3.4 2.8 V-0.4" />
          <path d="M5.6 -1.8 V2.4" />
        </g>
      );
    case 'mosque':
      return (
        <g fill={color}>
          <path d="M-3.8 1.2 C-3.8 -2.2 0 -4.6 0 -4.6 C0 -4.6 3.8 -2.2 3.8 1.2 Z" />
          <rect x="-4.8" y="1.4" width="9.6" height="3.2" rx="0.6" />
          <rect x="-0.45" y="-5.9" width="0.9" height="1.6" />
        </g>
      );
    case 'market':
      return (
        <g fill="none" stroke={color} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-4.6 -1.0 H4.6 L3.8 4.6 H-3.8 Z" />
          <path d="M-2.2 -1.0 C-2.2 -3.4 -1.2 -4.6 0 -4.6 C1.2 -4.6 2.2 -3.4 2.2 -1.0" />
        </g>
      );
    case 'restaurant':
      return (
        <g fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-2.6 -4.8 V-0.5 M-4.0 -4.8 V-1.6 C-4.0 -0.6 -1.2 -0.6 -1.2 -1.6 V-4.8 M-2.6 -0.5 V4.8" />
          <path d="M2.8 -4.8 V4.8 M2.8 -4.8 C4.2 -3.8 4.2 -1.2 2.8 -0.4" />
        </g>
      );
    case 'street_food':
      return (
        <g fill="none" stroke={color} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-4.8 0.2 H4.8 C4.6 3.0 2.6 4.4 0 4.4 C-2.6 4.4 -4.6 3.0 -4.8 0.2 Z" />
          <path d="M-2.2 -4.2 C-2.6 -3.0 -1.4 -2.8 -1.8 -1.6 M0.2 -4.6 C-0.2 -3.4 1.0 -3.0 0.6 -1.6 M2.4 -4.2 C2.0 -3.0 3.2 -2.8 2.8 -1.6" />
        </g>
      );
    case 'tea':
      return (
        <g fill="none" stroke={color} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-4.0 -2.4 H2.2 V1.4 C2.2 3.2 0.8 4.4 -0.9 4.4 C-2.6 4.4 -4.0 3.2 -4.0 1.4 Z" />
          <path d="M2.2 -1.4 H3.6 C4.4 -1.4 4.8 -0.8 4.8 0.0 C4.8 0.8 4.4 1.4 3.6 1.4 H2.2" />
        </g>
      );
    case 'shop':
      return (
        <g fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-4.8 -1.2 L-3.8 -4.4 H3.8 L4.8 -1.2 Z" />
          <path d="M-4.0 -1.2 V4.4 H4.0 V-1.2" />
          <path d="M-1.2 4.4 V1.4 H1.2 V4.4" />
        </g>
      );
    case 'weapon_shop':
      return (
        <g fill="none" stroke={color} strokeWidth="1.55" strokeLinecap="round">
          <circle cx="0" cy="0" r="3.4" />
          <path d="M0 -5.4 V-2.2 M0 2.2 V5.4 M-5.4 0 H-2.2 M2.2 0 H5.4" />
        </g>
      );
    case 'garage':
      return (
        <path
          d="M3.8 -3.4 A3.0 3.0 0 0 0 -0.2 0.6 L-4.0 4.4 L-2.4 5.2 L1.4 1.4 A3.0 3.0 0 0 0 5.0 -2.2 L3.2 -0.6 L1.8 -2.0 Z"
          fill={color}
        />
      );
    case 'fuel':
      return (
        <g fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-4.0" y="-4.4" width="5.4" height="8.8" rx="0.8" />
          <rect x="-2.8" y="-3.0" width="3.0" height="2.4" fill={color} />
          <path d="M1.4 -2.2 L3.6 -0.2 V2.8 C3.6 3.5 4.6 3.5 4.6 2.8 V-1.2 L3.2 -2.6" />
        </g>
      );
    case 'bus':
      return (
        <g fill="none" stroke={color} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">
          <rect x="-4.0" y="-4.4" width="8.0" height="7.6" rx="1.2" />
          <path d="M-4.0 -0.2 H4.0" />
          <circle cx="-2.1" cy="1.7" r="0.6" fill={color} />
          <circle cx="2.1" cy="1.7" r="0.6" fill={color} />
          <path d="M-2.8 3.2 V4.6 M2.8 3.2 V4.6" />
        </g>
      );
    case 'bridge':
      return (
        <g fill="none" stroke={color} strokeWidth="1.55" strokeLinecap="round">
          <path d="M-5.4 -1.6 H5.4" />
          <path d="M-4.6 3.2 C-4.6 -0.6 -1.6 -0.6 -1.6 3.2" />
          <path d="M1.6 3.2 C1.6 -0.6 4.6 -0.6 4.6 3.2" />
        </g>
      );
    case 'airport':
      return (
        <path
          d="M0 -5.6 L1.3 -1.2 L5.8 1.2 L5.8 2.6 L1.3 1.4 L1.1 4.0 L2.8 5.2 L2.8 6.0 L0 5.1 L-2.8 6.0 L-2.8 5.2 L-1.1 4.0 L-1.3 1.4 L-5.8 2.6 L-5.8 1.2 L-1.3 -1.2 Z"
          fill={color}
        />
      );
    case 'parking':
      return (
        <path
          d="M-2.4 4.6 V-4.6 H1.0 C2.9 -4.6 3.8 -3.5 3.8 -1.9 C3.8 -0.3 2.9 0.8 1.0 0.8 H-2.4"
          fill="none"
          stroke={color}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case 'park':
      return (
        <g fill={color}>
          <circle cx="0" cy="-2.0" r="2.7" />
          <circle cx="-2.4" cy="0.2" r="2.0" />
          <circle cx="2.4" cy="0.2" r="2.0" />
          <rect x="-0.85" y="1.4" width="1.7" height="3.6" rx="0.4" />
        </g>
      );
    case 'village':
      return (
        <g fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-5.0 0.4 L-1.6 -3.8 L1.8 0.4" />
          <path d="M-3.8 0.4 V4.2 H0.6 V0.4" />
          <path d="M2.2 4.2 V-0.8 M0.8 -1.6 L2.2 -3.4 L3.8 -1.6" />
        </g>
      );
    case 'sports':
      return (
        <g fill="none" stroke={color} strokeWidth="1.5">
          <circle cx="0" cy="0" r="4.4" />
          <polygon points="0,-2.0 1.9,-0.6 1.2,1.6 -1.2,1.6 -1.9,-0.6" fill={color} />
        </g>
      );
    case 'fishing':
      return (
        <g fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-4.6 0 C-2.6 -3.0 1.6 -3.0 3.2 0 C1.6 3.0 -2.6 3.0 -4.6 0 Z" />
          <path d="M3.0 0 L5.0 -2.0 V2.0 Z" fill={color} />
        </g>
      );
    case 'racing':
      return (
        <g fill="none" stroke={color} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
          <path d="M-3.4 -4.6 V4.6" />
          <path d="M-3.4 -4.2 C-0.8 -5.2 1.2 -2.8 4.0 -3.8 V0.8 C1.2 1.8 -0.8 -0.6 -3.4 0.4" />
        </g>
      );
  }
};

interface MapIconBadgeProps {
  category: LandmarkCategory;
  size?: number;
  selected?: boolean;
  dimmed?: boolean;
  className?: string;
}

/** Standalone crisp SVG badge used in the Legend and Places sidebar panels */
export const MapIconBadge: React.FC<MapIconBadgeProps> = ({
  category,
  size = 24,
  selected = false,
  dimmed = false,
  className,
}) => {
  const meta = CATEGORY_META[category];
  return (
    <svg
      width={size}
      height={size}
      viewBox="-11 -11 22 22"
      className={className}
      aria-hidden="true"
      style={dimmed ? { opacity: 0.42 } : undefined}
    >
      <circle
        cx="0"
        cy="0"
        r="9.4"
        fill={meta.bg}
        stroke={selected ? '#38bdf8' : meta.stroke}
        strokeWidth={selected ? '2.2' : '1.4'}
      />
      <MapGlyphPaths category={category} color={meta.fg} />
    </svg>
  );
};
