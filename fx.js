/**
 * Aether Chess — Visual Effects (Canvas 2D), Web Audio SFX & Custom SVG Pieces
 */
(function (global) {
  'use strict';

  // High-craft Staunton Luxe SVG Pieces (using inline gradients & clean strokes)
  function getPieceSVG(code) {
    if (!code) return '';
    const isWhite = code[0] === 'w';
    const type = code[1];

    const fillMain = isWhite ? 'url(#wGrad)' : 'url(#bGrad)';
    const strokeMain = isWhite ? '#3b2d1f' : '#d6c7b2';
    const detailStroke = isWhite ? '#6a5239' : '#968776';
    const accent = isWhite ? '#fffdf8' : '#3a3e4d';

    const defs = isWhite
      ? `<defs>
          <linearGradient id="wGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fffcf5"/>
            <stop offset="55%" stop-color="#f2e4cc"/>
            <stop offset="100%" stop-color="#cfb48b"/>
          </linearGradient>
        </defs>`
      : `<defs>
          <linearGradient id="bGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#454b5e"/>
            <stop offset="50%" stop-color="#232631"/>
            <stop offset="100%" stop-color="#111218"/>
          </linearGradient>
        </defs>`;

    const shapes = {
      P: `
        <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
          fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M16.5 36.5h12" stroke="${detailStroke}" stroke-width="1.3" stroke-linecap="round" opacity="0.65"/>
      `,
      R: `
        <g fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
          <path d="M34 14l-3 3H14l-3-3"/>
          <path d="M31 17v12.5H14V17"/>
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
          <path d="M11 14h23" fill="none" stroke="${detailStroke}" stroke-width="1.3"/>
        </g>
      `,
      N: `
        <g fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/>
          <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/>
          <circle cx="15" cy="15.5" r="1.2" fill="${strokeMain}" stroke="none"/>
          <path d="M29.5 15.5c2 3 3.2 8.5 3.2 18.5" fill="none" stroke="${accent}" stroke-width="1.2" opacity="0.5"/>
        </g>
      `,
      B: `
        <g fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
          <circle cx="22.5" cy="8" r="2.5"/>
          <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="${detailStroke}" stroke-width="1.35"/>
        </g>
      `,
      Q: `
        <g fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="6" cy="12" r="2.5"/>
          <circle cx="14" cy="9" r="2.5"/>
          <circle cx="22.5" cy="8" r="2.5"/>
          <circle cx="31" cy="9" r="2.5"/>
          <circle cx="39" cy="12" r="2.5"/>
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
          <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="${detailStroke}" stroke-width="1.3"/>
        </g>
      `,
      K: `
        <g fill="${fillMain}" stroke="${strokeMain}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22.5 11.63V6M20 8h5" fill="none" stroke="${strokeMain}" stroke-width="1.8"/>
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
          <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="${detailStroke}" stroke-width="1.3"/>
        </g>
      `
    };

    return `<svg viewBox="0 0 45 45" class="piece-svg" aria-hidden="true">${defs}${shapes[type] || ''}</svg>`;
  }

  /**
   * Synthesized Web Audio SFX Engine
   */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, dur, type = 'sine', gainVal = 0.14, delay = 0, endFreq = null) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(gainVal, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    noiseBurst(dur, filterFreq, gainVal = 0.12, delay = 0) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const bufferSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, t);
      filter.Q.setValueAtTime(1.5, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainVal, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
    }

    playMove() {
      this.noiseBurst(0.055, 700, 0.14);
      this.tone(185, 0.075, 'triangle', 0.16, 0, 95);
    }

    playCapture() {
      this.noiseBurst(0.09, 1450, 0.22);
      this.tone(240, 0.11, 'sawtooth', 0.12, 0, 72);
      this.tone(520, 0.09, 'sine', 0.09, 0.015, 220);
    }

    playCastle() {
      this.playMove();
      setTimeout(() => {
        this.noiseBurst(0.05, 850, 0.12);
        this.tone(240, 0.08, 'triangle', 0.14, 0, 120);
      }, 95);
    }

    playCheck() {
      this.tone(660, 0.22, 'triangle', 0.14, 0);
      this.tone(990, 0.26, 'sine', 0.11, 0.03);
    }

    playPromote() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.tone(f, 0.22, 'triangle', 0.11, idx * 0.055);
      });
    }

    playGameOver(isVictory = true) {
      const notes = isVictory
        ? [392.0, 493.88, 587.33, 783.99]
        : [392.0, 349.23, 311.13, 261.63];
      notes.forEach((f, idx) => {
        this.tone(f, 0.35, 'triangle', 0.13, idx * 0.09);
      });
    }

    playTick() {
      this.tone(880, 0.03, 'sine', 0.05, 0);
    }

    playEmote() {
      this.tone(620, 0.09, 'sine', 0.08, 0, 920);
    }
  }

  /**
   * 60fps Canvas 2D Visual Effects Layer
   */
  class VFXEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.rings = [];
      this.trails = [];
      this.beams = [];
      this.popTexts = [];
      this.intensity = 'cinematic'; // 'cinematic' | 'balanced' | 'minimal'
      this.rafId = null;
      this.lastTime = 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.resize();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = rect.width;
      this.height = rect.height;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    ensureLoop() {
      if (this.rafId) return;
      this.lastTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;
        this.updateAndRender(dt);
        if (
          this.particles.length ||
          this.rings.length ||
          this.trails.length ||
          this.beams.length ||
          this.popTexts.length
        ) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }

    emitTrail(x1, y1, x2, y2, color = '#f6c46b', duration = 0.34) {
      if (this.intensity === 'minimal') return;
      this.trails.push({
        x1, y1, x2, y2, color,
        age: 0,
        duration,
        progress: 0
      });

      const steps = this.intensity === 'cinematic' ? 14 : 7;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t + (Math.random() - 0.5) * 8;
        const py = y1 + (y2 - y1) * t + (Math.random() - 0.5) * 8;
        this.particles.push({
          x: px,
          y: py,
          vx: (Math.random() - 0.5) * 28,
          vy: (Math.random() - 0.5) * 28 - 8,
          size: 1.5 + Math.random() * 2.5,
          color,
          alpha: 0.75,
          age: -t * 0.12, // staggered spawn
          life: 0.36 + Math.random() * 0.18,
          gravity: 10,
          glow: true
        });
      }
      this.ensureLoop();
    }

    emitMoveBurst(x, y, color = '#f6c46b') {
      this.rings.push({
        x, y,
        r: 6,
        maxR: this.width / 8 * 0.72,
        color,
        lineWidth: 2.5,
        age: 0,
        life: 0.36
      });

      if (this.intensity !== 'minimal') {
        const count = this.intensity === 'cinematic' ? 12 : 6;
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + Math.random() * 0.35;
          const spd = 45 + Math.random() * 75;
          this.particles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 1.8 + Math.random() * 2.2,
            color,
            alpha: 0.9,
            age: 0,
            life: 0.38 + Math.random() * 0.2,
            gravity: 35,
            glow: true
          });
        }
      }
      this.ensureLoop();
    }

    emitCaptureBurst(x, y, capturedValue = 1, isWhiteCapturer = true) {
      const primary = isWhiteCapturer ? '#ffcf6e' : '#6be3ff';
      const secondary = '#ff5c7a';

      this.rings.push({
        x, y,
        r: 8,
        maxR: (this.width / 8) * 1.18,
        color: secondary,
        lineWidth: 3.5,
        age: 0,
        life: 0.45
      });

      if (this.intensity !== 'minimal') {
        this.rings.push({
          x, y,
          r: 4,
          maxR: (this.width / 8) * 0.85,
          color: primary,
          lineWidth: 2.5,
          age: -0.05,
          life: 0.4
        });

        const count = this.intensity === 'cinematic' ? 28 + capturedValue * 2 : 14;
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 70 + Math.random() * 190;
          const isShard = i % 3 === 0;
          this.particles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 20,
            size: isShard ? 3.5 + Math.random() * 3.5 : 2 + Math.random() * 2.8,
            color: i % 2 === 0 ? primary : secondary,
            alpha: 1,
            age: 0,
            life: 0.45 + Math.random() * 0.35,
            gravity: 170,
            shard: isShard,
            rot: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 12,
            glow: true
          });
        }
      }

      if (capturedValue > 0 && this.intensity !== 'minimal') {
        this.popTexts.push({
          x,
          y: y - 10,
          vy: -42,
          text: `+${capturedValue}`,
          color: primary,
          age: 0,
          life: 0.78
        });
      }
      this.ensureLoop();
    }

    emitCastle(kx, ky, rx, ry, color = '#f6c46b') {
      this.emitMoveBurst(kx, ky, color);
      this.emitMoveBurst(rx, ry, color);
      if (this.intensity === 'cinematic') {
        this.beams.push({
          x1: kx, y1: ky, x2: rx, y2: ry,
          color,
          age: 0,
          life: 0.45
        });
      }
      this.ensureLoop();
    }

    emitPromotion(x, y) {
      const gold = '#ffe27a';
      this.rings.push({
        x, y,
        r: 8,
        maxR: (this.width / 8) * 1.4,
        color: gold,
        lineWidth: 4,
        age: 0,
        life: 0.65
      });

      const count = this.intensity === 'minimal' ? 8 : 34;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        const spd = 45 + Math.random() * 140;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 16,
          vx: Math.cos(ang) * spd * 0.65,
          vy: -Math.abs(Math.sin(ang) * spd) - 45,
          size: 2.5 + Math.random() * 3,
          color: i % 2 === 0 ? gold : '#ffffff',
          alpha: 1,
          age: 0,
          life: 0.65 + Math.random() * 0.35,
          gravity: -25,
          glow: true
        });
      }

      this.popTexts.push({
        x, y: y - 12,
        vy: -48,
        text: 'ASCEND!',
        color: gold,
        age: 0,
        life: 0.95
      });
      this.ensureLoop();
    }

    emitCheck(kingX, kingY, attackersCoords = []) {
      const crimson = '#ff385c';
      this.rings.push({
        x: kingX, y: kingY,
        r: 10,
        maxR: (this.width / 8) * 1.25,
        color: crimson,
        lineWidth: 3.5,
        age: 0,
        life: 0.55
      });

      if (this.intensity !== 'minimal') {
        for (const [ax, ay] of attackersCoords) {
          this.beams.push({
            x1: ax, y1: ay, x2: kingX, y2: kingY,
            color: crimson,
            age: 0,
            life: 0.6
          });
        }
      }
      this.ensureLoop();
    }

    emitCheckmate(kingX, kingY, winnerColor = 1) {
      const palette = winnerColor === 1
        ? ['#ffd56b', '#fff5cc', '#74d7cf', '#ff9b42']
        : ['#74d7cf', '#a682ff', '#ffd56b', '#ff5c7a'];

      this.rings.push({
        x: kingX, y: kingY,
        r: 10,
        maxR: this.width * 0.55,
        color: palette[0],
        lineWidth: 5,
        age: 0,
        life: 0.85
      });

      const burstCount = this.intensity === 'minimal' ? 24 : 95;
      for (let i = 0; i < burstCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 310;
        this.particles.push({
          x: kingX,
          y: kingY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          size: 3 + Math.random() * 4.5,
          color: palette[i % palette.length],
          alpha: 1,
          age: 0,
          life: 1.0 + Math.random() * 0.8,
          gravity: 210,
          shard: true,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 10,
          glow: true
        });
      }
      this.ensureLoop();
    }

    updateAndRender(dt) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Trails
      for (let i = this.trails.length - 1; i >= 0; i--) {
        const tr = this.trails[i];
        tr.age += dt;
        if (tr.age >= tr.duration) {
          this.trails.splice(i, 1);
          continue;
        }
        const t = tr.age / tr.duration;
        const alpha = (1 - t) * 0.65;
        const grad = ctx.createLinearGradient(tr.x1, tr.y1, tr.x2, tr.y2);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.5, tr.color);
        grad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = grad;
        ctx.lineWidth = (1 - t) * 12 + 2;
        ctx.lineCap = 'round';
        ctx.shadowColor = tr.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1);
        ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Beams (check / castle)
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        b.age += dt;
        if (b.age >= b.life) {
          this.beams.splice(i, 1);
          continue;
        }
        const t = b.age / b.life;
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.8;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3 * (1 - t * 0.5);
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -b.age * 90;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Expanding rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.age += dt;
        if (r.age < 0) continue;
        if (r.age >= r.life) {
          this.rings.splice(i, 1);
          continue;
        }
        const t = r.age / r.life;
        const ease = 1 - Math.pow(1 - t, 3);
        const radius = r.r + (r.maxR - r.r) * ease;
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.85;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = Math.max(0.8, r.lineWidth * (1 - t));
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += dt;
        if (p.age < 0) continue;
        if (p.age >= p.life) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.vx *= 0.975;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.rot !== undefined) p.rot += p.vRot * dt;

        const t = p.age / p.life;
        const alpha = (1 - t * t) * p.alpha;

        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = p.color;
        if (p.glow) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
        }
        if (p.shard) {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating texts
      for (let i = this.popTexts.length - 1; i >= 0; i--) {
        const pt = this.popTexts[i];
        pt.age += dt;
        if (pt.age >= pt.life) {
          this.popTexts.splice(i, 1);
          continue;
        }
        pt.y += pt.vy * dt;
        pt.vy *= 0.94;
        const t = pt.age / pt.life;
        ctx.save();
        ctx.globalAlpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
        ctx.font = '700 15px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = pt.color;
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 8;
        ctx.fillText(pt.text, pt.x, pt.y);
        ctx.restore();
      }
    }
  }

  global.ChessFX = {
    getPieceSVG,
    SoundEngine,
    VFXEngine
  };
})(window);
