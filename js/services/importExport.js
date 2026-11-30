export const VERSION = 1;
export const defaultSettings = () => ({ sound: true, animation: true, speed: 1, selectedCategoryId: null });
export const createEmptyData = () => ({ version: VERSION, categories: [], history: [], settings: defaultSettings() });

const STATUS = ['AVAILABLE', 'DRAWN'];
const fail = error => ({ ok: false, error });
const text = v => typeof v === 'string' && v.trim() !== '';

export function validateData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return fail('Dữ liệu không phải đối tượng JSON.');
  if (!Number.isInteger(d.version)) return fail('Thiếu trường version.');
  if (d.version > VERSION) return fail(`Version ${d.version} mới hơn bản hiện tại (${VERSION}).`);
  if (!Array.isArray(d.categories) || !Array.isArray(d.history)) return fail('Thiếu danh sách categories hoặc history.');
  const ids = new Set(), catNames = new Set();
  const claim = id => { if (!text(id) || ids.has(id)) return false; ids.add(id); return true; };
  for (const c of d.categories) {
    if (!c || !claim(c.id)) return fail('Danh mục có ID thiếu hoặc trùng.');
    if (!text(c.name) || catNames.has(c.name.trim().toLowerCase())) return fail(`Tên danh mục trống hoặc trùng: "${c.name}".`);
    catNames.add(c.name.trim().toLowerCase());
    if (!Array.isArray(c.items)) return fail(`Danh mục "${c.name}" thiếu items.`);
    const names = new Set();
    for (const i of c.items) {
      if (!i || !claim(i.id)) return fail(`Vật phẩm trong "${c.name}" có ID thiếu hoặc trùng.`);
      if (!text(i.name) || names.has(i.name.trim().toLowerCase())) return fail(`Tên vật phẩm trống hoặc trùng trong "${c.name}".`);
      names.add(i.name.trim().toLowerCase());
      if (!STATUS.includes(i.status)) return fail(`Trạng thái vật phẩm "${i.name}" không hợp lệ.`);
    }
  }
  const hIds = new Set();
  for (const h of d.history) {
    if (!h || !text(h.id) || hIds.has(h.id)) return fail('Bản ghi lịch sử có ID thiếu hoặc trùng.');
    hIds.add(h.id);
    if (!text(h.itemName) || typeof h.categoryName !== 'string' || Number.isNaN(Date.parse(h.drawnAt))) return fail('Bản ghi lịch sử không hợp lệ.');
  }
  const settings = { ...defaultSettings(), ...(d.settings && typeof d.settings === 'object' ? d.settings : {}) };
  settings.sound = !!settings.sound;
  settings.animation = !!settings.animation;
  settings.speed = settings.speed >= 0.5 && settings.speed <= 3 ? Number(settings.speed) : 1;
  if (!d.categories.some(c => c.id === settings.selectedCategoryId)) settings.selectedCategoryId = null;
  return { ok: true, data: { version: VERSION, categories: d.categories, history: d.history, settings } };
}

export function parseImport(rawText) {
  let json;
  try { json = JSON.parse(rawText); } catch { return fail('File không phải JSON hợp lệ.'); }
  const res = validateData(json);
  if (!res.ok) return res;
  const d = res.data;
  return { ok: true, data: d, summary: { categories: d.categories.length, items: d.categories.reduce((n, c) => n + c.items.length, 0), history: d.history.length } };
}

export function exportData(data) {
  const p = n => String(n).padStart(2, '0'), t = new Date();
  const stamp = `${t.getFullYear()}${p(t.getMonth() + 1)}${p(t.getDate())}_${p(t.getHours())}${p(t.getMinutes())}${p(t.getSeconds())}`;
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `gacha_backup_${stamp}.json` });
  document.body.append(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}
