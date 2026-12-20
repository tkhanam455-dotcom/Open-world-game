import React from 'react';
import {
  BatteryCharging,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Droplets,
  RefreshCw,
  Signal,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { WEATHER_ORDER, WEATHER_PRESETS } from '../game/weatherSystem';
import { WeatherHudState, WeatherType } from '../game/types';

interface MobilePhoneWeatherProps {
  open: boolean;
  weatherInfo: WeatherHudState;
  timeOfDayNormalized: number;
  timeLabelBn: string;
  zoneNameBn: string;
  onClose: () => void;
  onSelectWeather: (weather: WeatherType) => void;
  onToggleAuto: (enabled: boolean) => void;
}

export function getWeatherIconComponent(weather: WeatherType) {
  switch (weather) {
    case 'cloudy':
      return Cloud;
    case 'rain':
      return CloudRain;
    case 'heavy_rain':
      return CloudRain;
    case 'fog':
      return CloudFog;
    case 'storm':
      return CloudLightning;
    case 'clear':
    default:
      return Sun;
  }
}

export function getWeatherIconAccent(weather: WeatherType): string {
  switch (weather) {
    case 'cloudy':
      return 'text-slate-300';
    case 'rain':
      return 'text-sky-400';
    case 'heavy_rain':
      return 'text-cyan-300';
    case 'fog':
      return 'text-stone-300';
    case 'storm':
      return 'text-amber-300';
    case 'clear':
    default:
      return 'text-amber-400';
  }
}

function formatGameClock(normalized: number): string {
  const totalMinutes = Math.floor(((normalized % 1) + 1) % 1 * 24 * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const period = h24 >= 12 ? 'PM' : 'AM';
  return `${h12}:${String(min).padStart(2, '0')} ${period}`;
}

export const MobilePhoneWeather: React.FC<MobilePhoneWeatherProps> = ({
  open,
  weatherInfo,
  timeOfDayNormalized,
  timeLabelBn,
  zoneNameBn,
  onClose,
  onSelectWeather,
  onToggleAuto,
}) => {
  if (!open) return null;

  const CurrentIcon = getWeatherIconComponent(weatherInfo.current);
  const currentAccent = getWeatherIconAccent(weatherInfo.current);
  const clockText = formatGameClock(timeOfDayNormalized);

  const heroGradient =
    weatherInfo.current === 'storm'
      ? 'from-slate-900 via-indigo-950/90 to-[#0b0f14]'
      : weatherInfo.current === 'heavy_rain'
        ? 'from-slate-800/95 via-slate-900 to-[#0b0f14]'
        : weatherInfo.current === 'rain'
          ? 'from-sky-950/90 via-slate-900 to-[#0b0f14]'
          : weatherInfo.current === 'fog'
            ? 'from-stone-700/80 via-stone-900 to-[#0b0f14]'
            : weatherInfo.current === 'cloudy'
              ? 'from-slate-700/80 via-slate-900 to-[#0b0f14]'
              : 'from-sky-800/85 via-slate-900 to-[#0b0f14]';

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center sm:justify-end sm:pr-5 bg-stone-950/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="In-game phone weather app"
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-[308px] max-w-[92vw] max-h-[90vh] flex-col overflow-hidden rounded-[34px] border-[3px] border-stone-600/80 bg-[#0b0f14] text-stone-100 shadow-2xl"
      >
        {/* Status bar */}
        <div className="flex items-center justify-between px-5 pt-2.5 pb-1.5 text-[10px] font-semibold text-stone-300 tabular-nums">
          <span>{clockText}</span>
          <div className="h-3.5 w-16 rounded-full bg-stone-950 border border-stone-800" aria-hidden="true" />
          <div className="flex items-center gap-1.5">
            <Signal className="h-3 w-3 text-emerald-400" />
            <BatteryCharging className="h-3.5 w-3.5 text-emerald-300" />
          </div>
        </div>

        {/* Scrollable screen body */}
        <div className="flex-1 overflow-y-auto px-3.5 pb-3.5 pt-1">
          {/* App header */}
          <div className="mb-2 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold tracking-wide text-stone-200">
                আবহাওয়া · Weather
              </div>
              <div className="text-[10px] text-stone-400 truncate max-w-[205px]">
                {zoneNameBn} · {timeLabelBn}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close phone"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-700 bg-stone-900 text-stone-200 hover:border-amber-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Current weather hero card */}
          <div className={`rounded-2xl border border-stone-700/80 bg-gradient-to-br ${heroGradient} p-3.5 mb-2.5`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-3xl font-extrabold tracking-tight text-white tabular-nums leading-none">
                  {weatherInfo.tempC}°C
                </div>
                <div className="mt-1.5 text-sm font-bold text-amber-100 leading-tight">
                  {weatherInfo.labelBn}
                </div>
                <div className="text-[11px] font-medium text-stone-300">
                  {weatherInfo.labelEn}
                </div>
              </div>
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-950/60 border border-white/10 shrink-0">
                <CurrentIcon className={`h-9 w-9 ${currentAccent}`} />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/10 pt-2.5 text-[11px] text-stone-200 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Droplets className="h-3 w-3 text-sky-400" />
                {weatherInfo.humidityPct}%
              </span>
              <span className="text-stone-500">·</span>
              <span className="inline-flex items-center gap-1">
                <Wind className="h-3 w-3 text-cyan-300" />
                {weatherInfo.windKmh} km/h
              </span>
              <span className="text-stone-500">·</span>
              <span>Rain {weatherInfo.rainChancePct}%</span>
              <span className="text-stone-500">·</span>
              <span>Wet {weatherInfo.wetnessPct}%</span>
            </div>
          </div>

          {/* Dynamic Auto Cycle Toggle */}
          <div className="mb-2.5 flex items-center justify-between rounded-xl border border-stone-800 bg-stone-900/95 px-3 py-2">
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-stone-100">
                <RefreshCw className="h-3 w-3 text-emerald-400" />
                <span>Auto Weather · স্বয়ংক্রিয়</span>
              </div>
              <div className="text-[10px] text-stone-400 tabular-nums">
                {weatherInfo.autoCycle
                  ? `পরিবর্তন ~${weatherInfo.nextChangeSec}s`
                  : 'ম্যানুয়াল টেস্ট মোড চালু'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleAuto(!weatherInfo.autoCycle)}
              className={`min-h-[36px] min-w-[60px] rounded-lg px-2.5 text-[11px] font-bold transition-colors ${
                weatherInfo.autoCycle
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-stone-800 text-stone-300 border border-stone-600 hover:border-amber-400'
              }`}
            >
              {weatherInfo.autoCycle ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Manual Weather Selection for Testing */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-stone-400">
              <span>Select Weather · আবহাওয়া বদলান</span>
              <span>6</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {WEATHER_ORDER.map((wId) => {
                const preset = WEATHER_PRESETS[wId];
                const Icon = getWeatherIconComponent(wId);
                const active = weatherInfo.current === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    onClick={() => onSelectWeather(wId)}
                    className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-sky-400 bg-sky-950/90 text-white'
                        : 'border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-600 hover:text-white'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-sky-300' : getWeatherIconAccent(wId)}`} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold leading-tight truncate">
                        {preset.shortBn}
                      </div>
                      <div className="text-[9.5px] text-stone-400 leading-tight truncate">
                        {preset.labelEn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom home bar */}
        <div className="flex justify-center pb-2.5 pt-1 bg-[#0b0f14]">
          <button
            type="button"
            onClick={onClose}
            aria-label="Home bar close"
            className="h-1.5 w-24 rounded-full bg-stone-600 hover:bg-stone-400"
          />
        </div>
      </div>
    </div>
  );
};
