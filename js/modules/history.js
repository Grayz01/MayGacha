import { update } from '../core/state.js';
import { uid } from '../services/random.js';

// Gọi bên trong update() của gacha.js để lượt quay và lịch sử được lưu nguyên tử.
export function record(draft, category, item) {
  draft.history.unshift({ id: uid('his'), categoryId: category.id, categoryName: category.name, itemId: item.id, itemName: item.name, drawnAt: new Date().toISOString() });
}
export const removeEntry = id => update(d => { d.history = d.history.filter(h => h.id !== id); });
export const clearAll = () => update(d => { d.history = []; });
export function filter(list, { q = '', categoryId = '', from = '', to = '' } = {}) {
  const s = q.trim().toLowerCase();
  const t0 = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
  const t1 = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
  return list.filter(h => {
    const t = Date.parse(h.drawnAt);
    return (!s || h.itemName.toLowerCase().includes(s)) && (!categoryId || h.categoryId === categoryId) && t >= t0 && t <= t1;
  });
}
