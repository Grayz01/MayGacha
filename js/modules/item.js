import { update } from '../core/state.js';
import { uid } from '../services/random.js';

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const cat = (d, id) => { const c = d.categories.find(x => x.id === id); if (!c) throw new Error('Không tìm thấy danh mục.'); return c; };
const dup = (c, n, exceptId) => c.items.some(i => i.id !== exceptId && i.name.toLowerCase() === n.toLowerCase());
const makeItem = name => ({ id: uid('item'), name, status: 'AVAILABLE' });

export const add = (catId, name) => update(d => {
  const c = cat(d, catId), n = clean(name);
  if (!n) throw new Error('Tên vật phẩm không được để trống.');
  if (dup(c, n)) throw new Error('Vật phẩm đã tồn tại trong danh mục.');
  c.items.push(makeItem(n));
});
export const addBulk = (catId, text) => update(d => {
  const c = cat(d, catId), added = [], skipped = [];
  for (const line of String(text).split(/\r?\n/)) {
    const n = clean(line);
    if (!n) continue;
    if (dup(c, n)) { skipped.push(n); continue; }
    c.items.push(makeItem(n)); added.push(n);
  }
  return { added, skipped };
});
export const rename = (catId, id, name) => update(d => {
  const c = cat(d, catId), it = c.items.find(i => i.id === id), n = clean(name);
  if (!it) throw new Error('Không tìm thấy vật phẩm.');
  if (!n) throw new Error('Tên vật phẩm không được để trống.');
  if (dup(c, n, id)) throw new Error('Vật phẩm đã tồn tại trong danh mục.');
  it.name = n;
});
export const remove = (catId, id) => update(d => { const c = cat(d, catId); c.items = c.items.filter(i => i.id !== id); });
export const search = (c, q) => { const s = q.trim().toLowerCase(); return s ? c.items.filter(i => i.name.toLowerCase().includes(s)) : c.items; };

// Đổi trạng thái hàng loạt (loại ra = DRAWN, đưa lại = AVAILABLE). Không ghi lịch sử.
export const setStatus = (catId, ids, status) => update(d => {
  if (status !== 'AVAILABLE' && status !== 'DRAWN') throw new Error('Trạng thái không hợp lệ.');
  const c = cat(d, catId), set = new Set(ids);
  let n = 0;
  for (const i of c.items) if (set.has(i.id) && i.status !== status) { i.status = status; n++; }
  return n;
});
