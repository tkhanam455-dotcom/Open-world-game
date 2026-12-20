// Lightweight Bengali Web Speech API voice synthesis helper for story missions.
// Fails silently when unsupported or muted so gameplay never stalls.

export type VoiceActorRole = 'rahim' | 'tariq' | 'player' | 'unknown' | 'clue';

class BengaliVoiceSynthesizer {
  private muted = false;
  private cachedVoice: SpeechSynthesisVoice | null = null;
  private checkedVoices = false;

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) this.stop();
  }

  private resolveBengaliVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    if (this.checkedVoices && this.cachedVoice) return this.cachedVoice;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    this.checkedVoices = true;
    const bnExact = voices.find((v) => /^bn[-_]BD/i.test(v.lang));
    const bnAny = voices.find((v) => /^bn/i.test(v.lang));
    const hiFallback = voices.find((v) => /^hi[-_]IN/i.test(v.lang));
    this.cachedVoice = bnExact ?? bnAny ?? hiFallback ?? null;
    return this.cachedVoice;
  }

  public speak(textBn: string, role: VoiceActorRole): void {
    if (this.muted || role === 'clue') return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const trimmed = textBn.trim();
    if (!trimmed) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(trimmed);
      const voice = this.resolveBengaliVoice();
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = 'bn-BD';
      }
      if (role === 'unknown') {
        utter.pitch = 0.62;
        utter.rate = 0.84;
        utter.volume = 0.92;
      } else if (role === 'tariq') {
        utter.pitch = 0.78;
        utter.rate = 0.9;
        utter.volume = 0.9;
      } else if (role === 'rahim') {
        utter.pitch = 0.92;
        utter.rate = 1.06;
        utter.volume = 0.88;
      } else {
        utter.pitch = 1.0;
        utter.rate = 0.98;
        utter.volume = 0.88;
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore browser speech synthesis restrictions cleanly
    }
  }

  public stop(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export const bengaliVoice = new BengaliVoiceSynthesizer();
