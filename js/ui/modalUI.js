const dlg = () => document.getElementById('dialog');
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function open(html, onClose) {
  const d = dlg();
  d.returnValue = '';
  d.innerHTML = html;
  d.querySelector('[data-cancel]')?.addEventListener('click', () => d.close('no'));
  d.onclose = () => onClose(d);
  d.showModal();
  d.querySelector('[name=v]')?.focus();
}
export const confirmBox = (message, { okText = 'Xác nhận', danger = false } = {}) => new Promise(res =>
  open(`<form method="dialog"><p>${esc(message)}</p><div class="row"><button type="button" data-cancel>Hủy</button><button value="yes" class="${danger ? 'danger' : 'primary'}">${esc(okText)}</button></div></form>`,
    d => res(d.returnValue === 'yes')));

export const promptBox = (title, value = '', { multiline = false, okText = 'Lưu' } = {}) => new Promise(res =>
  open(`<form method="dialog"><label><b>${esc(title)}</b>${multiline
    ? '<textarea name="v" rows="8" placeholder="Mỗi dòng là một vật phẩm"></textarea>'
    : `<input name="v" value="${esc(value)}" autocomplete="off">`}</label><div class="row"><button type="button" data-cancel>Hủy</button><button value="ok" class="primary">${esc(okText)}</button></div></form>`,
    d => res(d.returnValue === 'ok' ? d.querySelector('[name=v]').value : null)));
