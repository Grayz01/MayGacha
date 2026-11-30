import { getData, replaceAll, isBusy } from '../core/state.js';
import * as cat from '../modules/category.js';
import * as item from '../modules/item.js';
import * as history from '../modules/history.js';
import * as settings from '../modules/settings.js';
import { confirmBox, promptBox, esc } from './modalUI.js';
import { toast } from './notificationUI.js';
import { exportData, parseImport, createEmptyData } from '../services/importExport.js';

const ui = { tab: 'categories', q: '', sel: new Set(), selCat: null, h: { q: '', categoryId: '', from: '', to: '' } };
const $ = id => document.getElementById(id);
const selected = d => cat.find(d, d.settings.selectedCategoryId);
const when = iso => new Date(iso).toLocaleString('vi-VN');

const categoriesHTML = d => `<button class="primary" data-a="cat-new">+ Tạo danh mục</button><ul class="list">${
  d.categories.map(c => { const s = cat.stats(c); return `<li class="${c.id === d.settings.selectedCategoryId ? 'sel' : ''}"><div><b>${esc(c.name)}</b><small>${s.total} vật phẩm, còn ${s.available} có thể quay</small></div><div class="acts">
  <button data-a="cat-select" data-id="${c.id}">Chọn</button><button data-a="cat-rename" data-id="${c.id}">Sửa</button><button data-a="cat-dup" data-id="${c.id}">Sao chép</button><button data-a="cat-reset" data-id="${c.id}">Đặt lại</button><button class="danger" data-a="cat-del" data-id="${c.id}">Xóa</button></div></li>`; }).join('')
  || '<li class="empty">Chưa có danh mục. Tạo danh mục đầu tiên để bắt đầu.</li>'}</ul>`;

const itemListHTML = c => item.search(c, ui.q).map(i => `<li><label class="chk"><input type="checkbox" data-sel="${i.id}" ${ui.sel.has(i.id) ? 'checked' : ''}><span><b>${esc(i.name)}</b> <span class="badge ${i.status}">${i.status === 'AVAILABLE' ? 'Chưa quay' : 'Đã quay'}</span></span></label><div class="acts"><button data-a="item-toggle" data-id="${i.id}">${i.status === 'AVAILABLE' ? 'Loại ra' : 'Đưa lại'}</button><button data-a="item-rename" data-id="${i.id}">Sửa</button><button class="danger" data-a="item-del" data-id="${i.id}">Xóa</button></div></li>`).join('') || '<li class="empty">Không có vật phẩm phù hợp.</li>';
const itemsHTML = d => {
  const c = selected(d);
  if (!c) return '<p class="empty">Hãy tạo và chọn một danh mục trước.</p>';
  if (ui.selCat !== c.id) { ui.sel.clear(); ui.selCat = c.id; }
  return `<h3>${esc(c.name)}</h3><div class="row"><button class="primary" data-a="item-add">+ Thêm vật phẩm</button><button data-a="item-bulk">Nhập nhiều</button></div>
  <div class="row"><button data-a="item-selall">Chọn tất cả</button><button data-a="item-exclude">Loại ra (đã quay)</button><button data-a="item-restore">Đưa lại vào máy</button></div><small id="selCount">Đã chọn ${ui.sel.size} vật phẩm</small>
  <input id="itemSearch" placeholder="Tìm vật phẩm" value="${esc(ui.q)}"><ul class="list" id="itemList">${itemListHTML(c)}</ul>`;
};

const historyListHTML = d => history.filter(d.history, ui.h).map(h => `<li><div><b>${esc(h.itemName)}</b><small>${esc(h.categoryName)} · ${when(h.drawnAt)}</small></div><div class="acts"><button class="danger" data-a="his-del" data-id="${h.id}">Xóa</button></div></li>`).join('') || '<li class="empty">Chưa có lượt quay nào khớp.</li>';
const historyHTML = d => `<div class="filters"><input data-h="q" placeholder="Tìm theo vật phẩm" value="${esc(ui.h.q)}"><select data-h="categoryId"><option value="">Tất cả danh mục</option>${
  [...new Map(d.history.map(h => [h.categoryId, h.categoryName])).entries()].map(([id, n]) => `<option value="${esc(id)}" ${ui.h.categoryId === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
  <input type="date" data-h="from" value="${ui.h.from}" aria-label="Từ ngày"><input type="date" data-h="to" value="${ui.h.to}" aria-label="Đến ngày"></div>
  <div class="row"><button class="danger" data-a="his-clear">Xóa toàn bộ lịch sử</button></div><ul class="list" id="hisList">${historyListHTML(d)}</ul>`;

const settingsHTML = d => `<div class="set"><label for="sSound">Âm thanh</label><input type="checkbox" id="sSound" data-s="sound" ${d.settings.sound ? 'checked' : ''}></div>
  <div class="set"><label for="sAnim">Hoạt ảnh</label><input type="checkbox" id="sAnim" data-s="animation" ${d.settings.animation ? 'checked' : ''}></div>
  <div class="set"><label for="sSpeed">Tốc độ hoạt ảnh (${d.settings.speed}x)</label><input type="range" id="sSpeed" data-s="speed" min="0.5" max="3" step="0.5" value="${d.settings.speed}"></div>
  <div class="row"><button data-a="export">Xuất JSON</button><button data-a="import">Nhập JSON</button><button class="danger" data-a="wipe">Xóa toàn bộ dữ liệu</button></div>`;

export function render() {
  const d = getData();
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.id === ui.tab));
  $('panel').innerHTML = { categories: categoriesHTML, items: itemsHTML, history: historyHTML, settings: settingsHTML }[ui.tab](d);
}

async function attempt(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg, 'success'); return r; }
  catch (e) { toast(e.message, 'error'); }
}
const ask = (title, v, o) => promptBox(title, v, o);

async function bulkStatus(status, label) {
  if (!ui.sel.size) return toast('Hãy tick chọn ít nhất một vật phẩm.', 'warn');
  const ids = [...ui.sel];
  ui.sel.clear();
  const n = await attempt(() => item.setStatus(selected(getData()).id, ids, status));
  if (n !== undefined) toast(`${label} ${n} vật phẩm.`, 'success');
}

const actions = {
  tab: id => { ui.tab = id; render(); },
  'cat-new': async () => { const n = await ask('Tên danh mục mới'); if (n !== null) await attempt(() => cat.create(n), 'Đã tạo danh mục.'); },
  'cat-select': id => attempt(() => cat.select(id)),
  'cat-rename': async id => { const c = cat.find(getData(), id); const n = await ask('Đổi tên danh mục', c.name); if (n !== null) await attempt(() => cat.rename(id, n), 'Đã đổi tên.'); },
  'cat-dup': id => attempt(() => cat.duplicate(id), 'Đã sao chép danh mục.'),
  'cat-reset': async id => { if (await confirmBox('Đặt lại chu kỳ? Mọi vật phẩm sẽ có thể quay lại. Lịch sử được giữ nguyên.')) await attempt(() => cat.reset(id), 'Đã đặt lại chu kỳ.'); },
  'cat-del': async id => { if (await confirmBox('Xóa danh mục này cùng toàn bộ vật phẩm? Lịch sử cũ vẫn được giữ.', { okText: 'Xóa', danger: true })) await attempt(() => cat.remove(id), 'Đã xóa danh mục.'); },
  'item-add': async () => { const n = await ask('Tên vật phẩm'); if (n !== null) await attempt(() => item.add(selected(getData()).id, n), 'Đã thêm vật phẩm.'); },
  'item-bulk': async () => {
    const t = await ask('Nhập nhiều vật phẩm', '', { multiline: true, okText: 'Thêm' });
    if (t === null) return;
    const r = await attempt(() => item.addBulk(selected(getData()).id, t));
    if (!r) return;
    toast(`Đã thêm ${r.added.length} vật phẩm.`, 'success');
    if (r.skipped.length) toast(`Bỏ qua ${r.skipped.length} tên trùng: ${r.skipped.slice(0, 5).join(', ')}${r.skipped.length > 5 ? '…' : ''}`, 'warn');
  },
  'item-rename': async id => { const c = selected(getData()); const n = await ask('Đổi tên vật phẩm', c.items.find(i => i.id === id).name); if (n !== null) await attempt(() => item.rename(c.id, id, n), 'Đã đổi tên.'); },
  'item-toggle': id => { const c = selected(getData()), it = c.items.find(x => x.id === id); return attempt(() => item.setStatus(c.id, [id], it.status === 'AVAILABLE' ? 'DRAWN' : 'AVAILABLE')); },
  'item-selall': () => { const ids = item.search(selected(getData()), ui.q).map(i => i.id), all = ids.length && ids.every(id => ui.sel.has(id)); ids.forEach(id => (all ? ui.sel.delete(id) : ui.sel.add(id))); render(); },
  'item-exclude': () => bulkStatus('DRAWN', 'Đã loại'),
  'item-restore': () => bulkStatus('AVAILABLE', 'Đã đưa lại'),
  'item-del': async id => { if (await confirmBox('Xóa vật phẩm này?', { okText: 'Xóa', danger: true })) await attempt(() => item.remove(selected(getData()).id, id), 'Đã xóa vật phẩm.'); },
  'his-del': id => attempt(() => history.removeEntry(id), 'Đã xóa bản ghi.'),
  'his-clear': async () => { if (await confirmBox('Xóa toàn bộ lịch sử? Trạng thái vật phẩm không đổi.', { okText: 'Xóa', danger: true })) await attempt(() => history.clearAll(), 'Đã xóa lịch sử.'); },
  export: () => { exportData(getData()); toast('Đã xuất file JSON.', 'success'); },
  import: () => $('importFile').click(),
  wipe: async () => { if (await confirmBox('Xóa toàn bộ danh mục, vật phẩm, lịch sử và cài đặt?', { okText: 'Xóa hết', danger: true })) await attempt(() => replaceAll(createEmptyData()), 'Đã xóa toàn bộ dữ liệu.'); },
};

async function onImportFile(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (isBusy()) return toast('Máy đang hoạt động, thử lại sau.', 'warn');
  const res = parseImport(await file.text());
  if (!res.ok) return toast(`Nhập thất bại: ${res.error} Dữ liệu hiện tại được giữ nguyên.`, 'error');
  const s = res.summary;
  if (await confirmBox(`File hợp lệ: ${s.categories} danh mục, ${s.items} vật phẩm, ${s.history} lượt quay. Thay thế toàn bộ dữ liệu hiện tại?`, { okText: 'Thay thế', danger: true }))
    await attempt(() => replaceAll(res.data), 'Đã nhập dữ liệu.');
}

export function init() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a !== 'tab' && a !== 'export' && isBusy()) return toast('Máy đang hoạt động, vui lòng chờ.', 'warn');
    actions[a]?.(b.dataset.id);
  });
  $('panel').addEventListener('input', e => {
    const t = e.target, d = getData();
    if (t.id === 'itemSearch') { ui.q = t.value; $('itemList').innerHTML = itemListHTML(selected(d)); }
    else if (t.dataset.h) { ui.h[t.dataset.h] = t.value; $('hisList').innerHTML = historyListHTML(d); }
  });
  $('panel').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.sel) { t.checked ? ui.sel.add(t.dataset.sel) : ui.sel.delete(t.dataset.sel); $('selCount').textContent = `Đã chọn ${ui.sel.size} vật phẩm`; }
    else if (t.dataset.s) attempt(() => settings.set(t.dataset.s, t.type === 'checkbox' ? t.checked : t.value));
  });
  $('importFile').addEventListener('change', onImportFile);
}
