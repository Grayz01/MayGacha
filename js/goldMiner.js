import * as state from './core/state.js';
import { on } from './core/event.js';
import { pickRandom } from './services/random.js';
import * as history from './modules/history.js';
import * as panels from './ui/panelsUI.js';
import { toast } from './ui/notificationUI.js';

const $ = id => document.getElementById(id);

const canvas = $('gameCanvas');
if (!canvas) throw new Error('Không tìm thấy #gameCanvas trong gold.html.');
const ctx = canvas.getContext('2d');

const managerDialog = $('gachaManagerDialog');
const closeManagerButton = $('closeGachaManager');
const openManagerButton = $('openGachaManager');

if (!managerDialog || !closeManagerButton || !openManagerButton) {
  throw new Error('Thiếu thành phần modal quản lý Gacha trong gold.html.');
}

/*
 * Khởi tạo cùng một kho dữ liệu gacha.data với Máy Gacha.
 * panels.init() chỉ được gọi một lần trên trang này.
 */
state.init();
panels.init();

on('change', () => { panels.render(); createDogs(); });
on('notify', n => toast(n.msg, n.type));

openManagerButton.addEventListener('click', () => {
  panels.render();
  managerDialog.showModal();
});

closeManagerButton.addEventListener('click', () => managerDialog.close());

// Đóng modal khi click vùng nền bên ngoài nội dung.
managerDialog.addEventListener('click', event => {
  if (event.target === managerDialog) managerDialog.close();
});

const playerImg = new Image();
playerImg.src = 'character12.png';

// 16 thú cưng được tách riêng từ ảnh sprite người dùng cung cấp.
const animalImages = Array.from({ length: 16 }, (_, index) => {
  const image = new Image();
  image.src = `../assets/animals/animal-${String(index + 1).padStart(2, '0')}.png`;
  return image;
});

let currentFrame = 0;
let animTimer = 0;
let lastTimestamp = 0;

let dogs = [];
let caughtDog = null;
let resultDialog = null;

const hook = {
  originX: 400,
  originY: 145,
  x: 400,
  y: 180,
  length: 35,
  minLength: 35,
  maxLength: 430,
  angle: 0,
  angleSpeed: 1.6,
  maxAngle: Math.PI * 0.42,
  dir: 1,
  state: 'swing',
  extendSpeed: 460,
  retractSpeed: 380
};

function getCategory() {
  const data = state.getData();
  return data.categories.find(c => c.id === data.settings.selectedCategoryId) || null;
}

function getAvailableItems() {
  const category = getCategory();
  return category
    ? category.items.filter(item => item.status === 'AVAILABLE')
    : [];
}

function createDogs() {
  // Mỗi vật phẩm AVAILABLE trong danh mục đang chọn tương ứng một chó,
  // giới hạn tối đa 60 chó để sân chơi không bị quá tải.
  const count = Math.min(getAvailableItems().length, 60);
  const radius = count >= 45 ? 19 : count >= 25 ? 22 : 27;
  const minX = radius + 8;
  const maxX = canvas.width - radius - 8;
  const minY = 205 + radius;
  const maxY = canvas.height - radius - 12;

  dogs = [];
  const maxAttempts = Math.max(500, count * 100);

  for (let i = 0; i < count; i++) {
    let x = minX;
    let y = minY;
    let placed = false;

    // Rải đều ngẫu nhiên nhưng không để chó xuất hiện chồng lên nhau.
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      x = minX + Math.random() * (maxX - minX);
      y = minY + Math.random() * (maxY - minY);

      if (dogs.every(other => Math.hypot(other.x - x, other.y - y) >= radius * 2 + 5)) {
        placed = true;
        break;
      }
    }

    // Phương án dự phòng dạng lưới nếu vị trí ngẫu nhiên đã quá kín.
    if (!placed) {
      const columns = Math.max(1, Math.floor((maxX - minX) / (radius * 2 + 8)));
      const spacingX = (maxX - minX) / columns;
      const rows = Math.ceil(count / columns);
      const spacingY = rows > 1 ? (maxY - minY) / (rows - 1) : 0;
      x = minX + (i % columns) * spacingX;
      y = minY + Math.floor(i / columns) * spacingY;
    }

    const speed = 12 + Math.random() * 10;
    const direction = Math.random() * Math.PI * 2;

    dogs.push({
      x, y, radius, taken: false, index: i,
      animalIndex: Math.floor(Math.random() * animalImages.length),
      vx: Math.cos(direction) * speed,
      vy: Math.sin(direction) * speed
    });
  }

  caughtDog = null;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

// Khi móc kéo con vật về tới đỉnh, lấy một vật phẩm AVAILABLE từ danh mục đang chọn.
// Việc đổi trạng thái và ghi lịch sử được thực hiện trong cùng một lần state.update.
function receiveReward() {
  const available = getAvailableItems();

  if (!available.length) {
    showMessage(
      'Hết vật phẩm rồi!',
      'Danh mục đang chọn không còn vật phẩm khả dụng. Hãy chọn danh mục khác hoặc đặt lại vật phẩm trong Quản lý Gacha.'
    );
    createDogs();
    return;
  }

  const selected = pickRandom(available);
  let reward;

  try {
    reward = state.update(data => {
      const category = data.categories.find(
        item => item.id === data.settings.selectedCategoryId
      );
      if (!category) throw new Error('Danh mục không tồn tại.');

      const item = category.items.find(
        entry => entry.id === selected.id && entry.status === 'AVAILABLE'
      );
      if (!item) throw new Error('Vật phẩm vừa được thay đổi. Vui lòng thử lại.');

      item.status = 'DRAWN';
      history.record(data, category, item);

      return { itemName: item.name, categoryName: category.name };
    });
  } catch (error) {
    showMessage('Không thể nhận vật phẩm', error.message || 'Đã xảy ra lỗi.');
    createDogs();
    return;
  }

  showMessage('🎉 CHÚC MỪNG!', reward.itemName);
  createDogs();
}

function showMessage(title, message) {
  if (resultDialog) {
    resultDialog.close();
    resultDialog.remove();
  }

  resultDialog = document.createElement('dialog');
  resultDialog.className = 'gold-result-dialog';
  resultDialog.innerHTML = `
    <div class="gold-result-content">
      <h2>${escapeHTML(title)}</h2>
      <p>${escapeHTML(message)}</p>
      <button type="button" id="rewardClose" class="primary">Tuyệt vời!</button>
    </div>
  `;

  document.body.append(resultDialog);
  resultDialog.showModal();

  resultDialog.querySelector('#rewardClose').addEventListener('click', () => {
    resultDialog.close();
    resultDialog.remove();
    resultDialog = null;
  });
}

function launchHook() {
  if (hook.state !== 'swing' || resultDialog || managerDialog.open) return;
  hook.state = 'extend';
}

window.addEventListener('keydown', event => {
  if (event.code === 'ArrowDown' || event.code === 'Space') {
    if (managerDialog.open) return;
    event.preventDefault();
    launchHook();
  }
});

canvas.addEventListener('pointerdown', launchHook);

function updateAnimation(dt) {
  animTimer += dt;
  const fps = hook.state === 'swing' ? 8 : 12;

  while (animTimer >= 1 / fps) {
    animTimer -= 1 / fps;
    currentFrame = (currentFrame + 1) % 12;
  }
}

// Di chuyển chậm các con vật và xử lý va chạm từng cặp.
function updateDogs(dt) {
  const left = 8;
  const right = canvas.width - 8;
  const top = 190;
  const bottom = canvas.height - 8;

  for (const dog of dogs) {
    if (dog.taken || dog === caughtDog) continue;

    dog.x += dog.vx * dt;
    dog.y += dog.vy * dt;

    if (dog.x - dog.radius < left || dog.x + dog.radius > right) {
      dog.x = Math.max(left + dog.radius, Math.min(right - dog.radius, dog.x));
      dog.vx *= -1;
      dog.vy += (Math.random() - 0.5) * 8;
    }

    if (dog.y - dog.radius < top || dog.y + dog.radius > bottom) {
      dog.y = Math.max(top + dog.radius, Math.min(bottom - dog.radius, dog.y));
      dog.vy *= -1;
      dog.vx += (Math.random() - 0.5) * 8;
    }
  }

  // Không cho chó xuyên qua nhau: tách phần chồng lấn và đổi hướng ngẫu nhiên.
  for (let i = 0; i < dogs.length; i++) {
    const a = dogs[i];
    if (a.taken || a === caughtDog) continue;

    for (let j = i + 1; j < dogs.length; j++) {
      const b = dogs[j];
      if (b.taken || b === caughtDog) continue;

      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let distance = Math.hypot(dx, dy);
      const minDistance = a.radius + b.radius;

      if (distance >= minDistance) continue;
      if (distance < 0.001) {
        const angle = Math.random() * Math.PI * 2;
        dx = Math.cos(angle);
        dy = Math.sin(angle);
        distance = 1;
      }

      const nx = dx / distance;
      const ny = dy / distance;
      const overlap = minDistance - distance;

      // Đẩy hai con ra khỏi nhau để không bị dính/chồng hình.
      a.x -= nx * overlap * 0.51;
      a.y -= ny * overlap * 0.51;
      b.x += nx * overlap * 0.51;
      b.y += ny * overlap * 0.51;

      // Hai con đổi hướng ngẫu nhiên sau khi va chạm.
      const speedA = 12 + Math.random() * 10;
      const speedB = 12 + Math.random() * 10;
      const angleA = Math.random() * Math.PI * 2;
      const angleB = Math.random() * Math.PI * 2;
      a.vx = Math.cos(angleA) * speedA;
      a.vy = Math.sin(angleA) * speedA;
      b.vx = Math.cos(angleB) * speedB;
      b.vy = Math.sin(angleB) * speedB;
    }
  }
}

function updateGame(dt) {
  updateAnimation(dt);
  updateDogs(dt);

  if (hook.state === 'swing') {
    hook.angle += hook.angleSpeed * hook.dir * dt;
    if (hook.angle > hook.maxAngle) {
      hook.angle = hook.maxAngle;
      hook.dir = -1;
    }
    if (hook.angle < -hook.maxAngle) {
      hook.angle = -hook.maxAngle;
      hook.dir = 1;
    }
  }

  if (hook.state === 'extend') hook.length += hook.extendSpeed * dt;
  if (hook.state === 'retract') hook.length -= hook.retractSpeed * dt;

  hook.x = hook.originX + Math.sin(hook.angle) * hook.length;
  hook.y = hook.originY + Math.cos(hook.angle) * hook.length;

  if (hook.state === 'extend') {
    for (const dog of dogs) {
      if (dog.taken) continue;
      const distance = Math.hypot(hook.x - dog.x, hook.y - dog.y);
      if (distance < dog.radius + 10) {
        dog.taken = true;
        caughtDog = dog;
        hook.state = 'retract';
        break;
      }
    }

    if (
      hook.length >= hook.maxLength ||
      hook.x < 15 ||
      hook.x > canvas.width - 15 ||
      hook.y > canvas.height - 15
    ) {
      hook.state = 'retract';
    }
  }

  if (hook.state === 'retract') {
    if (caughtDog) {
      caughtDog.x = hook.x;
      caughtDog.y = hook.y + 12;
    }

    if (hook.length <= hook.minLength) {
      hook.length = hook.minLength;
      if (caughtDog) {
        receiveReward();
        caughtDog = null;
      }
      hook.state = 'swing';
    }
  }
}

function drawBackground() {
  ctx.fillStyle = '#3b2312';
  ctx.fillRect(0, 0, canvas.width, 170);

  ctx.fillStyle = '#854d0e';
  ctx.fillRect(0, 164, canvas.width, 6);

  const gradient = ctx.createLinearGradient(0, 170, 0, canvas.height);
  gradient.addColorStop(0, '#4a2c18');
  gradient.addColorStop(1, '#241309');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 170, canvas.width, canvas.height - 170);
}

function drawPlayer() {
  const width = 190;
  const height = 128;

  if (!playerImg.complete || !playerImg.naturalWidth) return;

  // Sprite sheet 12 frame, bố cục 4 cột x 3 hàng.
  const frameWidth = playerImg.naturalWidth / 4;
  const frameHeight = playerImg.naturalHeight / 3;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    playerImg,
    (currentFrame % 4) * frameWidth,
    Math.floor(currentFrame / 4) * frameHeight,
    frameWidth,
    frameHeight,
    400 - width / 2 - 6,
    170 - height + 14,
    width,
    height
  );
}

function drawDogs() {
  for (const animal of dogs) {
    if (animal.taken && animal !== caughtDog) continue;

    const image = animalImages[animal.animalIndex];
    if (!image || !image.complete || !image.naturalWidth) continue;

    // Giữ đúng tỷ lệ ảnh, giới hạn kích thước để các con vật không che nhau.
    const maxSize = animal.radius >= 25 ? 72 : 62;
    const scale = Math.min(
      maxSize / image.naturalWidth,
      maxSize / image.naturalHeight
    );
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;

    ctx.save();
    ctx.translate(animal.x, animal.y);
    ctx.shadowColor = 'rgba(255, 190, 80, 0.55)';
    ctx.shadowBlur = 9;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image, -width / 2, -height / 2, width, height);
    ctx.restore();
  }
}

function drawHook() {
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hook.originX, hook.originY);
  ctx.lineTo(hook.x, hook.y);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(hook.x, hook.y + 6, 7, 0, Math.PI);
  ctx.stroke();
}

function gameLoop(timestamp) {
  if (!lastTimestamp) lastTimestamp = timestamp;
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;

  updateGame(dt);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground();
  drawDogs();
  drawHook();
  drawPlayer();

  requestAnimationFrame(gameLoop);
}

// Đồng bộ thay đổi dữ liệu từ Máy Gacha ở tab/cửa sổ khác.
window.addEventListener('storage', event => {
  if (event.key === 'gacha.data') {
    state.init();
    panels.render();
    createDogs();
  }
});

createDogs();
panels.render();
requestAnimationFrame(gameLoop);
