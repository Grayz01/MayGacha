export function pickRandom(list) {
  if (!list.length) return null;
  if (globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    const limit = Math.floor(4294967296 / list.length) * list.length; // tránh lệch xác suất
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return list[buf[0] % list.length];
  }
  return list[Math.floor(Math.random() * list.length)];
}
export const uid = prefix => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
