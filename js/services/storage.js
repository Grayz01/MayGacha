const KEY = 'gacha.data';
export function load() {
  let raw;
  try { raw = localStorage.getItem(KEY); } catch { return null; }
  if (!raw) return null;
  try { return JSON.parse(raw); }
  catch { keepCorrupt(raw); return null; }
}
export function keepCorrupt(raw = null) {
  try { localStorage.setItem(KEY + '.corrupt', raw ?? localStorage.getItem(KEY) ?? ''); } catch { /* bỏ qua */ }
}
export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; }
  catch { return false; }
}
