import * as storage from '../services/storage.js';
import { validateData, createEmptyData } from '../services/importExport.js';
import { emit } from './event.js';

export const MACHINE = { IDLE: 'IDLE', SPINNING: 'SPINNING', REVEALING: 'REVEALING', RESULT: 'RESULT' };
let data = createEmptyData();
let machine = MACHINE.IDLE;

export function init() {
  const raw = storage.load();
  if (raw === null) return;
  const res = validateData(raw);
  if (res.ok) data = res.data;
  else { storage.keepCorrupt(); emit('notify', { type: 'error', msg: 'Dữ liệu đã lưu bị lỗi nên được bỏ qua (bản sao lưu giữ trong LocalStorage).' }); }
}
export const getData = () => data;
export const getMachine = () => machine;
export const isBusy = () => machine === MACHINE.SPINNING || machine === MACHINE.REVEALING;
export function setMachine(next) { machine = next; emit('machine', next); }

function persist(next) {
  if (!storage.save(next)) emit('notify', { type: 'warn', msg: 'Không lưu được vào LocalStorage. Hãy xuất file JSON để sao lưu.' });
  data = next;
  emit('change');
}
// Mọi thay đổi dữ liệu đi qua đây: làm việc trên bản sao, lỗi thì dữ liệu cũ giữ nguyên.
export function update(mutator) {
  const draft = structuredClone(data);
  const result = mutator(draft);
  persist(draft);
  return result;
}
export const replaceAll = next => persist(next);
