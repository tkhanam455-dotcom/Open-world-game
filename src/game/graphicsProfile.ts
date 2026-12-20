import { GraphicsQuality, GraphicsSettings } from './types';

export interface HardwareCapabilitySummary {
  isSoftwareGl: boolean;
  isMobileOrTouch: boolean;
  recommendedQuality: GraphicsQuality;
  gpuName: string;
}

export function getPresetSettings(
  quality: GraphicsQuality,
  mobileControlsMode: GraphicsSettings['mobileControlsMode'] = 'auto',
): GraphicsSettings {
  if (quality === 'low') {
    return {
      quality: 'low',
      shadows: false,
      rainDensity: 0.4,
      viewDistance: 145,
      renderScale: 0.88,
      mobileControlsMode,
    };
  }
  if (quality === 'medium') {
    return {
      quality: 'medium',
      shadows: true,
      rainDensity: 0.68,
      viewDistance: 185,
      renderScale: 1.0,
      mobileControlsMode,
    };
  }
  if (quality === 'high') {
    return {
      quality: 'high',
      shadows: true,
      rainDensity: 0.9,
      viewDistance: 245,
      renderScale: 1.0,
      mobileControlsMode,
    };
  }
  return {
    quality: 'ultra',
    shadows: true,
    rainDensity: 1.0,
    viewDistance: 390,
    renderScale: 1.0,
    mobileControlsMode,
  };
}

export function detectHardwareGraphicsProfile(): {
  settings: GraphicsSettings;
  summary: HardwareCapabilitySummary;
} {
  let isSoftwareGl = false;
  let gpuName = 'Unknown GPU';

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      isSoftwareGl = true;
    } else {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      gpuName = String(gl.getParameter(param) || 'WebGL2 GPU');
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuName);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    isSoftwareGl = false;
  }

  const isMobileOrTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860);

  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const memGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4)
      : 4;

  let recommendedQuality: GraphicsQuality = 'high';

  if (isSoftwareGl) {
    recommendedQuality = 'low';
  } else if (isMobileOrTouch) {
    if (cores >= 8 && memGb >= 6 && !/Mali-G5|Adreno\s*\(TM\)\s*[45]|PowerVR/i.test(gpuName)) {
      recommendedQuality = 'medium';
    } else if (cores <= 4 || memGb <= 3) {
      recommendedQuality = 'low';
    } else {
      recommendedQuality = 'medium';
    }
  } else {
    const isDiscreteOrAppleSilicon =
      /NVIDIA|GeForce|RTX|GTX|Radeon\s*RX|Apple\s*M[1-9]|Apple\s*GPU|Arc\s*A/i.test(gpuName);
    if (isDiscreteOrAppleSilicon && cores >= 6 && memGb >= 8) {
      recommendedQuality = 'ultra';
    } else if (cores <= 2 || memGb <= 2) {
      recommendedQuality = 'low';
    } else if (cores <= 4 || memGb <= 4) {
      recommendedQuality = 'medium';
    } else {
      recommendedQuality = 'high';
    }
  }

  return {
    settings: getPresetSettings(recommendedQuality, 'auto'),
    summary: {
      isSoftwareGl,
      isMobileOrTouch,
      recommendedQuality,
      gpuName,
    },
  };
}

/** Max active PointLights around the player so mobile fragment shaders stay fast at night. */
export function getNightLightBudget(quality: GraphicsQuality): number {
  if (quality === 'low') return 2;
  if (quality === 'medium') return 4;
  if (quality === 'high') return 6;
  return 12;
}

/** Shadow map render cadence in frames (0 = off, 1 = every frame, 2 = alternating frame). */
export function getShadowUpdateStride(quality: GraphicsQuality): number {
  if (quality === 'low') return 0;
  if (quality === 'medium') return 2;
  return 1;
}

/** Shadow map resolution cap per quality tier (clamped by GPU maxTextureSize). */
export function getShadowMapSizeForQuality(quality: GraphicsQuality, maxTextureSize: number): number {
  if (quality === 'low') return 512;
  if (quality === 'medium') return Math.min(1024, maxTextureSize);
  if (quality === 'high') return Math.min(2048, maxTextureSize);
  return maxTextureSize >= 4096 ? 4096 : Math.min(2048, maxTextureSize);
}

/** Environment reflection intensity multiplier per quality tier. */
export function getReflectionIntensityScale(quality: GraphicsQuality): number {
  if (quality === 'low') return 0.78;
  if (quality === 'medium') return 1.0;
  if (quality === 'high') return 1.18;
  return 1.75;
}

/** Anisotropic filtering cap per quality tier for crisp road/building textures at grazing angles. */
export function getAnisotropyCap(quality: GraphicsQuality, gpuMaxAniso: number): number {
  const cap = quality === 'low' ? 2 : quality === 'medium' ? 4 : quality === 'high' ? 8 : 16;
  return Math.max(1, Math.min(cap, gpuMaxAniso));
}

/** Selective half-resolution HDR bloom only on High/Ultra hardware GPUs. */
export function isBloomEnabledForQuality(quality: GraphicsQuality, isSoftwareGl: boolean): boolean {
  if (isSoftwareGl) return false;
  return quality === 'high' || quality === 'ultra';
}

/** Device pixel ratio cap per quality tier for sharp visuals without Android overheating. */
export function getMaxPixelRatioForQuality(quality: GraphicsQuality, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 1.0;
  if (quality === 'low') return 0.95;
  if (quality === 'medium') return 1.15;
  if (quality === 'high') return 1.5;
  return 2.25;
}

/** Concise feature summary shown under each Graphics Quality preset button. */
export const GRAPHICS_PRESET_SUMMARIES: Record<GraphicsQuality, string> = {
  low: 'Max FPS · Basic lighting',
  medium: 'Balanced · Soft shadows',
  high: 'Sharp PBR · Bloom & glare',
  ultra: '4K Shadows · Live Reflections · SMAA · AAA Grade',
};

/**
 * Zero-allocation rolling frame-time monitor that gently scales non-destructive
 * distance/shadow/light budgets up or down to prevent Android FPS drops & overheating.
 */
export class AdaptivePerformanceController {
  private readonly samples = new Float32Array(60);
  private writeIdx = 0;
  private filled = 0;
  private evalAccum = 0;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;
  /** 0 = full preset budget, 1 = mild relief, 2 = strong mobile relief, 3 = thermal/battery saver */
  public reliefLevel = 0;
  public lastMeasuredFps = 60;

  public reset(): void {
    this.writeIdx = 0;
    this.filled = 0;
    this.evalAccum = 0;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.reliefLevel = 0;
    this.lastMeasuredFps = 60;
  }

  /**
   * Feed raw frame delta (seconds). Returns true when reliefLevel changed.
   */
  public recordFrame(rawDtSec: number): boolean {
    if (rawDtSec <= 0.001 || rawDtSec > 0.25) return false;
    this.samples[this.writeIdx] = rawDtSec;
    this.writeIdx = (this.writeIdx + 1) % this.samples.length;
    if (this.filled < this.samples.length) this.filled++;
    this.evalAccum += rawDtSec;

    if (this.filled < 40 || this.evalAccum < 1.35) return false;
    this.evalAccum = 0;

    let sum = 0;
    for (let i = 0; i < this.filled; i++) sum += this.samples[i];
    const avgDt = sum / this.filled;
    const avgFps = 1 / Math.max(0.004, avgDt);
    this.lastMeasuredFps = Math.round(avgFps);

    if (avgFps < 28 && this.reliefLevel < 3) {
      this.reliefLevel++;
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
      return true;
    }

    if (avgFps < 46) {
      this.lowFpsStreak++;
      this.highFpsStreak = 0;
      if (this.lowFpsStreak >= 2 && this.reliefLevel < 3) {
        this.reliefLevel++;
        this.lowFpsStreak = 0;
        return true;
      }
    } else if (avgFps > 55) {
      this.highFpsStreak++;
      this.lowFpsStreak = 0;
      if (this.highFpsStreak >= 3 && this.reliefLevel > 0) {
        this.reliefLevel--;
        this.highFpsStreak = 0;
        return true;
      }
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }
    return false;
  }

  public getPixelRatioScale(): number {
    return this.reliefLevel === 3 ? 0.72 : this.reliefLevel === 2 ? 0.8 : this.reliefLevel === 1 ? 0.9 : 1.0;
  }

  public getShadowStrideOverride(): number {
    if (this.reliefLevel >= 3) return 3;
    if (this.reliefLevel >= 1) return 2;
    return 0;
  }

  public getViewDistanceScale(): number {
    return this.reliefLevel === 3 ? 0.72 : this.reliefLevel === 2 ? 0.8 : this.reliefLevel === 1 ? 0.9 : 1.0;
  }

  public getRainScale(): number {
    return this.reliefLevel === 3 ? 0.5 : this.reliefLevel === 2 ? 0.65 : this.reliefLevel === 1 ? 0.82 : 1.0;
  }

  public getNightLightOffset(): number {
    return this.reliefLevel === 3 ? -3 : this.reliefLevel === 2 ? -2 : this.reliefLevel === 1 ? -1 : 0;
  }
}
