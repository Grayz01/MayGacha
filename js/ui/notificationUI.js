export function toast(msg, type = 'info') {
  const el = Object.assign(document.createElement('div'), { className: `toast ${type}`, textContent: msg });
  el.setAttribute('role', 'status');
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), 3800);
}
