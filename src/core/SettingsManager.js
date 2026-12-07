import { bus } from './EventBus.js';

const STORAGE_KEY = 'wusper_gna_settings_v1';

export const DEFAULT_SETTINGS = Object.freeze({
  quality: 'high', // low | medium | high | ultra
  shadows: true,
  fov: 62,
  showFps: false,
  masterVolume: 0.7,
  sfxVolume: 0.8,
  cameraMode: 'chase', // chase | hood | cinematic
  minimapRotate: true,
});

export class SettingsManager {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('[SettingsManager] Failed to persist settings:', err);
    }
  }

  get(key) {
    return this.data[key];
  }

  set(key, value) {
    this.data[key] = value;
    this.save();
    bus.emit('settings:changed', { key, value, settings: this.data });
  }

  reset() {
    this.data = { ...DEFAULT_SETTINGS };
    this.save();
    bus.emit('settings:changed', { key: '*', value: null, settings: this.data });
  }
}
