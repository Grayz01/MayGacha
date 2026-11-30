import { update } from '../core/state.js';
import { uid } from '../services/random.js';

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
export const find = (d, id) => d.categories.find(c => c.id === id);
export const stats = c => ({ total: c.items.length, available: c.items.filter(i => i.status === 'AVAILABLE').length });
const need = (d, id) => { const c = find(d, id); if (!c) throw new Error('Không tìm thấy danh mục.'); return c; };
function checkName(d, name, exceptId) {
  const n = clean(name);
  if (!n) throw new Error('Tên danh mục không được để trống.');
  if (d.categories.some(c => c.id !== exceptId && c.name.toLowerCase() === n.toLowerCase())) throw new Error('Tên danh mục đã tồn tại.');
  return n;
}
export const create = name => update(d => {
  const c = { id: uid('cat'), name: checkName(d, name), createdAt: new Date().toISOString(), items: [] };
  d.categories.push(c); d.settings.selectedCategoryId = c.id; return c.id;
});
export const rename = (id, name) => update(d => { need(d, id).name = checkName(d, name, id); });
export const remove = id => update(d => {
  need(d, id);
  d.categories = d.categories.filter(c => c.id !== id); // lịch sử giữ nguyên
  if (d.settings.selectedCategoryId === id) d.settings.selectedCategoryId = d.categories[0]?.id ?? null;
});
export const duplicate = id => update(d => {
  const src = need(d, id), base = `${src.name} (bản sao)`;
  let name = base, n = 2;
  while (d.categories.some(c => c.name.toLowerCase() === name.toLowerCase())) name = `${base} ${n++}`;
  const copy = { id: uid('cat'), name, createdAt: new Date().toISOString(), items: src.items.map(i => ({ id: uid('item'), name: i.name, status: 'AVAILABLE' })) };
  d.categories.push(copy); return copy.id;
});
export const reset = id => update(d => { need(d, id).items.forEach(i => { i.status = 'AVAILABLE'; }); });
export const select = id => update(d => { d.settings.selectedCategoryId = id; });
