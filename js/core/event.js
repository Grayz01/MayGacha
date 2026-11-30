const handlers = {};
export const on = (evt, fn) => (handlers[evt] ??= []).push(fn);
export const emit = (evt, payload) => (handlers[evt] || []).forEach(fn => fn(payload));
