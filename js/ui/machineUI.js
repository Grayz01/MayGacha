import { esc } from './modalUI.js';
const $ = id => document.getElementById(id);
const COLORS = ['#ff6b8b', '#ffd166', '#5ed1b0', '#6bb8ff', '#b693ff', '#ff9f1c'];
let audio;

export function buildBalls() {
  $('dome').innerHTML = Array.from({ length: 12 }, (_, i) =>
    `<span class="ball" style="--c:${COLORS[i % COLORS.length]};left:${6 + (i % 4) * 22 + (Math.floor(i / 4) % 2) * 8}%;top:${58 - Math.floor(i / 4) * 24 + (i % 2) * 6}%"></span>`).join('');
}
export function renderMachine({ remaining, total, hasCategory }, machineState) {
  $('remaining').textContent = hasCategory ? `Còn ${remaining}/${total}` : 'Chưa chọn danh mục';
  $('machine').dataset.state = machineState;
  $('lever').setAttribute('aria-disabled', String(machineState === 'SPINNING' || machineState === 'REVEALING'));
}
export function setMessage(text) { const r = $('result'); r.classList.remove('show'); r.textContent = text; }

function beep(freq, dur) {
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq; g.gain.value = 0.08;
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* trình duyệt chặn âm thanh */ }
}
const run = (el, frames, ms, opts = {}) => el.animate(frames, { duration: ms, fill: 'forwards', easing: 'ease-in-out', ...opts }).finished;

function showResult(res) {
  const r = $('result');
  r.innerHTML = `Bạn nhận được<strong>${esc(res.itemName)}</strong>`;
  void r.offsetWidth; r.classList.add('show');
}

// Các quả cầu nhảy lộn xộn khắp lồng khi máy quay, rồi về chỗ cũ.
function jumbleBalls(ms) {
  const dome = $('dome'), w = dome.clientWidth, h = dome.clientHeight;
  const rnd = (a, b) => a + Math.random() * (b - a);
  return [...dome.querySelectorAll('.ball')].map(ball => {
    const frames = [{ transform: 'none' }];
    for (let k = 0; k < 9; k++) frames.push({ transform: `translate(${rnd(20, w - 74) - ball.offsetLeft}px,${rnd(50, h - 54) - ball.offsetTop}px) rotate(${rnd(-360, 360)}deg)` });
    frames.push({ transform: 'none' });
    return run(ball, frames, ms);
  });
}

// Chỉ trình diễn kết quả đã có sẵn; không quyết định gì.
export async function play(res, { animation, speed, sound }, onReveal) {
  const cap = $('capsule'), machine = $('machine');
  machine.getAnimations({ subtree: true }).forEach(a => a.cancel());
  cap.hidden = true; setMessage('Đang quay…');
  if (!animation) { onReveal(); await showCard(res, sound); return; }
  const d = ms => ms / speed;
  if (sound) beep(220, 0.2);
  await Promise.all([
    run($('lever'), [{ transform: 'rotate(0)' }, { transform: 'rotate(75deg)' }, { transform: 'rotate(0)' }], d(600)),
    run(machine, [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], d(900), { iterations: 2 }),
    ...jumbleBalls(d(1800)),
  ]);
  cap.hidden = false;
  if (sound) beep(520, 0.15);
  await run(cap, [{ transform: 'translateY(-90px) scale(.6)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], d(600), { easing: 'cubic-bezier(.3,1.5,.5,1)' });
  onReveal();
  await showBigCapsule(speed);
  await showCard(res, sound);
}

function overlayEl() {
  let o = $('reveal');
  if (!o) { o = Object.assign(document.createElement('div'), { id: 'reveal', className: 'reveal', hidden: true }); document.body.append(o); }
  return o;
}

// Quả cầu phóng to giữa màn hình, chờ người dùng nhấn để mở.
async function showBigCapsule(speed) {
  const o = overlayEl();
  o.onclick = null; o.hidden = false;
  o.innerHTML = '<button type="button" class="big-capsule" aria-label="Nhấn để mở quả cầu"><i class="top"></i><i class="bottom"></i></button><p class="hint">Nhấn vào quả cầu để mở</p>';
  $('capsule').hidden = true;
  const b = o.querySelector('.big-capsule');
  await run(b, [{ transform: 'translateY(35vh) scale(.2)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], 650 / speed, { easing: 'cubic-bezier(.3,1.4,.5,1)' });
  b.focus();
  await new Promise(resolve => b.addEventListener('click', resolve, { once: true }));
  o.querySelector('.hint').remove();
  await Promise.all([
    run(b.querySelector('.top'), [{ transform: 'none' }, { transform: 'translate(-40px,-90px) rotate(-40deg)', opacity: 0 }], 550 / speed),
    run(b.querySelector('.bottom'), [{ transform: 'none' }, { transform: 'translateY(30px)', opacity: 0 }], 550 / speed),
  ]);
}

// Hiển thị Chúc mừng + tên vật phẩm giữa màn hình; resolve khi người dùng đóng.
function showCard(res, sound) {
  const o = overlayEl();
  o.hidden = false;
  o.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="Kết quả"><h2>🎉 Chúc mừng!</h2><p>Bạn nhận được</p><strong>${esc(res.itemName)}</strong><button type="button" class="primary" data-close>Đóng</button></div>`;
  showResult(res);
  if (sound) beep(880, 0.25);
  const btn = o.querySelector('[data-close]');
  btn.focus();
  return new Promise(resolve => {
    const close = () => { document.removeEventListener('keydown', onKey); o.onclick = null; o.hidden = true; o.innerHTML = ''; $('capsule').hidden = true; resolve(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    btn.addEventListener('click', close);
    o.onclick = e => { if (e.target === o) close(); };
  });
}
