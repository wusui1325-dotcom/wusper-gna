import { bus } from './core/EventBus.js';
import { APP_STATE, TIME_PRESETS, createDefaultSession } from './core/GameState.js';
import { SettingsManager } from './core/SettingsManager.js';
import { SaveManager } from './core/SaveManager.js';
import { InputManager } from './core/InputManager.js';
import { AudioEngine } from './core/AudioEngine.js';
import { SceneManager } from './world/SceneManager.js';
import { TestCityBlock } from './world/TestCityBlock.js';
import { VehicleController } from './entities/VehicleController.js';
import { MinimapRenderer } from './systems/MinimapRenderer.js';
import { UIManager } from './ui/UIManager.js';

class GameApp {
  constructor() {
    this.state = APP_STATE.LOADING;
    this.session = createDefaultSession();

    this.settings = new SettingsManager();
    this.saves = new SaveManager();
    this.input = new InputManager();
    this.audio = new AudioEngine(this.settings);

    const viewport = document.getElementById('viewport');
    this.sceneManager = new SceneManager(viewport, this.settings);
    this.world = new TestCityBlock(this.sceneManager.scene);
    this.vehicle = new VehicleController(this.sceneManager.scene, this.world, this.settings);
    this.minimap = new MinimapRenderer(document.getElementById('minimap-canvas'), this.world, this.settings);
    this.ui = new UIManager(this);

    this._lastTime = performance.now();
    this._fpsFrames = 0;
    this._fpsLast = performance.now();
    this._currentFps = 60;

    this._wireEvents();
    this._boot();
  }

  _wireEvents() {
    bus.on('settings:changed', ({ key }) => {
      this.sceneManager.applySettings();
      this.audio.syncSettings();
      if (key === 'cameraMode' || key === '*') {
        this.vehicle.cameraMode = this.settings.get('cameraMode') || 'chase';
      }
      this.ui.syncSettingsInputs();
    });

    bus.on('input:keydown', ({ code }) => {
      if (this.state === APP_STATE.TITLE && (code === 'Enter' || code === 'Space')) {
        this.audio.unlock();
        this.audio.playStartChime();
        this.setState(APP_STATE.MAIN_MENU);
        return;
      }

      if (code === 'Escape') {
        if (this.state === APP_STATE.PLAYING) {
          this.setState(APP_STATE.PAUSED);
        } else if (this.state === APP_STATE.PAUSED) {
          this.setState(APP_STATE.PLAYING);
        } else if (this.state === APP_STATE.MAIN_MENU && this.ui.activeDrawer) {
          this.ui.closeDrawer();
        }
        return;
      }

      if (this.state !== APP_STATE.PLAYING) return;

      if (code === 'KeyL') {
        this.toggleVehicleLights();
        this.ui.showToast(`車頭大燈：${this.vehicle.lightsOn ? '已開啟' : '已關閉'}`);
      } else if (code === 'KeyC') {
        const mode = this.vehicle.cycleCameraMode();
        this.ui.showToast(`切換視角：${mode.toUpperCase()}`);
      } else if (code === 'KeyR') {
        this.vehicle.resetToPlaza();
        this.ui.showToast('已重置車輛至廣場起點');
      } else if (code === 'KeyT') {
        const keys = Object.keys(TIME_PRESETS);
        const next = keys[(keys.indexOf(this.session.timePreset) + 1) % keys.length];
        this.setTimeOfDay(next);
        this.ui.showToast(`切換時段：${TIME_PRESETS[next].label}`);
      }
    });
  }

  async _boot() {
    this.ui.setLoadingProgress(0.18, '載入 港灣區 測試街區...');
    try {
      await this.vehicle.loadModel('./assets/models/tesla_model_3.glb', (p) => {
        this.ui.setLoadingProgress(0.2 + p * 0.72, '載入 Tesla Model 3 3D 車模...');
      });
      this.ui.setLoadingProgress(0.96, '初始化光照與反射管線...');
      this.setTimeOfDay(this.session.timePreset);
      this.ui.setLoadingProgress(1, '就緒');
      setTimeout(() => {
        this.setState(APP_STATE.TITLE);
      }, 280);
    } catch (err) {
      console.error('[GameApp] Failed to load vehicle model:', err);
      this.ui.setLoadingProgress(1, '車模載入異常，請重新整理頁面');
    }

    this._loop();
  }

  setState(nextState) {
    this.state = nextState;
    this.ui.syncState(nextState);
    if (nextState !== APP_STATE.PLAYING) {
      this.audio.updateMotor(0, false, false);
    }
  }

  setTimeOfDay(presetKey) {
    this.session.timePreset = presetKey;
    const p = this.sceneManager.setTimePreset(presetKey);
    this.world.setNightMode(p.streetLights);
    this.ui.syncTimeButtons(presetKey);
  }

  setVehiclePaint(paintId) {
    this.session.vehicle.paintId = paintId;
    this.vehicle.setPaint(paintId);
  }

  toggleVehicleLights() {
    const next = !this.vehicle.lightsOn;
    this.session.vehicle.lightsOn = next;
    this.vehicle.setLights(next);
  }

  startNewGame() {
    const paint = this.session.vehicle.paintId;
    const tod = this.session.timePreset;
    const lights = this.vehicle.lightsOn;
    this.session = createDefaultSession();
    this.session.vehicle.paintId = paint;
    this.session.vehicle.lightsOn = lights;
    this.session.timePreset = tod;
    this.vehicle.resetToPlaza();
    this.vehicle.setPaint(paint);
    this.vehicle.setLights(lights);
    this.setTimeOfDay(tod);
    this.saveCurrentToSlot('autosave');
    this.setState(APP_STATE.PLAYING);
    this.ui.showToast('歡迎來到 Harbor District · 按 ESC 開啟暫停菜單');
  }

  continueLatestSave() {
    const latest = this.saves.getLatestSlot();
    if (!latest) return this.startNewGame();
    this.loadGameFromSlot(latest.id);
  }

  loadGameFromSlot(slotId) {
    const loaded = this.saves.loadSlot(slotId);
    if (!loaded) return;
    this.session = loaded;
    const v = this.session.vehicle || {};
    const pos = v.position || { x: 0, y: 0, z: 0 };
    this.vehicle.setPose(pos.x, pos.y, pos.z, v.yaw || 0);
    this.vehicle.setPaint(v.paintId || 'pearl-white');
    this.vehicle.setLights(v.lightsOn !== false);
    this.setTimeOfDay(this.session.timePreset || 'golden');
    this.ui.syncGarageUI();
    this.setState(APP_STATE.PLAYING);
    this.ui.showToast(`已載入存檔：${slotId === 'autosave' ? '自動存檔' : slotId.toUpperCase()}`);
  }

  saveCurrentToSlot(slotId) {
    this.session.vehicle.position = {
      x: Number(this.vehicle.position.x.toFixed(2)),
      y: Number(this.vehicle.position.y.toFixed(2)),
      z: Number(this.vehicle.position.z.toFixed(2)),
    };
    this.session.vehicle.yaw = Number(this.vehicle.yaw.toFixed(3));
    this.session.vehicle.paintId = this.vehicle.paintId;
    this.session.vehicle.lightsOn = this.vehicle.lightsOn;
    this.saves.saveSlot(slotId, this.session);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());

    const now = performance.now();
    const dt = Math.min((now - this._lastTime) / 1000, 0.05);
    this._lastTime = now;

    // FPS counter
    this._fpsFrames++;
    let fpsUpdate = null;
    if (now - this._fpsLast >= 500) {
      this._currentFps = Math.round((this._fpsFrames * 1000) / (now - this._fpsLast));
      this._fpsFrames = 0;
      this._fpsLast = now;
      fpsUpdate = this._currentFps;
    }

    if (this.state === APP_STATE.PLAYING) {
      this.session.playTimeSeconds += dt;
      const controls = this.input.getDriveControls();
      this.vehicle.updateDriving(dt, controls);
      this.vehicle.updateCamera(dt, this.sceneManager.camera, 'drive');
      this.audio.updateMotor(this.vehicle.getSpeedKmh(), true, this.vehicle.isBoosting);
      this.minimap.render(this.vehicle.position, this.vehicle.yaw);
      this.ui.updateHud(this.vehicle, this.session, fpsUpdate);
    } else if (this.state === APP_STATE.TITLE || this.state === APP_STATE.MAIN_MENU) {
      this.vehicle.updateCamera(dt, this.sceneManager.camera, 'showcase', this.ui.activeDrawer);
    }

    this.sceneManager.updateShadowFocus(this.vehicle.position);
    this.sceneManager.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__WUSPER_GNA__ = new GameApp();
});
