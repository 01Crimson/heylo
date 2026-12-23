export type ThemeChoice = 'system' | 'light' | 'dark';
export type GlassQuality = 'full' | 'lite' | 'solid';

export interface AppearanceSettings {
  theme: ThemeChoice;
  reduceTransparency: boolean;
  reduceMotion: boolean;
}
