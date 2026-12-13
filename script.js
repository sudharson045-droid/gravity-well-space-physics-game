/* =========================================================
   GRAVITY WELL – Main Game Controller, Renderer & Audio
   ========================================================= */

(function () {
  'use strict';

  const P = window.GravityPhysics;
  const LEVELS = window.GRAVITY_LEVELS;
  const STORAGE_KEY = 'gravity_well_save_v1';

  /* ================= PERSISTENCE ================= */
  const defaultSave = () => ({
    unlockedLevel: 1,
    completedLevels: {}, // { [levelId]: { bestScore, bestAttemptsUsed } }
    totalBestScore: 0,
    soundEnabled: true,
    musicEnabled: true
  });

  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultSave();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultSave(), parsed || {});
    } catch (e) {
      return defaultSave();
    }
  }

  function writeSave(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // Ignore storage quota / privacy mode errors gracefully
    }
  }

  let saveData = loadSave();

  /* ================= WEB AUDIO SYNTHESIZER ================= */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.musicTimer = null;
      this.musicStep = 0;
      this.isPlayingMusic = false;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      this.ensureContext();
      this.syncMusic();
    }

    playLaunch() {
      if (!saveData.soundEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.22);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.36);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    }

    playCrash() {
      if (!saveData.soundEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // Low impact thud
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.35);
      oscGain.gain.setValueAtTime(0.28, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.38);

      // Noise burst
      const bufferSize = Math.floor(ctx.sampleRate * 0.28);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(600, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
    }

    playBlackHoleCapture() {
      if (!saveData.soundEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.65);

      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(190, now);
      osc2.frequency.exponentialRampToValueAtTime(28, now + 0.65);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(120, now + 0.65);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.7);
      osc2.stop(now + 0.7);
    }

    playPortalEntry() {
      if (!saveData.soundEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const freqs = [523.25, 659.25, 783.99, 1046.5];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.065;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    }

    playLevelComplete() {
      if (!saveData.soundEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
        const t = now + i * 0.09;
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.15, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.58);
      });
    }

    syncMusic() {
      if (!saveData.musicEnabled) {
        this.stopMusic();
        return;
      }
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.isPlayingMusic) return;

      this.isPlayingMusic = true;
      const scale = [130.81, 164.81, 196.0, 246.94, 261.63, 196.0, 146.83, 220.0];

      const schedulePulse = () => {
        if (!saveData.musicEnabled || !this.ctx || this.ctx.state !== 'running') {
          this.stopMusic();
          return;
        }
        const now = this.ctx.currentTime;
        const root = scale[this.musicStep % scale.length];
        this.musicStep++;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(root, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.045, now + 0.65);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 2.25);
      };

      schedulePulse();
      this.musicTimer = setInterval(schedulePulse, 1750);
    }

    stopMusic() {
      this.isPlayingMusic = false;
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  const sound = new SoundEngine();

  /* ================= DOM REFERENCES ================= */
  const screens = {
    main: document.getElementById('main-menu'),
    levelSelect: document.getElementById('level-select-screen'),
    howToPlay: document.getElementById('how-to-play-screen'),
    physics: document.getElementById('physics-screen'),
    game: document.getElementById('game-screen')
  };

  const bgCanvas = document.getElementById('bg-canvas');
  const bgCtx = bgCanvas.getContext('2d');
  const gameCanvas = document.getElementById('game-canvas');
  const ctx = gameCanvas.getContext('2d');

  // Menu HUD elements
  const menuHighScoreEl = document.getElementById('menu-high-score');
  const menuLevelsCompletedEl = document.getElementById('menu-levels-completed');
  const menuSoundStateEl = document.getElementById('menu-sound-state');
  const menuMusicStateEl = document.getElementById('menu-music-state');
  const levelCardsGrid = document.getElementById('level-cards-grid');

  // Gameplay HUD elements
  const hudLevelNameEl = document.getElementById('hud-level-name');
  const hudScoreEl = document.getElementById('hud-score');
  const hudBestScoreEl = document.getElementById('hud-best-score');
  const hudAttemptsEl = document.getElementById('hud-attempts');
  const hudSoundBtn = document.getElementById('hud-btn-sound');
  const hudMusicBtn = document.getElementById('hud-btn-music');
  const powerFillEl = document.getElementById('power-fill');
  const powerValueEl = document.getElementById('power-value');
  const flightToastEl = document.getElementById('flight-toast');

  // Overlays
  const pauseOverlay = document.getElementById('pause-overlay');
  const pauseLevelLabelEl = document.getElementById('pause-level-label');
  const pauseSoundStateEl = document.getElementById('pause-sound-state');
  const pauseMusicStateEl = document.getElementById('pause-music-state');

  const completeOverlay = document.getElementById('level-complete-overlay');
  const completeHeadingEl = document.getElementById('complete-heading');
  const completeExplanationEl = document.getElementById('complete-explanation');
  const bdBaseEl = document.getElementById('bd-base');
  const bdAttemptsEl = document.getElementById('bd-attempts');
  const bdAccuracyEl = document.getElementById('bd-accuracy');
  const bdTotalEl = document.getElementById('bd-total');
  const btnNextLevel = document.getElementById('btn-next-level');

  const failedOverlay = document.getElementById('level-failed-overlay');
  const failedReasonEl = document.getElementById('failed-reason');

  const victoryOverlay = document.getElementById('game-complete-overlay');
  const finalTotalScoreEl = document.getElementById('final-total-score');
  const finalTotalAttemptsEl = document.getElementById('final-total-attempts');
  const finalLevelsCompletedEl = document.getElementById('final-levels-completed');
  const finalAchievementEl = document.getElementById('final-achievement');

  /* ================= BACKGROUND STARFIELD ================= */
  const bgStars = Array.from({ length: 120 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() * 1.6 + 0.4,
    speed: Math.random() * 0.00018 + 0.00004,
    alpha: Math.random() * 0.65 + 0.25,
    twinkleOffset: Math.random() * Math.PI * 2
  }));

  function resizeBgCanvas() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeBgCanvas);
  resizeBgCanvas();

  function renderBgStarfield(timeSec) {
    const w = bgCanvas.width;
    const h = bgCanvas.height;
    bgCtx.clearRect(0, 0, w, h);

    // Subtle cosmic nebula glow
    const grad = bgCtx.createRadialGradient(w * 0.78, h * 0.22, 20, w * 0.78, h * 0.22, Math.max(w, h) * 0.55);
    grad.addColorStop(0, 'rgba(157, 78, 221, 0.14)');
    grad.addColorStop(0.5, 'rgba(58, 134, 255, 0.06)');
    grad.addColorStop(1, 'rgba(4, 7, 17, 0)');
    bgCtx.fillStyle = grad;
    bgCtx.fillRect(0, 0, w, h);

    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      s.y += s.speed;
      if (s.y > 1) s.y = 0;
      const pulse = 0.65 + 0.35 * Math.sin(timeSec * 1.8 + s.twinkleOffset);
      bgCtx.fillStyle = `rgba(220, 238, 255, ${(s.alpha * pulse).toFixed(3)})`;
      bgCtx.beginPath();
      bgCtx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }

  /* ================= GAME STATE ================= */
  const gameStars = Array.from({ length: 145 }, () => ({
    x: Math.random() * P.CONFIG.WORLD_WIDTH,
    y: Math.random() * P.CONFIG.WORLD_HEIGHT,
    r: Math.random() * 1.7 + 0.5,
    vx: -(Math.random() * 0.12 + 0.03),
    phase: Math.random() * Math.PI * 2,
    tint: Math.random() > 0.82 ? '#9bf6ff' : Math.random() > 0.68 ? '#e0aaff' : '#ffffff'
  }));

  const state = {
    activeScreen: 'main',
    currentLevelIdx: 0,
    level: LEVELS[0],
    mode: 'aiming', // 'aiming' | 'flying' | 'paused' | 'resetting' | 'complete' | 'failed'
    pausedFromMode: 'aiming',
    simTime: 0,
    visualTime: 0,
    flightFrames: 0,
    attemptsRemaining: 8,
    attemptsUsedThisLevel: 0,
    runScoresByLevel: {}, // scores from current campaign/run
    runAttemptsByLevel: {},
    ship: {
      x: 140,
      y: 360,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: P.CONFIG.SHIP_RADIUS
    },
    trail: [],
    particles: [],
    drag: {
      active: false,
      pointerId: null,
      startX: 0,
      startY: 0,
      currX: 0,
      currY: 0,
      launchVec: { valid: false, vx: 0, vy: 0, powerRatio: 0, speed: 0, angle: 0 },
      prediction: null
    },
    resetTimer: null,
    toastTimer: null
  };

  /* ================= SCREEN NAVIGATION & UI SYNC ================= */
  function showScreen(key) {
    const targetKey = screens[key] ? key : 'main';
    Object.keys(screens).forEach((k) => {
      screens[k].classList.toggle('active', k === targetKey);
    });
    state.activeScreen = targetKey;
    if (targetKey === 'main') refreshMenuUI();
    if (targetKey === 'levelSelect') renderLevelSelection();
  }

  function refreshAudioUI() {
    const sLabel = saveData.soundEnabled ? 'On' : 'Off';
    const mLabel = saveData.musicEnabled ? 'On' : 'Off';
    menuSoundStateEl.textContent = sLabel;
    menuMusicStateEl.textContent = mLabel;
    pauseSoundStateEl.textContent = sLabel;
    pauseMusicStateEl.textContent = mLabel;

    hudSoundBtn.classList.toggle('muted', !saveData.soundEnabled);
    hudMusicBtn.classList.toggle('muted', !saveData.musicEnabled);
  }

  function toggleSound() {
    sound.unlock();
    saveData.soundEnabled = !saveData.soundEnabled;
    writeSave(saveData);
    refreshAudioUI();
  }

  function toggleMusic() {
    sound.unlock();
    saveData.musicEnabled = !saveData.musicEnabled;
    writeSave(saveData);
    sound.syncMusic();
    refreshAudioUI();
  }

  function getTotalBestScore() {
    let sum = 0;
    Object.values(saveData.completedLevels).forEach((entry) => {
      sum += entry.bestScore || 0;
    });
    return Math.max(sum, saveData.totalBestScore || 0);
  }

  function refreshMenuUI() {
    const completedCount = Object.keys(saveData.completedLevels).length;
    menuHighScoreEl.textContent = getTotalBestScore().toLocaleString();
    menuLevelsCompletedEl.textContent = `${completedCount} / ${LEVELS.length}`;
    refreshAudioUI();
  }

  function renderLevelSelection() {
    levelCardsGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const unlocked = lvl.id <= saveData.unlockedLevel;
      const record = saveData.completedLevels[lvl.id];
      const completed = Boolean(record);

      const card = document.createElement('div');
      card.className = `level-card${unlocked ? '' : ' locked'}${completed ? ' completed' : ''}`;

      const statusText = completed ? 'Completed ✓' : unlocked ? 'Unlocked' : 'Locked 🔒';
      const statusClass = completed ? 'done' : unlocked ? '' : 'locked';

      card.innerHTML = `
        <div class="level-card-top">
          <span class="diff-badge ${lvl.difficultyClass}">${lvl.difficulty}</span>
          <span class="status-pill ${statusClass}">${statusText}</span>
        </div>
        <h3>${lvl.title}</h3>
        <p>${lvl.description}</p>
        <div class="level-card-meta">
          <span>Best: ${record ? record.bestScore.toLocaleString() : '—'}</span>
          <span>Attempts: ${lvl.maxAttempts}</span>
        </div>
      `;

      const btn = document.createElement('button');
      btn.className = `btn ${unlocked ? 'btn-primary' : 'btn-outline'}`;
      btn.disabled = !unlocked;
      btn.textContent = completed ? 'Replay Level' : unlocked ? 'Launch Level' : 'Complete Previous Level';
      btn.addEventListener('click', () => {
        sound.unlock();
        startLevel(idx);
      });

      card.appendChild(btn);
      levelCardsGrid.appendChild(card);
    });
  }

  /* ================= LEVEL MANAGEMENT ================= */
  function hideAllModals() {
    pauseOverlay.classList.add('hidden');
    completeOverlay.classList.add('hidden');
    failedOverlay.classList.add('hidden');
    victoryOverlay.classList.add('hidden');
  }

  function showToast(text, tone) {
    flightToastEl.textContent = text;
    flightToastEl.className = `flight-toast${tone ? ' ' + tone : ''}`;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      flightToastEl.classList.add('hidden');
    }, 2200);
  }

  function resetShipToStart() {
    const lvl = state.level;
    state.ship.x = lvl.shipStart.x;
    state.ship.y = lvl.shipStart.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(lvl.portal.y - lvl.shipStart.y, lvl.portal.x - lvl.shipStart.x);
    state.trail = [];
    state.flightFrames = 0;
    state.drag.active = false;
    state.drag.launchVec = { valid: false, vx: 0, vy: 0, powerRatio: 0, speed: 0, angle: 0 };
    state.drag.prediction = null;
    updatePowerHUD(0);
  }

  function updatePowerHUD(ratio) {
    const pct = Math.round((ratio || 0) * 100);
    powerFillEl.style.width = `${pct}%`;
    powerValueEl.textContent = `${pct}%`;
  }

  function updateGameplayHUD() {
    const lvl = state.level;
    hudLevelNameEl.textContent = lvl.title;

    // Live cumulative score across run + best score for this level
    const currentRunSum = Object.values(state.runScoresByLevel).reduce((a, b) => a + b, 0);
    hudScoreEl.textContent = currentRunSum.toLocaleString();

    const record = saveData.completedLevels[lvl.id];
    hudBestScoreEl.textContent = record ? record.bestScore.toLocaleString() : '0';
    hudAttemptsEl.textContent = `${state.attemptsRemaining} / ${lvl.maxAttempts}`;
  }

  function startLevel(index) {
    if (state.resetTimer) {
      clearTimeout(state.resetTimer);
      state.resetTimer = null;
    }

    state.currentLevelIdx = index;
    state.level = LEVELS[index];
    state.mode = 'aiming';
    state.simTime = 0;
    state.attemptsRemaining = state.level.maxAttempts;
    state.attemptsUsedThisLevel = 0;
    state.particles = [];

    hideAllModals();
    flightToastEl.classList.add('hidden');
    resetShipToStart();
    updateGameplayHUD();
    refreshAudioUI();
    showScreen('game');
    showToast(`Aim and drag backward to launch!`, '');
  }

  function restartCurrentLevel() {
    startLevel(state.currentLevelIdx);
  }

  function togglePause() {
    if (state.activeScreen !== 'game') return;
    if (state.mode === 'complete' || state.mode === 'failed') return;

    if (state.mode === 'paused') {
      pauseOverlay.classList.add('hidden');
      state.mode = state.pausedFromMode;
    } else {
      state.pausedFromMode = state.mode === 'resetting' ? 'aiming' : state.mode;
      if (state.mode === 'resetting') {
        if (state.resetTimer) clearTimeout(state.resetTimer);
        resetShipToStart();
      }
      state.mode = 'paused';
      state.drag.active = false;
      pauseLevelLabelEl.textContent = state.level.title;
      refreshAudioUI();
      pauseOverlay.classList.remove('hidden');
    }
  }

  /* ================= COLLISION / WIN / LOSS HANDLERS ================= */
  function spawnBurst(x, y, color, count, speedScale) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (Math.random() * 3.2 + 0.7) * (speedScale || 1);
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1.0,
        decay: Math.random() * 0.025 + 0.018,
        size: Math.random() * 3 + 1.5,
        color
      });
    }
  }

  function handleCollision(hit) {
    if (hit.status === 'portal') {
      handleLevelWin();
      return;
    }

    state.mode = 'resetting';
    state.attemptsRemaining = Math.max(0, state.attemptsRemaining - 1);
    updateGameplayHUD();

    if (hit.status === 'blackhole') {
      sound.playBlackHoleCapture();
      spawnBurst(state.ship.x, state.ship.y, '#ff3366', 36, 1.3);
      spawnBurst(state.ship.x, state.ship.y, '#9d4edd', 24, 0.9);
    } else {
      sound.playCrash();
      spawnBurst(state.ship.x, state.ship.y, '#ff9f1c', 30, 1.2);
      spawnBurst(state.ship.x, state.ship.y, '#ff3366', 18, 0.8);
    }

    if (state.attemptsRemaining <= 0) {
      showToast(hit.reason, 'danger');
      state.resetTimer = setTimeout(() => {
        state.mode = 'failed';
        failedReasonEl.textContent = `${hit.reason} Out of attempts in ${state.level.title}.`;
        failedOverlay.classList.remove('hidden');
      }, 950);
    } else {
      showToast(`${hit.reason} (${state.attemptsRemaining} left)`, 'danger');
      state.resetTimer = setTimeout(() => {
        resetShipToStart();
        state.mode = 'aiming';
      }, 950);
    }
  }

  function handleLevelWin() {
    state.mode = 'complete';
    sound.playPortalEntry();
    setTimeout(() => sound.playLevelComplete(), 220);

    const portal = state.level.portal;
    spawnBurst(portal.x, portal.y, '#00f0ff', 42, 1.4);
    spawnBurst(portal.x, portal.y, '#06d6a0', 28, 1.1);

    const lvl = state.level;
    const baseScore = lvl.baseScore;
    const attemptsBonus = state.attemptsRemaining * lvl.attemptBonus;

    // Accuracy & navigation bonus: clean direct flights with fewer frames & closer portal entry
    const portalDist = Math.hypot(state.ship.x - portal.x, state.ship.y - portal.y);
    const centerAccuracy = Math.max(0, 1 - portalDist / (portal.radius + 15));
    const efficiency = Math.max(0, 1 - Math.max(0, state.flightFrames - 90) / 260);
    const accuracyBonus = Math.round(180 * centerAccuracy + 220 * efficiency);
    const levelTotal = baseScore + attemptsBonus + accuracyBonus;

    state.runScoresByLevel[lvl.id] = levelTotal;
    state.runAttemptsByLevel[lvl.id] = state.attemptsUsedThisLevel;

    // Persist progress & high score
    const prev = saveData.completedLevels[lvl.id];
    if (!prev || levelTotal > prev.bestScore) {
      saveData.completedLevels[lvl.id] = {
        bestScore: levelTotal,
        bestAttemptsUsed: state.attemptsUsedThisLevel
      };
    } else if (state.attemptsUsedThisLevel < prev.bestAttemptsUsed) {
      prev.bestAttemptsUsed = state.attemptsUsedThisLevel;
    }

    if (lvl.id >= saveData.unlockedLevel && lvl.id < LEVELS.length) {
      saveData.unlockedLevel = lvl.id + 1;
    }

    const totalCompletedBest = Object.values(saveData.completedLevels).reduce(
      (sum, entry) => sum + (entry.bestScore || 0),
      0
    );
    saveData.totalBestScore = Math.max(saveData.totalBestScore || 0, totalCompletedBest);
    writeSave(saveData);
    updateGameplayHUD();

    // Populate Level Complete Modal
    completeHeadingEl.textContent = lvl.completionTitle;
    completeExplanationEl.textContent = lvl.completionExplanation;
    bdBaseEl.textContent = `+${baseScore.toLocaleString()}`;
    bdAttemptsEl.textContent = `+${attemptsBonus.toLocaleString()}`;
    bdAccuracyEl.textContent = `+${accuracyBonus.toLocaleString()}`;
    bdTotalEl.textContent = levelTotal.toLocaleString();

    const isLastLevel = state.currentLevelIdx === LEVELS.length - 1;
    btnNextLevel.textContent = isLastLevel ? 'View Final Results ★' : 'Next Level →';

    setTimeout(() => {
      completeOverlay.classList.remove('hidden');
    }, 520);
  }

  function showFinalVictoryScreen() {
    completeOverlay.classList.add('hidden');

    let totalScore = 0;
    let totalAttempts = 0;
    LEVELS.forEach((lvl) => {
      if (state.runScoresByLevel[lvl.id] !== undefined) {
        totalScore += state.runScoresByLevel[lvl.id];
        totalAttempts += state.runAttemptsByLevel[lvl.id] || 1;
      } else if (saveData.completedLevels[lvl.id]) {
        totalScore += saveData.completedLevels[lvl.id].bestScore;
        totalAttempts += saveData.completedLevels[lvl.id].bestAttemptsUsed || 1;
      }
    });

    let achievement = 'Orbital Explorer';
    if (totalScore >= 6800) achievement = 'Grand Master of Astrophysics';
    else if (totalScore >= 5800) achievement = 'Elite Gravity Commander';
    else if (totalScore >= 4800) achievement = 'Starlight Navigator';

    finalTotalScoreEl.textContent = totalScore.toLocaleString();
    finalTotalAttemptsEl.textContent = String(totalAttempts);
    finalLevelsCompletedEl.textContent = `${Object.keys(saveData.completedLevels).length} / ${LEVELS.length}`;
    finalAchievementEl.textContent = achievement;

    victoryOverlay.classList.remove('hidden');
  }

  /* ================= POINTER / TOUCH AIMING ================= */
  function clientToWorld(clientX, clientY) {
    const rect = gameCanvas.getBoundingClientRect();
    const scaleX = P.CONFIG.WORLD_WIDTH / rect.width;
    const scaleY = P.CONFIG.WORLD_HEIGHT / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  function updateAimFromPointer(worldX, worldY) {
    state.drag.currX = worldX;
    state.drag.currY = worldY;

    // Slingshot pull-back vector: start -> current means launch goes opposite direction
    const pullDx = state.drag.startX - worldX;
    const pullDy = state.drag.startY - worldY;
    const launchVec = P.computeLaunchVector(pullDx, pullDy);
    state.drag.launchVec = launchVec;

    if (launchVec.valid) {
      state.ship.angle = launchVec.angle;
      updatePowerHUD(launchVec.powerRatio);
      state.drag.prediction = P.predictTrajectory(
        state.ship.x,
        state.ship.y,
        launchVec.vx,
        launchVec.vy,
        state.level.bodies,
        state.level.obstacles,
        state.level.portal,
        state.simTime,
        state.level.predictionFrames,
        3
      );
    } else {
      updatePowerHUD(0);
      state.drag.prediction = null;
    }
  }

  gameCanvas.addEventListener('pointerdown', (e) => {
    sound.unlock();
    if (e.button === 2) {
      // Right-click cancels aim
      state.drag.active = false;
      state.drag.prediction = null;
      updatePowerHUD(0);
      return;
    }
    if (state.activeScreen !== 'game' || state.mode !== 'aiming') return;

    const pt = clientToWorld(e.clientX, e.clientY);
    state.drag.active = true;
    state.drag.pointerId = e.pointerId;
    state.drag.startX = pt.x;
    state.drag.startY = pt.y;
    state.drag.currX = pt.x;
    state.drag.currY = pt.y;
    state.drag.launchVec = { valid: false, vx: 0, vy: 0, powerRatio: 0, speed: 0, angle: 0 };
    state.drag.prediction = null;

    if (gameCanvas.setPointerCapture) {
      try {
        gameCanvas.setPointerCapture(e.pointerId);
      } catch (_) {}
    }
  });

  gameCanvas.addEventListener('pointermove', (e) => {
    if (!state.drag.active || e.pointerId !== state.drag.pointerId) return;
    if (state.mode !== 'aiming') return;
    const pt = clientToWorld(e.clientX, e.clientY);
    updateAimFromPointer(pt.x, pt.y);
  });

  function finishPointerDrag(e) {
    if (!state.drag.active || e.pointerId !== state.drag.pointerId) return;
    state.drag.active = false;

    const vec = state.drag.launchVec;
    if (state.mode === 'aiming' && vec && vec.valid) {
      state.ship.vx = vec.vx;
      state.ship.vy = vec.vy;
      state.ship.angle = vec.angle;
      state.attemptsUsedThisLevel += 1;
      state.mode = 'flying';
      state.flightFrames = 0;
      state.trail = [{ x: state.ship.x, y: state.ship.y }];
      state.drag.prediction = null;
      sound.playLaunch();
      spawnBurst(
        state.ship.x - Math.cos(vec.angle) * 14,
        state.ship.y - Math.sin(vec.angle) * 14,
        '#00f0ff',
        14,
        0.7
      );
    } else {
      updatePowerHUD(0);
      state.drag.prediction = null;
    }
  }

  gameCanvas.addEventListener('pointerup', finishPointerDrag);
  gameCanvas.addEventListener('pointercancel', (e) => {
    if (e.pointerId === state.drag.pointerId) {
      state.drag.active = false;
      state.drag.prediction = null;
      updatePowerHUD(0);
    }
  });
  gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ================= KEYBOARD SHORTCUTS ================= */
  window.addEventListener('keydown', (e) => {
    if (state.activeScreen !== 'game') {
      if (e.key === 'Escape' && state.activeScreen !== 'main') {
        showScreen('main');
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      togglePause();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      restartCurrentLevel();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (state.drag.active) {
        state.drag.active = false;
        state.drag.prediction = null;
        updatePowerHUD(0);
      } else {
        togglePause();
      }
    }
  });

  /* ================= BUTTON WIRING ================= */
  document.getElementById('btn-play').addEventListener('click', () => {
    sound.unlock();
    const targetIdx = Math.min(saveData.unlockedLevel - 1, LEVELS.length - 1);
    state.runScoresByLevel = {};
    state.runAttemptsByLevel = {};
    startLevel(targetIdx);
  });

  document.getElementById('btn-how-to-play').addEventListener('click', () => {
    sound.unlock();
    showScreen('howToPlay');
  });

  document.getElementById('btn-physics').addEventListener('click', () => {
    sound.unlock();
    showScreen('physics');
  });

  document.getElementById('btn-level-select').addEventListener('click', () => {
    sound.unlock();
    showScreen('levelSelect');
  });

  document.getElementById('btn-sound-toggle').addEventListener('click', toggleSound);
  document.getElementById('btn-music-toggle').addEventListener('click', toggleMusic);
  hudSoundBtn.addEventListener('click', toggleSound);
  hudMusicBtn.addEventListener('click', toggleMusic);
  document.getElementById('btn-pause-sound').addEventListener('click', toggleSound);
  document.getElementById('btn-pause-music').addEventListener('click', toggleMusic);

  document.querySelectorAll('.btn-back').forEach((btn) => {
    btn.addEventListener('click', () => showScreen(btn.dataset.target || 'main'));
  });

  // Gameplay HUD & modal buttons
  document.getElementById('btn-hud-restart').addEventListener('click', restartCurrentLevel);
  document.getElementById('btn-hud-pause').addEventListener('click', togglePause);
  document.getElementById('btn-hud-menu').addEventListener('click', () => showScreen('main'));

  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-pause-restart').addEventListener('click', restartCurrentLevel);
  document.getElementById('btn-pause-levels').addEventListener('click', () => {
    hideAllModals();
    showScreen('levelSelect');
  });
  document.getElementById('btn-pause-menu').addEventListener('click', () => {
    hideAllModals();
    showScreen('main');
  });

  btnNextLevel.addEventListener('click', () => {
    if (state.currentLevelIdx < LEVELS.length - 1) {
      startLevel(state.currentLevelIdx + 1);
    } else {
      showFinalVictoryScreen();
    }
  });
  document.getElementById('btn-complete-replay').addEventListener('click', restartCurrentLevel);
  document.getElementById('btn-complete-menu').addEventListener('click', () => {
    hideAllModals();
    showScreen('main');
  });

  document.getElementById('btn-failed-retry').addEventListener('click', restartCurrentLevel);
  document.getElementById('btn-failed-menu').addEventListener('click', () => {
    hideAllModals();
    showScreen('main');
  });

  document.getElementById('btn-play-again').addEventListener('click', () => {
    state.runScoresByLevel = {};
    state.runAttemptsByLevel = {};
    startLevel(0);
  });
  document.getElementById('btn-victory-menu').addEventListener('click', () => {
    hideAllModals();
    showScreen('main');
  });

  /* ================= CANVAS RENDERING HELPERS ================= */
  function drawSpaceBackground() {
    const W = P.CONFIG.WORLD_WIDTH;
    const H = P.CONFIG.WORLD_HEIGHT;

    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, 50, W * 0.5, H * 0.5, 820);
    bgGrad.addColorStop(0, '#0c1638');
    bgGrad.addColorStop(0.55, '#060a1d');
    bgGrad.addColorStop(1, '#02040b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle galaxy nebulae patches
    const neb1 = ctx.createRadialGradient(240, 160, 10, 240, 160, 250);
    neb1.addColorStop(0, 'rgba(157, 78, 221, 0.14)');
    neb1.addColorStop(1, 'rgba(157, 78, 221, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, W, H);

    const neb2 = ctx.createRadialGradient(960, 540, 10, 960, 540, 290);
    neb2.addColorStop(0, 'rgba(0, 240, 255, 0.1)');
    neb2.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, W, H);

    // Subtle coordinate grid lines for scientific feel
    ctx.strokeStyle = 'rgba(58, 134, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let gx = 100; gx < W; gx += 100) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (let gy = 100; gy < H; gy += 100) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }

    // Animated stars
    for (let i = 0; i < gameStars.length; i++) {
      const s = gameStars[i];
      if (state.mode !== 'paused') {
        s.x += s.vx;
        if (s.x < 0) s.x = W;
      }
      const alpha = 0.45 + 0.5 * Math.sin(state.visualTime * 2.1 + s.phase);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawGravityField(body) {
    const fieldR = body.fieldRadius || 200;
    const isBH = body.type === 'blackhole';
    const ringColor = isBH ? '255, 51, 102' : '0, 240, 255';

    // Concentric pulsing gravitational field rings
    for (let k = 1; k <= 3; k++) {
      const phase = ((state.visualTime * 0.45 + k / 3) % 1);
      const r = body.radius + (fieldR - body.radius) * (1 - phase);
      const alpha = Math.sin(phase * Math.PI) * (isBH ? 0.28 : 0.18);
      ctx.strokeStyle = `rgba(${ringColor}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(body.x, body.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Visual gravitational force arrows around planet / black hole pointing inward
    const arrowCount = isBH ? 10 : 8;
    const arrowOuterR = body.radius + (fieldR - body.radius) * 0.56;
    const strengthScale = Math.min(1.4, Math.max(0.7, body.mass / 6000));
    const arrowLen = 18 * strengthScale;

    for (let i = 0; i < arrowCount; i++) {
      const theta = (i / arrowCount) * Math.PI * 2 + state.visualTime * (isBH ? 0.28 : 0.12);
      const pulseOffset = Math.sin(state.visualTime * 3 + i) * 4;
      const rStart = arrowOuterR + pulseOffset;
      const rEnd = rStart - arrowLen;

      const x1 = body.x + Math.cos(theta) * rStart;
      const y1 = body.y + Math.sin(theta) * rStart;
      const x2 = body.x + Math.cos(theta) * rEnd;
      const y2 = body.y + Math.sin(theta) * rEnd;

      ctx.strokeStyle = isBH ? 'rgba(255, 80, 130, 0.55)' : 'rgba(114, 239, 221, 0.5)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Inward arrowhead
      const headAngle = theta + Math.PI;
      ctx.fillStyle = isBH ? 'rgba(255, 80, 130, 0.72)' : 'rgba(114, 239, 221, 0.7)';
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(headAngle - 0.45) * 6, y2 - Math.sin(headAngle - 0.45) * 6);
      ctx.lineTo(x2 - Math.cos(headAngle + 0.45) * 6, y2 - Math.sin(headAngle + 0.45) * 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPlanet(body) {
    drawGravityField(body);

    // Outer atmospheric halo
    const halo = ctx.createRadialGradient(body.x, body.y, body.radius * 0.8, body.x, body.y, body.radius * 1.65);
    halo.addColorStop(0, body.glowColor || 'rgba(0, 240, 255, 0.35)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Planet sphere with clipped rotating bands
    ctx.save();
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
    ctx.clip();

    const sphereGrad = ctx.createRadialGradient(
      body.x - body.radius * 0.35,
      body.y - body.radius * 0.35,
      body.radius * 0.12,
      body.x,
      body.y,
      body.radius * 1.15
    );
    sphereGrad.addColorStop(0, body.colorCore);
    sphereGrad.addColorStop(0.55, body.colorMid);
    sphereGrad.addColorStop(1, body.colorEdge);
    ctx.fillStyle = sphereGrad;
    ctx.fillRect(body.x - body.radius, body.y - body.radius, body.radius * 2, body.radius * 2);

    // Rotating atmospheric stripes
    const rot = state.visualTime * (body.rotationSpeed || 0.005) * 60;
    ctx.translate(body.x, body.y);
    ctx.rotate(rot * 0.15);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
    for (let band = -2; band <= 2; band++) {
      const offsetY = ((band * 16 + rot * 6) % (body.radius * 2)) - body.radius;
      ctx.fillRect(-body.radius, offsetY, body.radius * 2, 5);
    }
    ctx.restore();

    // Crisp rim
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Label showing mass hint
    ctx.fillStyle = 'rgba(226, 236, 255, 0.8)';
    ctx.font = '600 11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(body.name, body.x, body.y + body.radius + 16);
  }

  function drawBlackHole(bh) {
    drawGravityField(bh);

    const dangerR = bh.dangerRadius || 74;

    // Danger zone crimson pulse fill & dashed ring
    const dzGrad = ctx.createRadialGradient(bh.x, bh.y, bh.radius, bh.x, bh.y, dangerR);
    dzGrad.addColorStop(0, 'rgba(157, 78, 221, 0.42)');
    dzGrad.addColorStop(0.6, 'rgba(255, 51, 102, 0.18)');
    dzGrad.addColorStop(1, 'rgba(255, 51, 102, 0.04)');
    ctx.fillStyle = dzGrad;
    ctx.beginPath();
    ctx.arc(bh.x, bh.y, dangerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(bh.x, bh.y);
    ctx.rotate(-state.visualTime * 0.65);
    ctx.strokeStyle = 'rgba(255, 51, 102, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, dangerR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Swirling accretion disk arcs
    for (let ring = 0; ring < 3; ring++) {
      ctx.save();
      ctx.translate(bh.x, bh.y);
      ctx.rotate(state.visualTime * (1.4 - ring * 0.3) + ring * 1.1);
      ctx.strokeStyle = ring === 0 ? '#ff6b9d' : ring === 1 ? '#9d4edd' : '#00f0ff';
      ctx.lineWidth = 3 - ring * 0.5;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 0, bh.radius + 10 + ring * 8, 0, Math.PI * 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, bh.radius + 10 + ring * 8, Math.PI * 1.5, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // Singularity core
    ctx.fillStyle = '#010104';
    ctx.beginPath();
    ctx.arc(bh.x, bh.y, bh.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ff3366';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bh.x, bh.y, bh.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ff8fab';
    ctx.font = '700 11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DANGER ZONE', bh.x, bh.y + dangerR + 16);
  }

  function drawObstacles(obstacles) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];

      // Draw faint patrol/orbit path hint so moving hazards are readable
      if (obs.motion === 'orbit') {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.16)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(obs.cx, obs.cy, obs.orbitRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (obs.motion === 'patrol') {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.18)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(obs.cx - obs.dx, obs.cy - obs.dy);
        ctx.lineTo(obs.cx + obs.dx, obs.cy + obs.dy);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const pos = P.getObstaclePositionAt(obs, state.simTime);
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(state.visualTime * (0.6 + i * 0.2));

      // Faceted asteroid polygon
      const r = obs.radius;
      const sides = 7;
      ctx.beginPath();
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        const jag = s % 2 === 0 ? 1.05 : 0.82;
        const px = Math.cos(a) * r * jag;
        const py = Math.sin(a) * r * jag;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const rockGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
      rockGrad.addColorStop(0, '#adb5bd');
      rockGrad.addColorStop(0.6, '#495057');
      rockGrad.addColorStop(1, '#212529');
      ctx.fillStyle = rockGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPortal(portal) {
    const t = state.visualTime;

    // Outer glow
    const glow = ctx.createRadialGradient(portal.x, portal.y, 4, portal.x, portal.y, portal.radius * 2.1);
    glow.addColorStop(0, 'rgba(6, 214, 160, 0.65)');
    glow.addColorStop(0.5, 'rgba(0, 240, 255, 0.25)');
    glow.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(portal.x, portal.y, portal.radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Counter-rotating vortex rings
    for (let ring = 0; ring < 2; ring++) {
      ctx.save();
      ctx.translate(portal.x, portal.y);
      ctx.rotate(ring === 0 ? t * 1.9 : -t * 2.4);
      ctx.strokeStyle = ring === 0 ? '#00f0ff' : '#06d6a0';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, portal.radius - ring * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Core
    ctx.fillStyle = '#e0fbfc';
    ctx.beginPath();
    ctx.arc(portal.x, portal.y, 7 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#72efdd';
    ctx.font = '700 11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PORTAL', portal.x, portal.y + portal.radius + 17);
  }

  function drawTrajectoryPrediction() {
    const pred = state.drag.prediction;
    if (!pred || !pred.points || pred.points.length < 2) return;

    const pts = pred.points;
    for (let i = 1; i < pts.length; i++) {
      const progress = i / pts.length;
      const alpha = Math.max(0.12, 1 - progress * 0.85);
      ctx.fillStyle =
        pred.outcome === 'portal'
          ? `rgba(6, 214, 160, ${alpha.toFixed(2)})`
          : `rgba(0, 240, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const last = pts[pts.length - 1];
    if (pred.outcome === 'planet' || pred.outcome === 'blackhole' || pred.outcome === 'asteroid') {
      ctx.strokeStyle = '#ff3366';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(last.x - 6, last.y - 6);
      ctx.lineTo(last.x + 6, last.y + 6);
      ctx.moveTo(last.x + 6, last.y - 6);
      ctx.lineTo(last.x - 6, last.y + 6);
      ctx.stroke();
    } else if (pred.outcome === 'portal') {
      ctx.strokeStyle = '#06d6a0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(last.x, last.y, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawAimIndicators() {
    if (!state.drag.active || state.mode !== 'aiming') return;

    const vec = state.drag.launchVec;
    // Draw subtle pull-back tether from drag start to current cursor
    ctx.strokeStyle = 'rgba(158, 176, 214, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(state.drag.startX, state.drag.startY);
    ctx.lineTo(state.drag.currX, state.drag.currY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!vec || !vec.valid) return;

    const sx = state.ship.x;
    const sy = state.ship.y;
    const arrowLen = 36 + vec.powerRatio * 74;
    const ex = sx + Math.cos(vec.angle) * arrowLen;
    const ey = sy + Math.sin(vec.angle) * arrowLen;

    // Power ring around ship
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * vec.powerRatio);
    ctx.stroke();

    // Launch direction arrow
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(vec.angle - 0.42) * 11, ey - Math.sin(vec.angle - 0.42) * 11);
    ctx.lineTo(ex - Math.cos(vec.angle + 0.42) * 11, ey - Math.sin(vec.angle + 0.42) * 11);
    ctx.closePath();
    ctx.fill();
  }

  function drawShipAndNetForce() {
    if (state.mode === 'resetting' || state.mode === 'failed') return;

    // Flight trail
    if (state.trail.length > 1) {
      for (let i = 1; i < state.trail.length; i++) {
        const a = (i / state.trail.length) * 0.55;
        ctx.strokeStyle = `rgba(0, 240, 255, ${a.toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(state.trail[i - 1].x, state.trail[i - 1].y);
        ctx.lineTo(state.trail[i].x, state.trail[i].y);
        ctx.stroke();
      }
    }

    // Combined gravitational force vector acting on the ship right now
    if (state.mode === 'flying' || state.mode === 'aiming') {
      const grav = P.computeGravitationalAcceleration(state.ship.x, state.ship.y, state.level.bodies);
      const netMag = Math.hypot(grav.ax, grav.ay);
      if (netMag > 0.005) {
        const vecLen = Math.min(72, Math.max(16, netMag * 280));
        const gx = state.ship.x + (grav.ax / netMag) * vecLen;
        const gy = state.ship.y + (grav.ay / netMag) * vecLen;
        const gAng = Math.atan2(grav.ay, grav.ax);

        ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(state.ship.x, state.ship.y);
        ctx.lineTo(gx, gy);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - Math.cos(gAng - 0.45) * 7, gy - Math.sin(gAng - 0.45) * 7);
        ctx.lineTo(gx - Math.cos(gAng + 0.45) * 7, gy - Math.sin(gAng + 0.45) * 7);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Spaceship body
    ctx.save();
    ctx.translate(state.ship.x, state.ship.y);
    ctx.rotate(state.ship.angle);

    // Thruster flame when flying
    if (state.mode === 'flying') {
      const flameLen = 12 + Math.random() * 8;
      const flameGrad = ctx.createLinearGradient(-10, 0, -10 - flameLen, 0);
      flameGrad.addColorStop(0, '#ffffff');
      flameGrad.addColorStop(0.4, '#00f0ff');
      flameGrad.addColorStop(1, 'rgba(157, 78, 221, 0)');
      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(-10 - flameLen, 0);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
    }

    // Hull shadow/glow
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 12;

    // Main delta hull
    ctx.fillStyle = '#e2efff';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-11, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-11, 10);
    ctx.closePath();
    ctx.fill();

    // Accent wings
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#3a86ff';
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-5, -2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-10, 9);
    ctx.lineTo(-5, 2);
    ctx.closePath();
    ctx.fill();

    // Cockpit visor
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.ellipse(4, 0, 5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function updateAndDrawParticles() {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      if (state.mode !== 'paused') {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life -= pt.decay;
      }
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawLegendOverlay() {
    ctx.fillStyle = 'rgba(180, 200, 235, 0.72)';
    ctx.font = '500 11px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Gold Arrow = Net Gravitational Pull   |   Blue Arrows = Field Direction', 16, P.CONFIG.WORLD_HEIGHT - 14);
  }

  /* ================= MAIN LOOP ================= */
  let lastTimestamp = performance.now();
  let physicsAccumulator = 0;
  const FIXED_FRAME_SEC = 1 / 60;

  function stepAimingFrame() {
    state.simTime += P.CONFIG.SUBSTEPS * P.CONFIG.STEP_DT;
    if (state.drag.active && state.drag.launchVec.valid && state.level.obstacles.length > 0) {
      state.drag.prediction = P.predictTrajectory(
        state.ship.x,
        state.ship.y,
        state.drag.launchVec.vx,
        state.drag.launchVec.vy,
        state.level.bodies,
        state.level.obstacles,
        state.level.portal,
        state.simTime,
        state.level.predictionFrames,
        3
      );
    }
  }

  function stepFlyingFrame() {
    if (state.mode !== 'flying') return;
    state.flightFrames += 1;

    for (let s = 0; s < P.CONFIG.SUBSTEPS; s++) {
      P.stepShipState(state.ship, state.level.bodies, P.CONFIG.STEP_DT);
      state.simTime += P.CONFIG.STEP_DT;

      const hit = P.checkCollisions(
        state.ship,
        state.level.bodies,
        state.level.obstacles,
        state.level.portal,
        state.simTime
      );
      if (hit.status !== 'flying') {
        handleCollision(hit);
        return;
      }
    }

    state.ship.angle = Math.atan2(state.ship.vy, state.ship.vx);
    state.trail.push({ x: state.ship.x, y: state.ship.y });
    if (state.trail.length > 110) state.trail.shift();
  }

  function tick(now) {
    const rawDtSec = Math.min(0.05, (now - lastTimestamp) / 1000);
    lastTimestamp = now;

    if (state.activeScreen !== 'game') {
      physicsAccumulator = 0;
      renderBgStarfield(now / 1000);
    } else {
      if (state.mode !== 'paused') {
        state.visualTime += rawDtSec;
        physicsAccumulator += rawDtSec;
      }

      while (physicsAccumulator >= FIXED_FRAME_SEC) {
        physicsAccumulator -= FIXED_FRAME_SEC;
        if (state.mode === 'aiming') {
          stepAimingFrame();
        } else if (state.mode === 'flying') {
          stepFlyingFrame();
        }
      }

      // Render gameplay frame
      drawSpaceBackground();
      drawPortal(state.level.portal);

      for (let i = 0; i < state.level.bodies.length; i++) {
        const body = state.level.bodies[i];
        if (body.type === 'blackhole') drawBlackHole(body);
        else drawPlanet(body);
      }

      drawObstacles(state.level.obstacles);
      drawTrajectoryPrediction();
      drawAimIndicators();
      drawShipAndNetForce();
      updateAndDrawParticles();
      drawLegendOverlay();
    }

    requestAnimationFrame(tick);
  }

  /* ================= INITIALIZE ================= */
  refreshMenuUI();
  requestAnimationFrame(tick);
})();
