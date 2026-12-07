import { bus } from './EventBus.js';

const STORAGE_KEY = 'wusper_gna_saves_v1';
const SCHEMA_VERSION = 1;

export const SLOT_IDS = Object.freeze(['autosave', 'slot_1', 'slot_2', 'slot_3']);

export class SaveManager {
  constructor() {
    this._store = this._loadAll();
  }

  _loadAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { version: SCHEMA_VERSION, slots: {} };
      const parsed = JSON.parse(raw);
      return { version: SCHEMA_VERSION, slots: parsed.slots || {} };
    } catch {
      return { version: SCHEMA_VERSION, slots: {} };
    }
  }

  _persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._store));
    } catch (err) {
      console.error('[SaveManager] Persist failed:', err);
    }
  }

  listSlots() {
    return SLOT_IDS.map((id) => ({
      id,
      label: id === 'autosave' ? '自動存檔 (AUTOSAVE)' : `手動槽位 ${id.split('_')[1]}`,
      record: this._store.slots[id] || null,
    }));
  }

  getLatestSlot() {
    let latest = null;
    for (const id of SLOT_IDS) {
      const rec = this._store.slots[id];
      if (!rec) continue;
      if (!latest || rec.updatedAt > latest.updatedAt) {
        latest = { id, record: rec };
      }
    }
    return latest;
  }

  saveSlot(slotId, sessionData) {
    if (!SLOT_IDS.includes(slotId)) throw new Error(`Invalid slotId: ${slotId}`);
    const payload = {
      version: SCHEMA_VERSION,
      updatedAt: Date.now(),
      data: JSON.parse(JSON.stringify(sessionData)),
    };
    this._store.slots[slotId] = payload;
    this._persist();
    bus.emit('saves:updated', { slotId, record: payload });
    return payload;
  }

  loadSlot(slotId) {
    const rec = this._store.slots[slotId];
    return rec ? JSON.parse(JSON.stringify(rec.data)) : null;
  }

  deleteSlot(slotId) {
    delete this._store.slots[slotId];
    this._persist();
    bus.emit('saves:updated', { slotId, record: null });
  }

  exportJson() {
    return JSON.stringify(this._store, null, 2);
  }

  importJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !parsed.slots) {
      throw new Error('存檔檔案格式不正確');
    }
    for (const id of SLOT_IDS) {
      if (parsed.slots[id] && parsed.slots[id].data) {
        this._store.slots[id] = parsed.slots[id];
      }
    }
    this._persist();
    bus.emit('saves:updated', { slotId: '*', record: null });
  }
}
