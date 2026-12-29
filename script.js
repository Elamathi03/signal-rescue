// Web Audio Sound Effects
let audioCtx = null;
function playSound(type) {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'shoot') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (type === 'collect') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'restore') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(330, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.25);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (type === 'hit') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.18);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === 'victory') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.1);
      osc.frequency.setValueAtTime(659, now + 0.2);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.45);
    } else if (type === 'gameover') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(70, now + 0.4);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    }
  } catch (_) {
    // Ignore audio errors if blocked by browser policy
  }
}

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const hud = document.getElementById('hud');
const hpBar = document.getElementById('hp-bar');
const hpText = document.getElementById('hp-text');
const dashBar = document.getElementById('dash-bar');
const signalBar = document.getElementById('signal-bar');
const signalText = document.getElementById('signal-text');
const waveText = document.getElementById('wave-text');
const timerLabel = document.getElementById('timer-label');
const timerText = document.getElementById('timer-text');
const scoreText = document.getElementById('score-text');
const trainingBanner = document.getElementById('training-banner');
const invBatteryText = document.getElementById('inv-battery');
const invEnergyText = document.getElementById('inv-energy');
const invRepairText = document.getElementById('inv-repair');

const startScreen = document.getElementById('start-screen');
const controlsScreen = document.getElementById('controls-screen');
const pauseScreen = document.getElementById('pause-screen');
const levelCompleteScreen = document.getElementById('level-complete-screen');
const lcScore = document.getElementById('lc-score');
const lcBattery = document.getElementById('lc-battery');
const lcOther = document.getElementById('lc-other');
const endScreen = document.getElementById('end-screen');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endSubtitle = document.getElementById('end-subtitle');
const finalScore = document.getElementById('final-score');
const finalWave = document.getElementById('final-wave');
const finalSignal = document.getElementById('final-signal');

document.getElementById('start-btn').addEventListener('click', startGame);
document.getElementById('controls-btn').addEventListener('click', () => {
  startScreen.classList.add('hidden');
  controlsScreen.classList.remove('hidden');
});
document.getElementById('controls-back-btn').addEventListener('click', () => {
  controlsScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
});
document.getElementById('resume-btn').addEventListener('click', togglePause);
document.getElementById('next-level-btn').addEventListener('click', startNextLevel);
document.getElementById('restart-btn').addEventListener('click', startGame);
document.getElementById('menu-btn').addEventListener('click', returnToMainMenu);

// World & Camera (fixed logical canvas dimensions)
const LOGICAL_WIDTH = 1280;
const LOGICAL_HEIGHT = 720;
const WORLD_SIZE = 2400;
const BEACON_POS = { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
const BEACON_RADIUS = 170;

const width = LOGICAL_WIDTH;
const height = LOGICAL_HEIGHT;
canvas.width = LOGICAL_WIDTH;
canvas.height = LOGICAL_HEIGHT;

// Input State
const keys = {};
const mouse = { x: width / 2, y: height / 2, down: false };

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
    e.preventDefault();
  }
  keys[k] = true;
  if (k === 'p' && (gameState === 'playing' || gameState === 'paused')) {
    togglePause();
  }
  if (k === 'shift' && gameState === 'playing') {
    tryDash();
  }
  if (k === ' ' && gameState === 'playing') {
    collectNearbyMaterials();
  }
  if (k === 'e' && gameState === 'playing') {
    tryRestoreSignal();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / LOGICAL_WIDTH, rect.height / LOGICAL_HEIGHT);
  const renderedWidth = LOGICAL_WIDTH * scale;
  const renderedHeight = LOGICAL_HEIGHT * scale;
  const offsetX = rect.left + (rect.width - renderedWidth) / 2;
  const offsetY = rect.top + (rect.height - renderedHeight) / 2;

  mouse.x = Math.max(0, Math.min(LOGICAL_WIDTH, (e.clientX - offsetX) / scale));
  mouse.y = Math.max(0, Math.min(LOGICAL_HEIGHT, (e.clientY - offsetY) / scale));
});

canvas.addEventListener('mousedown', () => {
  mouse.down = true;
});

window.addEventListener('mouseup', () => {
  mouse.down = false;
});

// Game State
let gameState = 'start'; // 'start' | 'playing' | 'paused' | 'ended'
let lastTime = 0;
let score = 0;
let wave = 1;
let elapsedTime = 0;
let signalProgress = 0; // 0 to 100
let screenShake = 0;
let beaconPulse = 0;

let player;
let bullets = [];
let enemyBullets = [];
let enemies = [];
let pickups = [];
let particles = [];
let floatingTexts = [];
let stars = [];
let obstacles = [];
let movingBlockers = [];

let spawnTimer = 0;
let inventory = { battery: 0, energy: 0, repair: 0 };
const COLLECT_RADIUS = 65;
const LEVEL1_TARGET = 3;
const LEVEL2_TARGET = 5;
let coreTimer = 0;
let waveTimer = 0;
let towerInteractCooldown = 0;
const TOWER_INTERACT_RADIUS = 95;

function initStars() {
  stars = [];
  for (let i = 0; i < 220; i++) {
    stars.push({
      x: Math.random() * WORLD_SIZE,
      y: Math.random() * WORLD_SIZE,
      r: Math.random() * 1.8 + 0.5,
      alpha: Math.random() * 0.6 + 0.2,
    });
  }
}

function resetGame() {
  player = {
    x: BEACON_POS.x,
    y: BEACON_POS.y + 80,
    width: 28,
    height: 28,
    vx: 0,
    vy: 0,
    radius: 14,
    speed: 270,
    hp: 100,
    maxHp: 100,
    angle: 0,
    fireCooldown: 0,
    fireRate: 0.14,
    dashCooldown: 0,
    dashMaxCooldown: 2.2,
    dashTime: 0,
    dashDir: { x: 0, y: 0 },
    invuln: 0,
    overdrive: 0,
    slowTimer: 0,
  };

  bullets = [];
  enemyBullets = [];
  enemies = [];
  pickups = [];
  particles = [];
  floatingTexts = [];
  obstacles = [];
  movingBlockers = [];

  score = 0;
  wave = 1;
  elapsedTime = 0;
  signalProgress = 75;
  screenShake = 0;
  inventory = { battery: 0, energy: 0, repair: 0 };
  coreTimer = 3.0;
  waveTimer = 25;

  initStars();
  updateHUD();
}

function startGame() {
  resetGame();
  gameState = 'playing';
  startScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function initLevel2Obstacles() {
  obstacles = [
    { x: BEACON_POS.x - 320, y: BEACON_POS.y - 220, w: 90, h: 45 },
    { x: BEACON_POS.x + 230, y: BEACON_POS.y - 240, w: 80, h: 80 },
    { x: BEACON_POS.x - 340, y: BEACON_POS.y + 180, w: 75, h: 95 },
    { x: BEACON_POS.x + 250, y: BEACON_POS.y + 170, w: 100, h: 50 },
    { x: BEACON_POS.x - 45, y: BEACON_POS.y - 380, w: 90, h: 40 },
    { x: BEACON_POS.x - 45, y: BEACON_POS.y + 340, w: 90, h: 40 },
  ];

  movingBlockers = [
    { x: BEACON_POS.x - 220, y: BEACON_POS.y - 120, w: 48, h: 24, axis: 'x', min: BEACON_POS.x - 280, max: BEACON_POS.x + 230, speed: 175, dir: 1 },
    { x: BEACON_POS.x + 180, y: BEACON_POS.y + 110, w: 48, h: 24, axis: 'x', min: BEACON_POS.x - 240, max: BEACON_POS.x + 240, speed: 195, dir: -1 },
    { x: BEACON_POS.x - 190, y: BEACON_POS.y - 200, w: 24, h: 48, axis: 'y', min: BEACON_POS.y - 260, max: BEACON_POS.y + 210, speed: 165, dir: 1 },
    { x: BEACON_POS.x + 170, y: BEACON_POS.y + 150, w: 24, h: 48, axis: 'y', min: BEACON_POS.y - 240, max: BEACON_POS.y + 230, speed: 185, dir: -1 },
  ];
}

function startNextLevel() {
  wave = 2;
  waveTimer = 90;
  initLevel2Obstacles();
  levelCompleteScreen.classList.add('hidden');
  gameState = 'playing';
  lastTime = performance.now();
  updateHUD();
  requestAnimationFrame(loop);
}

function returnToMainMenu() {
  resetGame();
  gameState = 'start';
  endScreen.classList.add('hidden');
  levelCompleteScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  hud.classList.add('hidden');
  trainingBanner.classList.add('hidden');
  startScreen.classList.remove('hidden');
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function togglePause() {
  if (gameState === 'playing') {
    gameState = 'paused';
    pauseScreen.classList.remove('hidden');
  } else if (gameState === 'paused') {
    gameState = 'playing';
    pauseScreen.classList.add('hidden');
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }
}

function endGame(victory, reason = '') {
  gameState = 'ended';
  hud.classList.add('hidden');
  trainingBanner.classList.add('hidden');
  endScreen.classList.remove('hidden');

  if (victory) {
    playSound('victory');
    endBadge.textContent = 'RESCUE CONFIRMED';
    endBadge.className = 'badge victory';
    endTitle.textContent = 'VICTORY — SIGNAL RESCUED';
    endSubtitle.textContent = reason || 'Extraction fleet locked onto your coordinates. You survived!';
  } else {
    playSound('gameover');
    endBadge.textContent = 'SIGNAL LOST';
    endBadge.className = 'badge danger';
    endTitle.textContent = 'MISSION FAILED';
    endSubtitle.textContent = reason || 'The sector anomalies overwhelmed your suit before rescue arrived.';
  }

  finalScore.textContent = Math.floor(score);
  finalWave.textContent = wave;
  finalSignal.textContent = `${Math.floor(signalProgress)}%`;
}

function spawnFloatingText(x, y, text, color = '#e2e8f0') {
  floatingTexts.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
}

function isCollidingCircle(ax, ay, ar, bx, by, br) {
  return Math.hypot(ax - bx, ay - by) <= ar + br;
}

function collectNearbyMaterials() {
  let collected = false;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    if (isCollidingCircle(player.x, player.y, COLLECT_RADIUS, p.x, p.y, p.radius)) {
      inventory[p.type] = (inventory[p.type] || 0) + 1;
      if (p.type === 'battery') {
        signalProgress = Math.min(100, signalProgress + 12);
        score += 80;
        spawnParticles(p.x, p.y, '#facc15', 14, 150);
        spawnFloatingText(p.x, p.y - 12, '+12% SIGNAL', '#facc15');
      } else if (p.type === 'repair') {
        player.hp = Math.min(player.maxHp, player.hp + 25);
        score += 60;
        spawnParticles(p.x, p.y, '#fb923c', 12, 130);
        spawnFloatingText(p.x, p.y - 12, '+25 HULL', '#fb923c');
      } else if (p.type === 'energy') {
        player.overdrive = 6;
        score += 60;
        spawnParticles(p.x, p.y, '#38bdf8', 14, 150);
        spawnFloatingText(p.x, p.y - 12, 'OVERDRIVE!', '#38bdf8');
      }
      playSound('collect');
      pickups.splice(i, 1);
      collected = true;
    }
  }
  if (collected) updateHUD();
}

function tryRestoreSignal() {
  if (towerInteractCooldown > 0) return;
  const dist = Math.hypot(player.x - BEACON_POS.x, player.y - BEACON_POS.y);
  if (dist <= TOWER_INTERACT_RADIUS) {
    signalProgress = Math.min(100, signalProgress + 20);
    score += 50;
    towerInteractCooldown = 1.2;
    spawnParticles(BEACON_POS.x, BEACON_POS.y - 20, '#4ade80', 18, 170);
    spawnFloatingText(BEACON_POS.x, BEACON_POS.y - 45, '+20% SIGNAL', '#4ade80');
    playSound('restore');
    updateHUD();
  }
}

function tryDash() {
  if (player.dashCooldown > 0 || player.dashTime > 0) return;
  let dx = 0;
  let dy = 0;
  if (keys['w'] || keys['arrowup']) dy -= 1;
  if (keys['s'] || keys['arrowdown']) dy += 1;
  if (keys['a'] || keys['arrowleft']) dx -= 1;
  if (keys['d'] || keys['arrowright']) dx += 1;

  if (dx === 0 && dy === 0) {
    dx = Math.cos(player.angle);
    dy = Math.sin(player.angle);
  } else {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
  }

  player.dashDir = { x: dx, y: dy };
  player.dashTime = 0.16;
  player.dashCooldown = player.dashMaxCooldown;
  player.invuln = 0.22;
  spawnParticles(player.x, player.y, '#fbbf24', 12, 160);
}

function spawnParticles(x, y, color, count = 10, speed = 140) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = Math.random() * speed + 30;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: Math.random() * 0.35 + 0.2,
      maxLife: 0.55,
      color,
      r: Math.random() * 3 + 1.5,
    });
  }
}

function spawnEnemy() {
  const angle = Math.random() * Math.PI * 2;
  const dist = Math.max(width, height) * 0.65 + 120;
  const x = Math.max(40, Math.min(WORLD_SIZE - 40, player.x + Math.cos(angle) * dist));
  const y = Math.max(40, Math.min(WORLD_SIZE - 40, player.y + Math.sin(angle) * dist));

  const roll = Math.random();
  let type = 'chaser';
  if (wave >= 2 && roll > 0.72) type = 'shooter';
  if (wave >= 3 && roll > 0.9) type = 'heavy';

  const scale = 1 + (wave - 1) * 0.12;
  if (type === 'chaser') {
    enemies.push({
      x, y, type,
      radius: 14,
      speed: 135 + Math.random() * 35,
      hp: 25 * scale,
      maxHp: 25 * scale,
      color: '#fb7185',
      score: 25,
      shootTimer: 0,
    });
  } else if (type === 'shooter') {
    enemies.push({
      x, y, type,
      radius: 16,
      speed: 95,
      hp: 40 * scale,
      maxHp: 40 * scale,
      color: '#c084fc',
      score: 45,
      shootTimer: 1.5,
    });
  } else {
    enemies.push({
      x, y, type,
      radius: 24,
      speed: 70,
      hp: 110 * scale,
      maxHp: 110 * scale,
      color: '#f97316',
      score: 90,
      shootTimer: 0,
    });
  }
}

const TOWER_SAFE_RADIUS = 90;
const PICKUP_MARGIN = 60;

function getValidPickupPosition(x, y) {
  let px = typeof x === 'number' ? x : PICKUP_MARGIN + Math.random() * (WORLD_SIZE - PICKUP_MARGIN * 2);
  let py = typeof y === 'number' ? y : PICKUP_MARGIN + Math.random() * (WORLD_SIZE - PICKUP_MARGIN * 2);

  px = Math.max(PICKUP_MARGIN, Math.min(WORLD_SIZE - PICKUP_MARGIN, px));
  py = Math.max(PICKUP_MARGIN, Math.min(WORLD_SIZE - PICKUP_MARGIN, py));

  const dx = px - BEACON_POS.x;
  const dy = py - BEACON_POS.y;
  const dist = Math.hypot(dx, dy);
  if (dist < TOWER_SAFE_RADIUS) {
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
    px = BEACON_POS.x + Math.cos(angle) * TOWER_SAFE_RADIUS;
    py = BEACON_POS.y + Math.sin(angle) * TOWER_SAFE_RADIUS;
  }

  return { x: px, y: py };
}

function spawnPickup(x, y, forcedType = null) {
  const types = ['battery', 'battery', 'energy', 'repair'];
  const type = forcedType || types[Math.floor(Math.random() * types.length)];
  const pos = getValidPickupPosition(x, y);
  pickups.push({
    x: pos.x,
    y: pos.y,
    type,
    radius: 13,
    bob: Math.random() * Math.PI * 2,
    life: 22,
  });
}

function update(dt) {
  elapsedTime += dt;
  beaconPulse += dt * 2.5;
  if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 28);
  if (towerInteractCooldown > 0) towerInteractCooldown = Math.max(0, towerInteractCooldown - dt);

  // Wave / Level progression
  const totalCollected = inventory.battery + inventory.energy + inventory.repair;
  if (wave === 1 && totalCollected >= LEVEL1_TARGET && signalProgress > 0) {
    score += 150;
    gameState = 'level_complete';
    trainingBanner.classList.add('hidden');
    lcScore.textContent = Math.floor(score);
    lcBattery.textContent = inventory.battery;
    lcOther.textContent = `${inventory.energy} / ${inventory.repair}`;
    levelCompleteScreen.classList.remove('hidden');
    updateHUD();
    return;
  } else if (wave === 2) {
    if (totalCollected >= LEVEL1_TARGET + LEVEL2_TARGET && waveTimer > 0 && signalProgress > 0) {
      score += Math.floor(waveTimer * 5);
      updateHUD();
      endGame(true, 'Level 2 objectives completed before the timer expired! Rescue fleet locked onto your signal.');
      return;
    }
    waveTimer -= dt;
    if (waveTimer <= 0) {
      endGame(false, 'Level 2 timer expired before all objectives were completed.');
      return;
    }
  } else {
    waveTimer -= dt;
    if (waveTimer <= 0) {
      wave += 1;
      waveTimer = 25;
    }
  }

  // Spawn enemies
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    const count = Math.min(3, 1 + Math.floor(wave / 3));
    for (let i = 0; i < count; i++) spawnEnemy();
    spawnTimer = Math.max(0.45, 1.8 - wave * 0.14);
  }

  // Spawn collectible materials around the map (farther & more challenging in Level 2+)
  coreTimer -= dt;
  if (coreTimer <= 0) {
    const a = Math.random() * Math.PI * 2;
    const minD = wave >= 2 ? 360 : 220;
    const spanD = wave >= 2 ? 420 : 420;
    const d = minD + Math.random() * spanD;
    const cx = Math.max(60, Math.min(WORLD_SIZE - 60, BEACON_POS.x + Math.cos(a) * d));
    const cy = Math.max(60, Math.min(WORLD_SIZE - 60, BEACON_POS.y + Math.sin(a) * d));
    spawnPickup(cx, cy);
    coreTimer = wave >= 2 ? 5.0 : 6.0;
  }

  // Player movement
  if (player.invuln > 0) player.invuln -= dt;
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.overdrive > 0) player.overdrive -= dt;
  if (player.slowTimer > 0) player.slowTimer -= dt;

  if (player.dashTime > 0) {
    player.dashTime -= dt;
    player.x += player.dashDir.x * 760 * dt;
    player.y += player.dashDir.y * 760 * dt;
  } else {
    let mx = 0;
    let my = 0;
    if (keys['w'] || keys['arrowup']) my -= 1;
    if (keys['s'] || keys['arrowdown']) my += 1;
    if (keys['a'] || keys['arrowleft']) mx -= 1;
    if (keys['d'] || keys['arrowright']) mx += 1;

    const accel = 1800;
    const friction = 10;

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      const effectiveSpeed = player.slowTimer > 0 ? player.speed * 0.45 : player.speed;
      const targetVx = (mx / len) * effectiveSpeed;
      const targetVy = (my / len) * effectiveSpeed;
      player.vx += (targetVx - player.vx) * Math.min(1, (accel / player.speed) * dt);
      player.vy += (targetVy - player.vy) * Math.min(1, (accel / player.speed) * dt);
    } else {
      player.vx -= player.vx * Math.min(1, friction * dt);
      player.vy -= player.vy * Math.min(1, friction * dt);
      if (Math.abs(player.vx) < 1) player.vx = 0;
      if (Math.abs(player.vy) < 1) player.vy = 0;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;
  }

  const halfW = player.width / 2;
  const halfH = player.height / 2;
  if (player.x < halfW) {
    player.x = halfW;
    player.vx = 0;
  } else if (player.x > WORLD_SIZE - halfW) {
    player.x = WORLD_SIZE - halfW;
    player.vx = 0;
  }
  if (player.y < halfH) {
    player.y = halfH;
    player.vy = 0;
  } else if (player.y > WORLD_SIZE - halfH) {
    player.y = WORLD_SIZE - halfH;
    player.vy = 0;
  }

  // Player collision with Level 2+ obstacles & moving blockers
  for (const mb of movingBlockers) {
    if (mb.axis === 'x') {
      mb.x += mb.speed * mb.dir * dt;
      if (mb.x <= mb.min) { mb.x = mb.min; mb.dir = 1; }
      if (mb.x >= mb.max) { mb.x = mb.max; mb.dir = -1; }
    } else {
      mb.y += mb.speed * mb.dir * dt;
      if (mb.y <= mb.min) { mb.y = mb.min; mb.dir = 1; }
      if (mb.y >= mb.max) { mb.y = mb.max; mb.dir = -1; }
    }
  }

  const allBlockers = obstacles.concat(movingBlockers);
  for (const ob of allBlockers) {
    const closestX = Math.max(ob.x, Math.min(player.x, ob.x + ob.w));
    const closestY = Math.max(ob.y, Math.min(player.y, ob.y + ob.h));
    const dx = player.x - closestX;
    const dy = player.y - closestY;
    const dist = Math.hypot(dx, dy);
    if (dist < player.radius) {
      const overlap = player.radius - dist;
      const nx = dist > 0.001 ? dx / dist : 0;
      const ny = dist > 0.001 ? dy / dist : -1;
      player.x += nx * overlap;
      player.y += ny * overlap;
      if (movingBlockers.includes(ob) && player.slowTimer <= 0) {
        player.slowTimer = 1.8;
        screenShake = 8;
        spawnParticles(player.x, player.y, '#fbbf24', 14, 160);
      }
    }
  }

  // Aim toward mouse in world space
  const camX = player.x - width / 2;
  const camY = player.y - height / 2;
  player.angle = Math.atan2(mouse.y + camY - player.y, mouse.x + camX - player.x);

  // Shooting
  if (player.fireCooldown > 0) player.fireCooldown -= dt;
  const activeRate = player.overdrive > 0 ? player.fireRate * 0.45 : player.fireRate;
  if (mouse.down && player.fireCooldown <= 0) {
    player.fireCooldown = activeRate;
    const speed = 680;
    bullets.push({
      x: player.x + Math.cos(player.angle) * 18,
      y: player.y + Math.sin(player.angle) * 18,
      vx: Math.cos(player.angle) * speed,
      vy: Math.sin(player.angle) * speed,
      life: 1.4,
      damage: player.overdrive > 0 ? 22 : 16,
    });
  }

  // Signal strength gradually decreases while gameplay is active (slower in Level 1, faster in Level 2+)
  const decayRate = wave === 1 ? 0.7 : 2.4;
  signalProgress = Math.max(0, signalProgress - dt * decayRate);

  // Award points for maintaining signal strength
  if (signalProgress > 0) {
    score += dt * (signalProgress >= 50 ? 10 : 5);
  }

  // Beacon charging when player is inside beacon radius
  const distToBeacon = Math.hypot(player.x - BEACON_POS.x, player.y - BEACON_POS.y);
  if (distToBeacon <= BEACON_RADIUS) {
    signalProgress = Math.min(100, signalProgress + dt * 4.2);
    score += dt * 10;
  }

  // Update player bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) {
      bullets.splice(i, 1);
      continue;
    }

    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + 5) {
        e.hp -= b.damage;
        spawnParticles(b.x, b.y, '#38bdf8', 4, 90);
        bullets.splice(i, 1);
        if (e.hp <= 0) {
          score += e.score;
          spawnParticles(e.x, e.y, e.color, 14, 170);
          if (Math.random() < 0.22) spawnPickup(e.x, e.y);
          enemies.splice(j, 1);
        }
        break;
      }
    }
  }

  // Update enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;

    if (e.type === 'shooter' && dist < 300) {
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        e.shootTimer = 2.0;
        enemyBullets.push({
          x: e.x,
          y: e.y,
          vx: (dx / dist) * 290,
          vy: (dy / dist) * 290,
          life: 2.5,
        });
      }
    } else {
      e.x += (dx / dist) * e.speed * dt;
      e.y += (dy / dist) * e.speed * dt;
    }

    if (dist < e.radius + player.radius && player.invuln <= 0) {
      damagePlayer(e.type === 'heavy' ? 22 : 12);
    }
  }

  // Update enemy bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) {
      enemyBullets.splice(i, 1);
      continue;
    }
    if (Math.hypot(b.x - player.x, b.y - player.y) < player.radius + 5 && player.invuln <= 0) {
      damagePlayer(10);
      enemyBullets.splice(i, 1);
    }
  }

  // Update pickups (bobbing & lifetime; collected by pressing Space)
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.bob += dt * 4;
    p.life -= dt;
    if (p.life <= 0) {
      pickups.splice(i, 1);
    }
  }

  // Update particles & floating texts
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }

  updateHUD();

  if (signalProgress <= 0) {
    endGame(false, 'Signal strength dropped to 0%. Connection to the rescue fleet was lost.');
  } else if (player.hp <= 0) {
    endGame(false, 'The sector anomalies overwhelmed your suit before rescue arrived.');
  }
}

function damagePlayer(amount) {
  player.hp = Math.max(0, player.hp - amount);
  player.invuln = 0.55;
  screenShake = 10;
  spawnParticles(player.x, player.y, '#ef4444', 14, 180);
}

function updateHUD() {
  hpBar.style.width = `${(player.hp / player.maxHp) * 100}%`;
  hpText.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;

  const dashReady = 1 - player.dashCooldown / player.dashMaxCooldown;
  dashBar.style.width = `${Math.max(0, Math.min(1, dashReady)) * 100}%`;

  signalBar.style.width = `${signalProgress}%`;
  signalText.textContent = `${Math.floor(signalProgress)}%`;

  waveText.textContent = wave;
  const displayTime = wave <= 2 ? Math.max(0, waveTimer) : elapsedTime;
  timerLabel.textContent = wave === 1 ? 'TRAINING' : wave === 2 ? 'COUNTDOWN' : 'TIME';
  const mins = String(Math.floor(displayTime / 60)).padStart(2, '0');
  const secs = String(Math.floor(displayTime % 60)).padStart(2, '0');
  timerText.textContent = `${mins}:${secs}`;
  const totalCollected = inventory.battery + inventory.energy + inventory.repair;
  trainingBanner.innerHTML =
    `<strong>TRAINING (LEVEL 1):</strong> ` +
    `<span>Materials: <strong>${Math.min(totalCollected, LEVEL1_TARGET)}/${LEVEL1_TARGET}</strong></span> • ` +
    `<span><kbd>WASD</kbd>/<kbd>Arrows</kbd> Move</span> • ` +
    `<span><kbd>Space</kbd> Collect</span> • ` +
    `<span><kbd>E</kbd> Restore Signal</span>`;
  trainingBanner.classList.toggle('hidden', gameState !== 'playing' || wave !== 1);
  scoreText.textContent = Math.floor(score);
  invBatteryText.textContent = inventory.battery;
  invEnergyText.textContent = inventory.energy;
  invRepairText.textContent = inventory.repair;
}

function draw() {
  ctx.fillStyle = wave >= 2 ? '#03050a' : '#070b12';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  const shakeX = (Math.random() - 0.5) * screenShake;
  const shakeY = (Math.random() - 0.5) * screenShake;
  const camX = player.x - width / 2 + shakeX;
  const camY = player.y - height / 2 + shakeY;
  ctx.translate(-camX, -camY);

  // Stars
  for (const s of stars) {
    ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
  ctx.lineWidth = 1;
  const step = 80;
  const startX = Math.floor(camX / step) * step;
  const startY = Math.floor(camY / step) * step;
  for (let x = startX; x < camX + width + step; x += step) {
    if (x < 0 || x > WORLD_SIZE) continue;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_SIZE);
    ctx.stroke();
  }
  for (let y = startY; y < camY + height + step; y += step) {
    if (y < 0 || y > WORLD_SIZE) continue;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_SIZE, y);
    ctx.stroke();
  }

  // World border
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);

  // Level 2+ Obstacles
  for (const ob of obstacles) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);
  }

  // Moving Blockers with patrol tracks & warning colors
  for (const mb of movingBlockers) {
    // Dashed patrol path
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    if (mb.axis === 'x') {
      ctx.moveTo(mb.min + mb.w / 2, mb.y + mb.h / 2);
      ctx.lineTo(mb.max + mb.w / 2, mb.y + mb.h / 2);
    } else {
      ctx.moveTo(mb.x + mb.w / 2, mb.min + mb.h / 2);
      ctx.lineTo(mb.x + mb.w / 2, mb.max + mb.h / 2);
    }
    ctx.stroke();
    ctx.restore();

    // Warning blocker body
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(mb.x, mb.y, mb.w, mb.h);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(mb.x, mb.y, mb.w, mb.h);
  }

  // Rescue Beacon Zone
  const pulseR = BEACON_RADIUS + Math.sin(beaconPulse) * 6;
  ctx.fillStyle = 'rgba(34, 197, 94, 0.06)';
  ctx.beginPath();
  ctx.arc(BEACON_POS.x, BEACON_POS.y, pulseR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(34, 197, 94, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(BEACON_POS.x, BEACON_POS.y, BEACON_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Signal Tower at center
  const bx = BEACON_POS.x;
  const by = BEACON_POS.y;

  // Animated expanding signal waves from antenna
  for (let i = 0; i < 3; i++) {
    const waveProgress = (beaconPulse * 0.22 + i / 3) % 1;
    const waveRadius = 18 + waveProgress * (BEACON_RADIUS - 18);
    const waveAlpha = (1 - waveProgress) * 0.55;
    ctx.strokeStyle = `rgba(74, 222, 128, ${waveAlpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx, by - 26, waveRadius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tower base platform
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bx, by + 6, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tower lattice mast
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(bx - 12, by + 6);
  ctx.lineTo(bx + 12, by + 6);
  ctx.lineTo(bx + 4, by - 24);
  ctx.lineTo(bx - 4, by - 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Glowing antenna tip
  const glowRadius = 10 + Math.sin(beaconPulse * 3) * 3;
  const grad = ctx.createRadialGradient(bx, by - 28, 2, bx, by - 28, glowRadius * 2.2);
  grad.addColorStop(0, 'rgba(134, 239, 172, 0.95)');
  grad.addColorStop(0.5, 'rgba(34, 197, 94, 0.45)');
  grad.addColorStop(1, 'rgba(34, 197, 94, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(bx, by - 28, glowRadius * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#86efac';
  ctx.beginPath();
  ctx.arc(bx, by - 28, 5, 0, Math.PI * 2);
  ctx.fill();

  // Interaction indicator when player is nearby
  const distToPlayer = Math.hypot(player.x - bx, player.y - by);
  if (distToPlayer <= TOWER_INTERACT_RADIUS) {
    const promptText = towerInteractCooldown > 0 ? 'RECHARGING...' : '[E] RESTORE SIGNAL';
    ctx.font = 'bold 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const textW = ctx.measureText(promptText).width + 20;
    const py = by - 58 + Math.sin(beaconPulse * 2) * 3;

    ctx.fillStyle = 'rgba(7, 11, 18, 0.85)';
    ctx.strokeStyle = towerInteractCooldown > 0 ? '#64748b' : '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx - textW / 2, py - 14, textW, 24, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = towerInteractCooldown > 0 ? '#94a3b8' : '#86efac';
    ctx.fillText(promptText, bx, py + 2);
  }

  // Collectible Materials (Batteries, Energy Cells, Repair Parts)
  for (const p of pickups) {
    const py = p.y + Math.sin(p.bob) * 4;
    ctx.save();
    ctx.translate(p.x, py);

    if (p.type === 'battery') {
      // Amber/Yellow Battery with terminal & charge bars
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-7, -8, 14, 18);
      ctx.strokeRect(-7, -8, 14, 18);
      // Top terminal
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-3, -11, 6, 3);
      // Charge bars
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-4, -4, 8, 3);
      ctx.fillRect(-4, 2, 8, 3);
    } else if (p.type === 'energy') {
      // Cyan Energy Cell (glowing diamond + core)
      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 12);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Orange Repair Part (gear/wrench cross)
      ctx.fillStyle = 'rgba(251, 146, 60, 0.2)';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#fed7aa';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2, -6, 4, 12);
      ctx.fillRect(-6, -2, 12, 4);
    }

    ctx.restore();

    // Show [SPACE] prompt when player is within collection collision radius
    if (isCollidingCircle(player.x, player.y, COLLECT_RADIUS, p.x, p.y, p.radius)) {
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('[SPACE]', p.x, py - 18);
    }
  }

  // Player bullets
  ctx.fillStyle = player.overdrive > 0 ? '#fde047' : '#38bdf8';
  for (const b of bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enemy bullets
  ctx.fillStyle = '#e879f9';
  for (const b of enemyBullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enemies
  for (const e of enemies) {
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fill();

    // HP bar above damaged enemies
    if (e.hp < e.maxHp) {
      const bw = e.radius * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4);
      ctx.fillStyle = '#f87171';
      ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * (e.hp / e.maxHp), 4);
    }
  }

  // Particles
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating collection / status text
  ctx.font = 'bold 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  for (const ft of floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  // Player (2D character using canvas shapes)
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  if (player.invuln > 0 && Math.floor(player.invuln * 20) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  const pw = player.width;
  const ph = player.height;
  const primaryColor = player.overdrive > 0 ? '#fde047' : '#38bdf8';

  // Backpack / thruster unit
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-pw / 2 - 4, -ph / 3, 6, (ph * 2) / 3);

  // Main suit body
  ctx.fillStyle = primaryColor;
  ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
  ctx.strokeStyle = player.slowTimer > 0 ? '#fbbf24' : '#e2e8f0';
  ctx.lineWidth = player.slowTimer > 0 ? 3 : 2;
  ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);

  // Helmet / visor facing aim direction
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(4, 0, pw * 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Visor highlight
  ctx.fillStyle = '#bae6fd';
  ctx.beginPath();
  ctx.arc(6, -2, pw * 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  ctx.restore();

  // Darker vignette in Level 2+
  if (wave >= 2) {
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      height * 0.22,
      width / 2,
      height / 2,
      width * 0.7
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  // Beacon direction indicator when off-screen
  const dx = BEACON_POS.x - player.x;
  const dy = BEACON_POS.y - player.y;
  if (Math.hypot(dx, dy) > Math.min(width, height) * 0.45) {
    const a = Math.atan2(dy, dx);
    const ix = width / 2 + Math.cos(a) * 110;
    const iy = height / 2 + Math.sin(a) * 110;
    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(a);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Show [SPACE] prompt when player is within collection collision radius
    if (isCollidingCircle(player.x, player.y, COLLECT_RADIUS, p.x, p.y, p.radius)) {
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('[SPACE]', p.x, py - 18);
    }
  }
}

let menuTime = 0;
const menuStars = Array.from({ length: 90 }, () => ({
  x: Math.random() * LOGICAL_WIDTH,
  y: Math.random() * LOGICAL_HEIGHT,
  r: Math.random() * 1.8 + 0.5,
  speed: Math.random() * 18 + 8,
  alpha: Math.random() * 0.55 + 0.2,
}));

function drawMenuBackground(dt) {
  menuTime += dt;
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, width, height);

  // Drifting stars
  for (const s of menuStars) {
    s.y += s.speed * dt;
    if (s.y > LOGICAL_HEIGHT) {
      s.y = 0;
      s.x = Math.random() * LOGICAL_WIDTH;
    }
    ctx.fillStyle = `rgba(148, 163, 184, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pulsing signal rings
  for (let i = 0; i < 3; i++) {
    const progress = ((menuTime * 0.28 + i / 3) % 1);
    const radius = 40 + progress * 420;
    const alpha = (1 - progress) * 0.22;
    ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function loop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0.016);
  lastTime = timestamp;

  if (gameState === 'playing') {
    update(dt);
    draw();
  } else if (gameState === 'start') {
    drawMenuBackground(dt);
  }

  if (gameState === 'playing' || gameState === 'start') {
    requestAnimationFrame(loop);
  }
}

lastTime = performance.now();
requestAnimationFrame(loop);
