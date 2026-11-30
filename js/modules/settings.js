import { update } from '../core/state.js';

export const set = (key, value) => update(d => {
  if (key === 'speed') {
    const v = Number(value);
    if (!(v >= 0.5 && v <= 3)) throw new Error('Tốc độ phải từ 0.5 đến 3.');
    d.settings.speed = v;
  } else if (key === 'sound' || key === 'animation') d.settings[key] = !!value;
  else throw new Error('Cài đặt không hợp lệ.');
});
