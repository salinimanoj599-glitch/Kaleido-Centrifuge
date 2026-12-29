(() => {
  const canvas = document.getElementById("simCanvas");
  const ctx = canvas.getContext("2d");

  const statusBadge = document.getElementById("statusBadge");
  const particleCountEl = document.getElementById("particleCount");
  const fpsCountEl = document.getElementById("fpsCount");
  const toggleRunBtn = document.getElementById("toggleRunBtn");
  const resetBtn = document.getElementById("resetBtn");
  const symmetryInput = document.getElementById("symmetryInput");
  const symmetryValueEl = document.getElementById("symmetryValue");
  const spinInput = document.getElementById("spinInput");
  const spinValueEl = document.getElementById("spinValue");

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    cx: 0,
    cy: 0,
    running: true,
    symmetry: Number(symmetryInput.value),
    spinSpeed: Number(spinInput.value),
    rotation: 0,
    particles: [],
    maxParticles: 240,
    pointerDown: false,
    hueBase: 190,
    lastTime: 0,
    fpsAccum: 0,
    fpsFrames: 0,
  };

  function resize() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.cx = state.width / 2;
    state.cy = state.height / 2;

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    const maxRadius = Math.min(state.width, state.height) * 0.48;
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      const dist = Math.hypot(p.x, p.y);
      if (dist > maxRadius && dist > 0) {
        const scale = maxRadius / dist;
        p.x *= scale;
        p.y *= scale;
      }
    }

    ctx.fillStyle = "#07080f";
    ctx.fillRect(0, 0, state.width, state.height);
  }

  function spawnParticle(x, y, vx, vy, hueOffset = 0) {
    if (state.particles.length >= state.maxParticles) {
      state.particles.shift();
    }
    state.particles.push({
      x,
      y,
      vx,
      vy,
      size: 2 + Math.random() * 3.5,
      hue: (state.hueBase + hueOffset + Math.random() * 40) % 360,
      life: 1,
      decay: 0.002 + Math.random() * 0.003,
    });
  }

  function seedSimulation() {
    state.particles = [];
    const radius = Math.min(state.width, state.height) * 0.14;
    for (let i = 0; i < 64; i++) {
      const angle = (i / 64) * Math.PI * 2;
      const dist = radius * (0.3 + Math.random() * 0.7);
      const speed = 28 + Math.random() * 48;
      spawnParticle(
        Math.cos(angle) * dist,
        Math.sin(angle) * dist,
        Math.cos(angle + Math.PI / 2) * speed,
        Math.sin(angle + Math.PI / 2) * speed,
        i * 4
      );
    }
    const maxRadius = Math.min(state.width, state.height) * 0.48;
    for (let i = 0; i < state.particles.length; i++) {
      const p = state.particles[i];
      const dist = Math.hypot(p.x, p.y);
      if (dist > maxRadius && dist > 0) {
        const scale = maxRadius / dist;
        p.x *= scale;
        p.y *= scale;
      }
    }

    ctx.fillStyle = "#07080f";
    ctx.fillRect(0, 0, state.width, state.height);
  }

  function update(dt) {
    state.hueBase = (state.hueBase + dt * 18) % 360;
    state.rotation += dt * 0.35 * state.spinSpeed;

    const maxRadius = Math.min(state.width, state.height) * 0.48;
    const centrifugal = 18 * state.spinSpeed;

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      const dist = Math.hypot(p.x, p.y) || 1;
      const nx = p.x / dist;
      const ny = p.y / dist;

      // Outward centrifugal acceleration + subtle tangential swirl
      p.vx += (nx * centrifugal - ny * centrifugal * 0.65) * dt;
      p.vy += (ny * centrifugal + nx * centrifugal * 0.65) * dt;

      // Gentle damping for fluid motion
      p.vx *= 0.992;
      p.vy *= 0.992;

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Soft bounce inside centrifuge ring
      const newDist = Math.hypot(p.x, p.y);
      if (newDist > maxRadius) {
        const bx = p.x / newDist;
        const by = p.y / newDist;
        p.x = bx * maxRadius;
        p.y = by * maxRadius;
        const dot = p.vx * bx + p.vy * by;
        p.vx -= 1.8 * dot * bx;
        p.vy -= 1.8 * dot * by;
      }

      p.life -= p.decay;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    if (state.particles.length < 36) {
      const angle = Math.random() * Math.PI * 2;
      spawnParticle(
        Math.cos(angle) * 16,
        Math.sin(angle) * 16,
        Math.cos(angle) * 40,
        Math.sin(angle) * 40
      );
    }
  }

  function render() {
    // Subtle trail fade
    ctx.fillStyle = "rgba(7, 8, 15, 0.14)";
    ctx.fillRect(0, 0, state.width, state.height);

    const ringRadius = Math.min(state.width, state.height) * 0.48;

    ctx.save();
    ctx.translate(state.cx, state.cy);

    // Outer centrifuge guide ring
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(103, 232, 249, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Kaleidoscopic mirrored slices
    ctx.rotate(state.rotation);
    const slice = (Math.PI * 2) / state.symmetry;

    for (let s = 0; s < state.symmetry; s++) {
      ctx.save();
      ctx.rotate(s * slice);
      if (s % 2 === 1) {
        ctx.scale(1, -1);
      }

      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 90%, 64%, ${Math.max(0, p.life)})`;
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.05);
    state.lastTime = timestamp;

    state.fpsAccum += dt;
    state.fpsFrames += 1;
    if (state.fpsAccum >= 0.4) {
      fpsCountEl.textContent = String(Math.round(state.fpsFrames / state.fpsAccum));
      state.fpsAccum = 0;
      state.fpsFrames = 0;
    }

    if (state.running) {
      update(dt);
    }
    render();
    particleCountEl.textContent = String(state.particles.length);

    requestAnimationFrame(loop);
  }

  function injectFromPointer(clientX, clientY) {
    const x = clientX - state.cx;
    const y = clientY - state.cy;
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 65;
      spawnParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, i * 18);
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    state.pointerDown = true;
    injectFromPointer(e.clientX, e.clientY);
  });

  window.addEventListener("pointerup", () => {
    state.pointerDown = false;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state.pointerDown) {
      injectFromPointer(e.clientX, e.clientY);
    }
  });

  toggleRunBtn.addEventListener("click", () => {
    state.running = !state.running;
    toggleRunBtn.textContent = state.running ? "Pause" : "Resume";
    statusBadge.textContent = state.running ? "RUNNING" : "PAUSED";
    statusBadge.classList.toggle("paused", !state.running);
  });

  resetBtn.addEventListener("click", () => {
    seedSimulation();
  });

  symmetryInput.addEventListener("input", () => {
    state.symmetry = Number(symmetryInput.value);
    symmetryValueEl.textContent = String(state.symmetry);
  });

  spinInput.addEventListener("input", () => {
    state.spinSpeed = Number(spinInput.value);
    spinValueEl.textContent = `${state.spinSpeed.toFixed(1)}x`;
  });

  window.addEventListener("resize", resize);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      state.lastTime = 0;
      state.fpsAccum = 0;
      state.fpsFrames = 0;
    }
  });

  resize();
  seedSimulation();
  requestAnimationFrame(loop);
})();
