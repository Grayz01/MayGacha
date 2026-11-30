import * as state from './core/state.js';
import { on } from './core/event.js';
import * as gacha from './core/gacha.js';
import * as cat from './modules/category.js';
import * as machineUI from './ui/machineUI.js';
import * as panels from './ui/panelsUI.js';
import { toast } from './ui/notificationUI.js';
import { esc } from './ui/modalUI.js';

const $ = id => document.getElementById(id);

function renderStage() {
  const d = state.getData(), c = cat.find(d, d.settings.selectedCategoryId);
  const sel = $('categorySelect');
  sel.innerHTML = d.categories.length
    ? d.categories.map(x => { const s = cat.stats(x); return `<option value="${x.id}" ${c?.id === x.id ? 'selected' : ''}>${esc(x.name)} (${s.available}/${s.total})</option>`; }).join('')
    : '<option>Chưa có danh mục</option>';
  sel.disabled = !d.categories.length;
  const s = c ? cat.stats(c) : { total: 0, available: 0 };
  machineUI.renderMachine({ remaining: s.available, total: s.total, hasCategory: !!c }, state.getMachine());
}

async function onPull() {
  const check = gacha.canSpin();
  if (!check.ok) return toast(check.reason, 'warn');
  let result;
  try { result = gacha.draw(); } catch (e) { return toast(e.message, 'error'); }
  try { await machineUI.play(result, state.getData().settings, () => state.setMachine(state.MACHINE.REVEALING)); }
  finally { state.setMachine(state.MACHINE.RESULT); }
}

function start() {
  state.init();
  machineUI.buildBalls();
  on('notify', n => toast(n.msg, n.type));
  on('change', () => { renderStage(); if (!state.isBusy()) panels.render(); });
  on('machine', () => { renderStage(); if (!state.isBusy()) panels.render(); });
  $('lever').addEventListener('click', onPull);
  $('categorySelect').addEventListener('change', e => {
    if (state.isBusy()) { renderStage(); return toast('Máy đang hoạt động, vui lòng chờ.', 'warn'); }
    cat.select(e.target.value);
    machineUI.setMessage('Kéo cần gạt để quay.');
  });
  panels.init();
  renderStage();
  panels.render();
}
start();
