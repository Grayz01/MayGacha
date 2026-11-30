import { getData, getMachine, setMachine, update, MACHINE } from './state.js';
import { pickRandom } from '../services/random.js';
import * as history from '../modules/history.js';

export function canSpin() {
  const m = getMachine();
  if (m === MACHINE.SPINNING || m === MACHINE.REVEALING) return { ok: false, reason: 'Máy đang hoạt động, vui lòng chờ.' };
  const d = getData(), c = d.categories.find(x => x.id === d.settings.selectedCategoryId);
  if (!c) return { ok: false, reason: 'Hãy chọn một danh mục trước khi quay.' };
  if (!c.items.some(i => i.status === 'AVAILABLE')) return { ok: false, reason: 'Danh mục đã hết vật phẩm. Hãy đặt lại chu kỳ.' };
  return { ok: true };
}

// Kết quả được quyết định và lưu tại đây, trước mọi hoạt ảnh. Khóa máy bằng SPINNING ngay lập tức.
export function draw() {
  const check = canSpin();
  if (!check.ok) throw new Error(check.reason);
  setMachine(MACHINE.SPINNING);
  try {
    return update(d => {
      const c = d.categories.find(x => x.id === d.settings.selectedCategoryId);
      const item = pickRandom(c.items.filter(i => i.status === 'AVAILABLE'));
      item.status = 'DRAWN';
      history.record(d, c, item);
      return { itemId: item.id, itemName: item.name, categoryName: c.name };
    });
  } catch (err) {
    setMachine(MACHINE.IDLE);
    throw err;
  }
}
