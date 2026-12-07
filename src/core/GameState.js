export const APP_STATE = Object.freeze({
  LOADING: 'LOADING',
  TITLE: 'TITLE',
  MAIN_MENU: 'MAIN_MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
});

export const TIME_PRESETS = Object.freeze({
  morning: { label: '清晨', clock: '07:15', sunElevation: 18, sunAzimuth: 80, skyTop: 0x3b72b5, skyHorizon: 0xebd1b0, fogColor: 0xc9c4be, fogDensity: 0.0014, sunColor: 0xffe2bd, sunIntensity: 2.5, ambientIntensity: 0.72, streetLights: false },
  noon: { label: '正午', clock: '13:00', sunElevation: 62, sunAzimuth: 145, skyTop: 0x2b6cb0, skyHorizon: 0xbcd8f5, fogColor: 0xb7cde0, fogDensity: 0.0011, sunColor: 0xfffaf0, sunIntensity: 3.1, ambientIntensity: 0.88, streetLights: false },
  golden: { label: '午後', clock: '17:20', sunElevation: 16, sunAzimuth: 252, skyTop: 0x2f5382, skyHorizon: 0xe6ad7a, fogColor: 0xb8967d, fogDensity: 0.0015, sunColor: 0xffc68a, sunIntensity: 2.8, ambientIntensity: 0.65, streetLights: true },
  night: { label: '夜晚', clock: '22:30', sunElevation: 24, sunAzimuth: 210, skyTop: 0x0b1220, skyHorizon: 0x1a2638, fogColor: 0x111824, fogDensity: 0.0022, sunColor: 0x9db4d4, sunIntensity: 0.75, ambientIntensity: 0.36, streetLights: true },
});

export const PAINT_PRESETS = Object.freeze([
  { id: 'pearl-white', name: '珍珠白 Pearl White', hex: '#eef1f5', metalness: 0.42, roughness: 0.18 },
  { id: 'midnight-silver', name: '深空灰 Metallic Silver', hex: '#525864', metalness: 0.76, roughness: 0.22 },
  { id: 'crimson-red', name: '酒紅色 Deep Crimson', hex: '#9e1c20', metalness: 0.62, roughness: 0.18 },
  { id: 'navy-blue', name: '深海藍 Deep Blue', hex: '#1c3d72', metalness: 0.68, roughness: 0.2 },
  { id: 'racing-green', name: '英倫墨綠 Racing Green', hex: '#1d4434', metalness: 0.6, roughness: 0.2 },
  { id: 'obsidian', name: '曜石黑 Solid Black', hex: '#14171c', metalness: 0.78, roughness: 0.16 },
]);

export function createDefaultSession() {
  return {
    money: 25000,
    wantedLevel: 0,
    district: 'HARBOR DISTRICT',
    timePreset: 'golden',
    vehicle: {
      modelId: 'tesla_model_3',
      paintId: 'pearl-white',
      lightsOn: true,
      position: { x: 0, y: 0, z: 0 },
      yaw: 0,
    },
    missions: {
      completed: [],
      activeId: null,
    },
    playTimeSeconds: 0,
  };
}
