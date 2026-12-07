import { APP_STATE, PAINT_PRESETS, TIME_PRESETS } from '../core/GameState.js';
import { MISSION_CATALOG } from '../systems/MissionRegistry.js';

export class UIManager {
  constructor(app) {
    this.app = app;
    this.activeDrawer = null;
    this.activeMissionCat = 'main';
    this._toastTimer = null;

    this.screens = {
      [APP_STATE.LOADING]: document.getElementById('loading-screen'),
      [APP_STATE.TITLE]: document.getElementById('start-screen'),
      [APP_STATE.MAIN_MENU]: document.getElementById('main-menu'),
      [APP_STATE.PAUSED]: document.getElementById('pause-menu'),
    };
    this.hud = document.getElementById('hud');

    this._bindStartScreen();
    this._bindMainMenu();
    this._bindGaragePanel();
    this._bindSavesPanel();
    this._bindMissionsPanel();
    this._bindSettingsPanel();
    this._bindPauseMenu();
  }

  setLoadingProgress(ratio, statusText) {
    const pct = Math.max(5, Math.min(100, Math.round(ratio * 100)));
    const bar = document.getElementById('loading-bar');
    const txt = document.getElementById('loading-status');
    const num = document.getElementById('loading-percent');
    if (bar) bar.style.width = `${pct}%`;
    if (txt && statusText) txt.textContent = statusText;
    if (num) num.textContent = `${pct}%`;
  }

  syncState(state) {
    Object.entries(this.screens).forEach(([key, el]) => {
      if (!el) return;
      el.classList.toggle('active', key === state);
    });
    if (this.hud) {
      this.hud.classList.toggle('active', state === APP_STATE.PLAYING || state === APP_STATE.PAUSED);
    }
    if (state === APP_STATE.MAIN_MENU) {
      this.refreshContinueButton();
      this.renderSaveSlots();
    }
    if (state !== APP_STATE.MAIN_MENU) {
      this.closeDrawer();
    }
  }

  showToast(message) {
    const el = document.getElementById('hud-toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  openDrawer(panelName) {
    const panels = document.querySelectorAll('.drawer-panel');
    panels.forEach((p) => p.classList.toggle('open', p.id === `panel-${panelName}`));
    document.querySelectorAll('.rail-nav .nav-btn[data-panel]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.panel === panelName);
    });
    this.activeDrawer = panelName;
    if (panelName === 'saves') this.renderSaveSlots();
    if (panelName === 'settings') this.syncSettingsInputs();
  }

  closeDrawer() {
    document.querySelectorAll('.drawer-panel').forEach((p) => p.classList.remove('open'));
    document.querySelectorAll('.rail-nav .nav-btn[data-panel]').forEach((b) => b.classList.remove('active'));
    this.activeDrawer = null;
  }

  _bindStartScreen() {
    const startEl = document.getElementById('start-screen');
    const enterMenu = () => {
      if (this.app.state !== APP_STATE.TITLE) return;
      this.app.audio.unlock();
      this.app.audio.playStartChime();
      this.app.setState(APP_STATE.MAIN_MENU);
    };
    startEl?.addEventListener('click', enterMenu);
  }

  _bindMainMenu() {
    document.getElementById('menu-continue')?.addEventListener('click', () => {
      this.app.audio.unlock();
      this.app.audio.playUiClick(700);
      this.app.continueLatestSave();
    });

    document.getElementById('menu-new-game')?.addEventListener('click', () => {
      this.app.audio.unlock();
      this.app.audio.playUiClick(740);
      this.app.startNewGame();
    });

    document.querySelectorAll('.rail-nav .nav-btn[data-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.app.audio.unlock();
        this.app.audio.playUiClick(580);
        const panel = btn.dataset.panel;
        if (this.activeDrawer === panel) this.closeDrawer();
        else this.openDrawer(panel);
      });
    });

    document.querySelectorAll('[data-close-panel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.app.audio.playUiClick(480);
        this.closeDrawer();
      });
    });

    document.getElementById('btn-back-title')?.addEventListener('click', () => {
      this.app.audio.playUiClick(460);
      this.app.setState(APP_STATE.TITLE);
    });

    document.querySelectorAll('#menu-tod-switch button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.app.audio.unlock();
        this.app.audio.playUiClick(620);
        this.app.setTimeOfDay(btn.dataset.tod);
      });
    });
  }

  syncTimeButtons(presetKey) {
    document.querySelectorAll('#menu-tod-switch button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tod === presetKey);
    });
    const preset = TIME_PRESETS[presetKey] || TIME_PRESETS.golden;
    const clockEl = document.getElementById('hud-clock');
    if (clockEl) clockEl.textContent = preset.clock;
  }

  _bindGaragePanel() {
    const swatchContainer = document.getElementById('paint-swatches');
    if (swatchContainer) {
      swatchContainer.innerHTML = '';
      PAINT_PRESETS.forEach((p) => {
        const btn = document.createElement('button');
        btn.className = 'swatch-btn';
        btn.style.background = p.hex;
        btn.title = p.name;
        btn.dataset.paintId = p.id;
        btn.addEventListener('click', () => {
          this.app.audio.playUiClick(660);
          this.app.setVehiclePaint(p.id);
          this.syncGarageUI();
        });
        swatchContainer.appendChild(btn);
      });
    }

    document.getElementById('garage-toggle-lights')?.addEventListener('click', () => {
      this.app.audio.playUiClick(600);
      this.app.toggleVehicleLights();
      this.syncGarageUI();
    });

    document.getElementById('garage-toggle-orbit')?.addEventListener('click', () => {
      this.app.audio.playUiClick(600);
      this.app.vehicle.orbitAuto = !this.app.vehicle.orbitAuto;
      this.syncGarageUI();
    });

    this.syncGarageUI();
  }

  syncGarageUI() {
    const currentPaint = this.app.session.vehicle.paintId;
    document.querySelectorAll('#paint-swatches .swatch-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.paintId === currentPaint);
    });

    const lightsBtn = document.getElementById('garage-toggle-lights');
    if (lightsBtn) {
      const on = this.app.vehicle.lightsOn;
      lightsBtn.classList.toggle('active', on);
      lightsBtn.textContent = on ? '已開啟' : '已關閉';
    }

    const orbitBtn = document.getElementById('garage-toggle-orbit');
    if (orbitBtn) {
      const auto = this.app.vehicle.orbitAuto;
      orbitBtn.classList.toggle('active', auto);
      orbitBtn.textContent = auto ? '環繞中' : '手動拖曳';
    }
  }

  _bindSavesPanel() {
    document.getElementById('btn-export-saves')?.addEventListener('click', () => {
      const json = this.app.saves.exportJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wusper-gna-saves-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('input-import-saves')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        this.app.saves.importJson(text);
        this.renderSaveSlots();
        this.refreshContinueButton();
        alert('存檔匯入成功！');
      } catch (err) {
        alert(`匯入失敗：${err.message}`);
      } finally {
        e.target.value = '';
      }
    });
  }

  refreshContinueButton() {
    const btn = document.getElementById('menu-continue');
    const meta = document.getElementById('continue-meta');
    const latest = this.app.saves.getLatestSlot();
    if (!btn || !meta) return;
    if (latest) {
      btn.disabled = false;
      const d = new Date(latest.record.updatedAt);
      const money = latest.record.data.money?.toLocaleString() ?? '25,000';
      meta.textContent = `${latest.record.data.district || 'NEO HARBOR'} · $${money} · ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else {
      btn.disabled = true;
      meta.textContent = '尚無存檔紀錄';
    }
  }

  renderSaveSlots() {
    const list = document.getElementById('save-slots-list');
    if (!list) return;
    list.innerHTML = '';

    for (const slot of this.app.saves.listSlots()) {
      const card = document.createElement('div');
      card.className = 'save-slot';

      const head = document.createElement('div');
      head.className = 'save-slot-head';
      const title = document.createElement('strong');
      title.textContent = slot.label;
      head.appendChild(title);

      const meta = document.createElement('div');
      meta.className = 'save-slot-meta';
      if (slot.record) {
        const dt = new Date(slot.record.updatedAt).toLocaleString();
        const m = slot.record.data.money?.toLocaleString() ?? '25,000';
        meta.textContent = `${slot.record.data.district} · $${m} · ${dt}`;
      } else {
        meta.textContent = '空槽位 — 尚未寫入資料';
      }

      const actions = document.createElement('div');
      actions.className = 'save-slot-actions';

      if (slot.record) {
        const loadBtn = document.createElement('button');
        loadBtn.className = 'btn-mini accent';
        loadBtn.textContent = '讀取進入';
        loadBtn.addEventListener('click', () => {
          this.app.audio.playUiClick(720);
          this.app.loadGameFromSlot(slot.id);
        });
        actions.appendChild(loadBtn);
      }

      if (slot.id !== 'autosave') {
        const saveBtn = document.createElement('button');
        saveBtn.className = 'btn-mini';
        saveBtn.textContent = slot.record ? '覆寫存檔' : '儲存當前狀態';
        saveBtn.addEventListener('click', () => {
          this.app.audio.playUiClick(640);
          this.app.saveCurrentToSlot(slot.id);
          this.renderSaveSlots();
          this.refreshContinueButton();
        });
        actions.appendChild(saveBtn);
      }

      if (slot.record) {
        const delBtn = document.createElement('button');
        delBtn.className = 'btn-mini danger';
        delBtn.textContent = '刪除';
        delBtn.addEventListener('click', () => {
          this.app.saves.deleteSlot(slot.id);
          this.renderSaveSlots();
          this.refreshContinueButton();
        });
        actions.appendChild(delBtn);
      }

      card.append(head, meta, actions);
      list.appendChild(card);
    }
  }

  _bindMissionsPanel() {
    document.querySelectorAll('#mission-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.app.audio.playUiClick(600);
        this.activeMissionCat = btn.dataset.cat;
        document.querySelectorAll('#mission-tabs .tab-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.renderMissions();
      });
    });
    this.renderMissions();
  }

  renderMissions() {
    const list = document.getElementById('mission-list');
    if (!list) return;
    list.innerHTML = '';
    const items = MISSION_CATALOG[this.activeMissionCat] || [];
    items.forEach((m) => {
      const card = document.createElement('div');
      card.className = 'mission-card';
      card.innerHTML = `
        <div class="mission-card-top">
          <h4>${m.title}</h4>
          <span class="mission-phase">${m.phase}</span>
        </div>
        <p>${m.summary}</p>
        <p style="margin-top:6px; color:#4ade80; font-family:var(--font-mono); font-size:11px;">預定報酬：${m.reward}</p>
      `;
      list.appendChild(card);
    });
  }

  _bindSettingsPanel() {
    const s = this.app.settings;

    const bindVal = (id, key, transform = (v) => v, displayId = null) => {
      const el = document.getElementById(id);
      if (!el) return;
      const evt = el.type === 'range' ? 'input' : 'change';
      el.addEventListener(evt, () => {
        const raw = el.type === 'checkbox' ? el.checked : el.value;
        s.set(key, transform(raw));
        if (displayId) {
          const d = document.getElementById(displayId);
          if (d) d.textContent = raw;
        }
      });
    };

    bindVal('set-quality', 'quality');
    bindVal('set-shadows', 'shadows', Boolean);
    bindVal('set-fov', 'fov', Number, 'val-fov');
    bindVal('set-fps', 'showFps', Boolean);
    bindVal('set-master-vol', 'masterVolume', (v) => Number(v) / 100, 'val-master-vol');
    bindVal('set-sfx-vol', 'sfxVolume', (v) => Number(v) / 100, 'val-sfx-vol');
    bindVal('set-cam-mode', 'cameraMode');
    bindVal('set-minimap-rotate', 'minimapRotate', Boolean);

    document.getElementById('btn-reset-settings')?.addEventListener('click', () => {
      s.reset();
      this.syncSettingsInputs();
    });

    this.syncSettingsInputs();
  }

  syncSettingsInputs() {
    const s = this.app.settings;
    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = Boolean(val);
      else el.value = val;
    };
    setEl('set-quality', s.get('quality'));
    setEl('set-shadows', s.get('shadows'));
    setEl('set-fov', s.get('fov'));
    setEl('set-fps', s.get('showFps'));
    setEl('set-master-vol', Math.round((s.get('masterVolume') ?? 0.7) * 100));
    setEl('set-sfx-vol', Math.round((s.get('sfxVolume') ?? 0.8) * 100));
    setEl('set-cam-mode', s.get('cameraMode'));
    setEl('set-minimap-rotate', s.get('minimapRotate'));

    const fovVal = document.getElementById('val-fov');
    if (fovVal) fovVal.textContent = s.get('fov');
    const mv = document.getElementById('val-master-vol');
    if (mv) mv.textContent = Math.round((s.get('masterVolume') ?? 0.7) * 100);
    const sv = document.getElementById('val-sfx-vol');
    if (sv) sv.textContent = Math.round((s.get('sfxVolume') ?? 0.8) * 100);

    const fpsEl = document.getElementById('hud-fps');
    if (fpsEl) fpsEl.classList.toggle('visible', Boolean(s.get('showFps')));
  }

  _bindPauseMenu() {
    document.getElementById('pause-resume')?.addEventListener('click', () => {
      this.app.audio.playUiClick(680);
      this.app.setState(APP_STATE.PLAYING);
    });

    document.getElementById('pause-quick-save')?.addEventListener('click', () => {
      this.app.audio.playUiClick(740);
      this.app.saveCurrentToSlot('slot_1');
      this.showToast('已儲存至手動槽位 1');
      this.app.setState(APP_STATE.PLAYING);
    });

    document.getElementById('pause-settings')?.addEventListener('click', () => {
      this.app.audio.playUiClick(600);
      this.app.setState(APP_STATE.MAIN_MENU);
      this.openDrawer('settings');
    });

    document.getElementById('pause-reset-car')?.addEventListener('click', () => {
      this.app.audio.playUiClick(580);
      this.app.vehicle.resetToPlaza();
      this.showToast('車輛已重置至 港灣區 中心廣場');
      this.app.setState(APP_STATE.PLAYING);
    });

    document.getElementById('pause-main-menu')?.addEventListener('click', () => {
      this.app.audio.playUiClick(480);
      this.app.saveCurrentToSlot('autosave');
      this.app.setState(APP_STATE.MAIN_MENU);
    });
  }

  updateHud(vehicle, session, fps) {
    const speedEl = document.getElementById('hud-speed');
    if (speedEl) speedEl.textContent = vehicle.getSpeedKmh();

    const gearEl = document.getElementById('hud-gear');
    if (gearEl) gearEl.textContent = vehicle.getGearLabel();

    const boostEl = document.getElementById('hud-boost-bar');
    if (boostEl) boostEl.style.width = `${Math.round(vehicle.boostEnergy)}%`;

    const lightsEl = document.getElementById('hud-lights-ind');
    if (lightsEl) lightsEl.classList.toggle('on', vehicle.lightsOn);

    const camEl = document.getElementById('hud-cam-ind');
    if (camEl) camEl.textContent = vehicle.cameraMode.toUpperCase();

    const moneyEl = document.getElementById('hud-money');
    if (moneyEl) moneyEl.textContent = `$ ${(session.money || 0).toLocaleString()}`;

    const fpsEl = document.getElementById('hud-fps');
    if (fpsEl && fps !== null) fpsEl.textContent = `${fps} FPS`;
  }
}
