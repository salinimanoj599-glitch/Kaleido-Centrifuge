(() => {
  const canvas = document.getElementById("simCanvas");
  const ctx = canvas.getContext("2d");

  const statusBadge = document.getElementById("statusBadge");
  const levelDisplayEl = document.getElementById("levelDisplay");
  const hudSpinDisplayEl = document.getElementById("hudSpinDisplay");
  const objectiveDisplayEl = document.getElementById("objectiveDisplay");
  const alignmentDisplayEl = document.getElementById("alignmentDisplay");
  const severityDisplayEl = document.getElementById("severityDisplay");
  const scoreDisplayEl = document.getElementById("scoreDisplay");
  const timeDisplayEl = document.getElementById("timeDisplay");
  const toggleRunBtn = document.getElementById("toggleRunBtn");
  const resetBtn = document.getElementById("resetBtn");
  const hudMenuBtn = document.getElementById("hudMenuBtn");
  const symmetryControl = document.getElementById("symmetryControl");
  const symmetryInput = document.getElementById("symmetryInput");
  const symmetryValueEl = document.getElementById("symmetryValue");
  const spinControl = document.getElementById("spinControl");
  const spinInput = document.getElementById("spinInput");
  const spinValueEl = document.getElementById("spinValue");

  const controlHintEl = document.getElementById("controlHint");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlaySubtitle = document.getElementById("overlaySubtitle");
  const levelGrid = document.getElementById("levelGrid");
  const startBtn = document.getElementById("startBtn");
  const levelSelectBtn = document.getElementById("levelSelectBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const continueBtn = document.getElementById("continueBtn");
  const restartBtn = document.getElementById("restartBtn");
  const mainMenuBtn = document.getElementById("mainMenuBtn");
  const levelButtons = Array.from(document.querySelectorAll(".level-btn"));

  const STATES = {
    TITLE: "TITLE",
    LEVEL_SELECT: "LEVEL-SELECT",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL-COMPLETE",
    GAME_OVER: "GAME-OVER",
    VICTORY: "VICTORY",
  };

  const TOTAL_LEVELS = 3;

  const LEVEL_CONFIGS = [
    {
      level: 1,
      symmetry: 8,
      spinSpeed: 0.6,
      safeToleranceDeg: 16,
      overloadRiseRate: 16,
      objectives: { Ruby: 2, Sapphire: 2, Emerald: 2, Amethyst: 2 },
      units: [
        { lane: 0, spinSpeed: 0.6, angularVelocity: 0.2, shardCount: 8, active: true },
      ],
    },
    {
      level: 2,
      symmetry: 10,
      spinSpeed: 1.0,
      safeToleranceDeg: 10,
      overloadRiseRate: 24,
      timeLimitSec: 95,
      objectives: { Ruby: 2, Sapphire: 2, Emerald: 2, Amethyst: 2 },
      units: [
        {
          lane: 0,
          spinSpeed: 1.15,
          angularVelocity: 0.38,
          shardCount: 10,
          innerRadiusRatio: 0.32,
          outerRadiusRatio: 0.58,
          objectives: { Ruby: 2, Sapphire: 2 },
          active: true,
        },
        {
          lane: 1,
          spinSpeed: 0.9,
          angularVelocity: -0.32,
          shardCount: 10,
          innerRadiusRatio: 0.60,
          outerRadiusRatio: 0.82,
          objectives: { Emerald: 2, Amethyst: 2 },
          active: true,
        },
      ],
    },
    {
      level: 3,
      symmetry: 12,
      spinSpeed: 1.6,
      objectives: { Ruby: 6, Sapphire: 6, Emerald: 6, Amethyst: 6 },
      units: [
        { lane: 0, spinSpeed: 1.5, angularVelocity: 0.55, shardCount: 12, active: true },
        { lane: 1, spinSpeed: 1.1, angularVelocity: -0.45, shardCount: 6, active: true },
        { lane: 2, spinSpeed: 0.8, angularVelocity: 0.4, shardCount: 6, active: true },
      ],
    },
  ];

  function createCentrifugeUnit(config = {}) {
    return {
      position: { x: config.x || 0, y: config.y || 0 },
      angularVelocity: config.angularVelocity ?? 0.35,
      spinSpeed: config.spinSpeed ?? 1.0,
      symmetryAxisAngle: config.symmetryAxisAngle ?? 0,
      shardConfig: {
        count: config.shardCount ?? 6,
        innerRadiusRatio: config.innerRadiusRatio ?? 0.32,
        outerRadiusRatio: config.outerRadiusRatio ?? 0.78,
        palette: config.palette ?? [
          "rgba(56, 189, 248, 0.16)",
          "rgba(168, 85, 247, 0.15)",
          "rgba(236, 72, 153, 0.14)",
          "rgba(250, 204, 21, 0.12)",
        ],
      },
      lane: config.lane ?? 0,
      objectives: config.objectives ? { ...config.objectives } : null,
      collected: 0,
      collectedByType: { Ruby: 0, Sapphire: 0, Emerald: 0, Amethyst: 0 },
      targetAlignment: 0,
      currentOffset: 0,
      misalignmentSeverity: 0,
      active: config.active ?? true,
    };
  }

  const ALIGNMENT = {
    safeToleranceDeg: 10,
    overloadThresholdDeg: 45,
    overloadRiseRate: 28,
    overloadDecayRate: 18,
  };

  const SENTRY_STATES = {
    PATROL: "PATROL",
    SUSPICIOUS: "SUSPICIOUS",
    ALERT: "ALERT",
    RESET: "RESET",
  };

  function createSentry(config = {}) {
    return {
      angle: config.angle ?? 0,
      direction: config.direction ?? 1,
      speed: config.speed ?? 0.45,
      hearingRadius: config.hearingRadius ?? 58,
      alertMeter: 0,
      state: SENTRY_STATES.PATROL,
      resetTimer: 0,
    };
  }

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    cx: 0,
    cy: 0,
    mode: STATES.TITLE,
    level: 1,
    running: false,
    symmetry: Number(symmetryInput.value),
    spinSpeed: Number(spinInput.value),
    rotation: 0,
    units: [],
    sentries: [],
    alignmentOffsetDeg: 0,
    misalignmentSeverity: 0,
    overload: 0,
    collected: 0,
    collectedByType: { Ruby: 0, Sapphire: 0, Emerald: 0, Amethyst: 0 },
    score: 0,
    elapsedTime: 0,
    guideStep: 1,
    particles: [],
    maxParticles: 240,
    pointerDown: false,
    hueBase: 190,
    lastTime: 0,
    fpsAccum: 0,
    fpsFrames: 0,
  };

  function toggleEl(el, visible) {
    el.classList.toggle("hidden", !visible);
  }

  function setState(nextMode) {
    state.mode = nextMode;
    state.running = nextMode === STATES.PLAYING;
    statusBadge.textContent = nextMode;
    statusBadge.classList.toggle("paused", nextMode === STATES.PAUSED);
    levelDisplayEl.textContent = `${state.level}/${TOTAL_LEVELS}`;
    toggleRunBtn.textContent = state.running ? "Pause" : "Resume";

    const showOverlay = nextMode !== STATES.PLAYING;
    toggleEl(overlay, showOverlay);
    toggleEl(levelGrid, nextMode === STATES.LEVEL_SELECT);
    toggleEl(startBtn, nextMode === STATES.TITLE);
    toggleEl(levelSelectBtn, nextMode === STATES.TITLE);
    toggleEl(resumeBtn, nextMode === STATES.PAUSED);
    toggleEl(continueBtn, nextMode === STATES.LEVEL_COMPLETE && state.level < TOTAL_LEVELS);
    toggleEl(
      restartBtn,
      nextMode === STATES.PAUSED ||
        nextMode === STATES.GAME_OVER ||
        nextMode === STATES.VICTORY ||
        nextMode === STATES.LEVEL_COMPLETE
    );
    toggleEl(mainMenuBtn, nextMode !== STATES.TITLE);

    const totalSec = Math.floor(state.elapsedTime);
    const timeStr = `${String(Math.floor(totalSec / 60)).padStart(2, "0")}:${String(totalSec % 60).padStart(2, "0")}`;

    if (nextMode === STATES.TITLE) {
      overlayTitle.textContent = "Kaleido Centrifuge";
      overlaySubtitle.textContent = "Stained-glass rose window simulation.";
    } else if (nextMode === STATES.LEVEL_SELECT) {
      overlayTitle.textContent = "Select Level";
      overlaySubtitle.textContent = "Choose a rose window sector configuration.";
    } else if (nextMode === STATES.PAUSED) {
      overlayTitle.textContent = "Paused";
      overlaySubtitle.textContent = `Level ${state.level} paused · Score ${state.score} · ${timeStr}`;
    } else if (nextMode === STATES.LEVEL_COMPLETE) {
      overlayTitle.textContent = "Level Complete";
      overlaySubtitle.textContent = `Level ${state.level} cleared! Score ${state.score} · Time ${timeStr}`;
    } else if (nextMode === STATES.GAME_OVER) {
      overlayTitle.textContent = "Game Over";
      overlaySubtitle.textContent = `Centrifuge destabilized · Score ${state.score} · Time ${timeStr}`;
    } else if (nextMode === STATES.VICTORY) {
      overlayTitle.textContent = "Victory";
      overlaySubtitle.textContent = `All levels completed! Final Score ${state.score} · Time ${timeStr}`;
    }
  }

  function startLevel(levelNum) {
    state.level = Math.max(1, Math.min(TOTAL_LEVELS, levelNum));
    const config = LEVEL_CONFIGS[state.level - 1] || LEVEL_CONFIGS[0];
    state.symmetry = config.symmetry;
    state.spinSpeed = config.spinSpeed;
    state.rotation = 0;
    heldKeys.clear();
    state.units = config.units.map((u) => createCentrifugeUnit(u));
    const sentryCount = state.level === 1 ? 1 : state.level;
    state.sentries = Array.from({ length: sentryCount }, (_, i) =>
      createSentry({
        angle: (i / sentryCount) * Math.PI * 2,
        direction: i % 2 === 0 ? 1 : -1,
        speed: 0.35 + state.level * 0.08,
        hearingRadius: 52 + state.level * 6,
      })
    );
    state.alignmentOffsetDeg = 0;
    state.misalignmentSeverity = 0;
    state.overload = 0;
    state.collected = 0;
    state.collectedByType = { Ruby: 0, Sapphire: 0, Emerald: 0, Amethyst: 0 };
    state.score = 0;
    state.elapsedTime = 0;
    state.guideStep = 1;
    updateGuideHint();
    symmetryInput.value = String(state.symmetry);
    symmetryValueEl.textContent = String(state.symmetry);
    spinInput.value = String(state.spinSpeed);
    spinValueEl.textContent = `${state.spinSpeed.toFixed(1)}x`;
    seedSimulation();
    setState(STATES.PLAYING);
  }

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

  const ORE_TYPES = [
    { type: "Ruby", hue: 352, mass: 1.4, size: 4.5 },
    { type: "Sapphire", hue: 215, mass: 1.1, size: 4.0 },
    { type: "Emerald", hue: 152, mass: 0.9, size: 3.8 },
    { type: "Amethyst", hue: 278, mass: 1.25, size: 4.2 },
  ];

  // Deterministic PRNG (Mulberry32) for reproducible ore spawning
  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s += 0x6d2b79f5;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let rng = createRng(1337);

  function spawnParticle(x, y, vx, vy, oreIndex) {
    if (state.particles.length >= state.maxParticles) {
      state.particles.shift();
    }
    const idx =
      typeof oreIndex === "number"
        ? Math.abs(oreIndex) % ORE_TYPES.length
        : Math.floor(rng() * ORE_TYPES.length);
    const ore = ORE_TYPES[idx];
    const jitter = 0.85 + rng() * 0.3;

    state.particles.push({
      type: ore.type,
      x,
      y,
      vx,
      vy,
      size: ore.size * jitter,
      mass: ore.mass,
      inertia: ore.mass * ore.size,
      state: "active",
      hue: ore.hue,
      life: 1,
      decay: 0.002 + rng() * 0.0025,
    });
  }

  function seedSimulation() {
    rng = createRng(1000 + state.level * 137);
    state.particles = [];
    const radius = Math.min(state.width, state.height) * 0.14;
    for (let i = 0; i < 64; i++) {
      const angle = (i / 64) * Math.PI * 2;
      const dist = radius * (0.3 + rng() * 0.7);
      const speed = 28 + rng() * 48;
      spawnParticle(
        Math.cos(angle) * dist,
        Math.sin(angle) * dist,
        Math.cos(angle + Math.PI / 2) * speed,
        Math.sin(angle + Math.PI / 2) * speed,
        i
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

  const LIMITS = {
    symmetryMin: 3,
    symmetryMax: 16,
    spinMin: 0,
    spinMax: 3,
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  let feedbackTimer = null;
  function flashControl(controlEl) {
    symmetryControl.classList.remove("active");
    spinControl.classList.remove("active");
    if (controlEl) controlEl.classList.add("active");
    if (feedbackTimer) clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      symmetryControl.classList.remove("active");
      spinControl.classList.remove("active");
    }, 350);
  }

  function updateGuideHint() {
    if (!controlHintEl) return;
    if (state.level !== 1) {
      controlHintEl.textContent =
        "Keys: A/D rotate · W/S spin · Q/E symmetry · P pause | Mouse: click/drag inject · wheel spin";
      return;
    }
    if (state.guideStep === 1) {
      controlHintEl.textContent =
        "Step 1/3 (Spin): Adjust spin speed with W/S, mouse wheel, or the Spin slider.";
    } else if (state.guideStep === 2) {
      controlHintEl.textContent =
        "Step 2/3 (Shards): Click or drag on the canvas to release mixed ores into the shards.";
    } else if (state.guideStep === 3) {
      controlHintEl.textContent =
        "Step 3/3 (Alignment): Rotate with A/D (or Q/E symmetry) to align the axis & route ores.";
    } else {
      controlHintEl.textContent =
        "Guided complete — route Ruby, Sapphire, Emerald & Amethyst ores to matching outer collectors.";
    }
  }

  function advanceGuide(completedStep) {
    if (state.level === 1 && state.guideStep === completedStep) {
      state.guideStep = completedStep + 1;
      updateGuideHint();
    }
  }

  function setSymmetry(nextValue) {
    const clamped = clamp(Math.round(nextValue), LIMITS.symmetryMin, LIMITS.symmetryMax);
    state.symmetry = clamped;
    symmetryInput.value = String(clamped);
    symmetryValueEl.textContent = String(clamped);
    flashControl(symmetryControl);
    advanceGuide(3);
  }

  function setSpinSpeed(nextValue) {
    const clamped = Math.round(clamp(nextValue, LIMITS.spinMin, LIMITS.spinMax) * 10) / 10;
    state.spinSpeed = clamped;
    spinInput.value = String(clamped);
    spinValueEl.textContent = `${clamped.toFixed(1)}x`;
    flashControl(spinControl);
    advanceGuide(1);
  }

  const heldKeys = new Set();

  function getLevelObjectives() {
    const config = LEVEL_CONFIGS[state.level - 1] || LEVEL_CONFIGS[0];
    return config.objectives || { Ruby: 2, Sapphire: 2, Emerald: 2, Amethyst: 2 };
  }

  function formatObjectives() {
    const hasLaneGoals = state.units.some((u) => u.objectives);
    if (hasLaneGoals) {
      return state.units
        .filter((u) => u.objectives)
        .map((u) => {
          const parts = Object.entries(u.objectives).map(
            ([type, target]) => `${type[0]} ${u.collectedByType[type] || 0}/${target}`
          );
          return `L${u.lane + 1}: ${parts.join(" ")}`;
        })
        .join(" | ");
    }
    const obj = getLevelObjectives();
    const c = state.collectedByType;
    return `R ${c.Ruby}/${obj.Ruby} · S ${c.Sapphire}/${obj.Sapphire} · E ${c.Emerald}/${obj.Emerald} · A ${c.Amethyst}/${obj.Amethyst}`;
  }

  function allObjectivesComplete() {
    const hasLaneGoals = state.units.some((u) => u.objectives);
    if (hasLaneGoals) {
      return state.units
        .filter((u) => u.objectives)
        .every((u) =>
          Object.entries(u.objectives).every(
            ([type, target]) => (u.collectedByType[type] || 0) >= target
          )
        );
    }
    const obj = getLevelObjectives();
    return ORE_TYPES.every(({ type }) => (state.collectedByType[type] || 0) >= (obj[type] || 0));
  }

  let routeFeedbackTimer = null;
  function showRouteFeedback(message, isCorrect) {
    if (!controlHintEl) return;
    controlHintEl.textContent = message;
    controlHintEl.style.color = isCorrect ? "#6ee7b7" : "#fca5a5";
    if (routeFeedbackTimer) clearTimeout(routeFeedbackTimer);
    routeFeedbackTimer = setTimeout(() => {
      controlHintEl.style.color = "";
      updateGuideHint();
    }, 900);
  }

  function update(dt) {
    state.elapsedTime += dt;

    // Keyboard rotation with opposing-key cancellation
    const rotLeft = heldKeys.has("KeyA") || heldKeys.has("ArrowLeft");
    const rotRight = heldKeys.has("KeyD") || heldKeys.has("ArrowRight");
    if (rotLeft !== rotRight) {
      const dir = rotRight ? 1 : -1;
      state.rotation += dir * dt * 1.4;
      advanceGuide(3);
    }

    state.hueBase = (state.hueBase + dt * 18) % 360;
    state.rotation += dt * 0.35 * state.spinSpeed;

    let totalSeverity = 0;
    let maxOffsetDeg = 0;
    let activeCount = 0;
    const sliceRad = (Math.PI * 2) / state.symmetry;

    for (let i = 0; i < state.units.length; i++) {
      const unit = state.units[i];
      if (!unit.active) continue;
      activeCount += 1;
      unit.symmetryAxisAngle += unit.angularVelocity * state.spinSpeed * dt;

      // Nearest target alignment spoke
      const nearestIndex = Math.round(unit.symmetryAxisAngle / sliceRad);
      const targetAngle = nearestIndex * sliceRad;
      const offsetRad = unit.symmetryAxisAngle - targetAngle;
      const offsetDeg = Math.abs((offsetRad * 180) / Math.PI);
      const severity = clamp(offsetDeg / ALIGNMENT.overloadThresholdDeg, 0, 1);

      unit.targetAlignment = targetAngle;
      unit.currentOffset = offsetDeg;
      unit.misalignmentSeverity = severity;

      totalSeverity += severity;
      if (offsetDeg > maxOffsetDeg) maxOffsetDeg = offsetDeg;
    }

    state.alignmentOffsetDeg = maxOffsetDeg;
    state.misalignmentSeverity = activeCount > 0 ? totalSeverity / activeCount : 0;

    const levelConfig = LEVEL_CONFIGS[state.level - 1] || LEVEL_CONFIGS[0];
    if (levelConfig.timeLimitSec && state.elapsedTime >= levelConfig.timeLimitSec && state.mode === STATES.PLAYING) {
      setState(STATES.GAME_OVER);
      return;
    }
    const safeTol = levelConfig.safeToleranceDeg ?? ALIGNMENT.safeToleranceDeg;
    const riseRate = levelConfig.overloadRiseRate ?? ALIGNMENT.overloadRiseRate;

    if (maxOffsetDeg > safeTol) {
      const excess = (maxOffsetDeg - safeTol) / (ALIGNMENT.overloadThresholdDeg - safeTol);
      state.overload = clamp(state.overload + clamp(excess, 0.15, 1.5) * riseRate * dt, 0, 100);
    } else {
      state.overload = clamp(state.overload - ALIGNMENT.overloadDecayRate * dt, 0, 100);
    }

    // Predictable central walkway sentry patrols & noise-based stealth transitions
    const spinNoise = Math.max(0, state.spinSpeed - 0.8) * 18;
    const noiseLevel = state.misalignmentSeverity * 60 + (state.overload / 100) * 45 + spinNoise;
    for (let i = 0; i < state.sentries.length; i++) {
      const sentry = state.sentries[i];
      if (sentry.state === SENTRY_STATES.RESET) {
        sentry.resetTimer -= dt;
        sentry.alertMeter = clamp(sentry.alertMeter - 40 * dt, 0, 100);
        if (sentry.resetTimer <= 0 && sentry.alertMeter <= 5) {
          sentry.state = SENTRY_STATES.PATROL;
        }
        continue;
      }

      sentry.angle += sentry.direction * sentry.speed * dt;
      if (noiseLevel > 24) {
        sentry.alertMeter = clamp(sentry.alertMeter + (noiseLevel - 18) * 0.65 * dt, 0, 100);
      } else {
        sentry.alertMeter = clamp(sentry.alertMeter - 24 * dt, 0, 100);
      }

      if (sentry.alertMeter >= 70) {
        sentry.state = SENTRY_STATES.ALERT;
        state.overload = clamp(state.overload + 6 * dt, 0, 100);
      } else if (sentry.alertMeter >= 30) {
        sentry.state = SENTRY_STATES.SUSPICIOUS;
      } else {
        if (sentry.state === SENTRY_STATES.ALERT) {
          sentry.state = SENTRY_STATES.RESET;
          sentry.resetTimer = 1.5;
        } else {
          sentry.state = SENTRY_STATES.PATROL;
        }
      }
    }

    if (state.overload >= 100 && state.mode === STATES.PLAYING) {
      setState(STATES.GAME_OVER);
    } else if (state.overload >= 65 && state.mode === STATES.PLAYING && controlHintEl && !routeFeedbackTimer) {
      controlHintEl.textContent = "WARNING: Overload rising — align axis (A/D or Q/E) to recover!";
      controlHintEl.style.color = "#fca5a5";
    } else if (state.overload < 60 && controlHintEl && !routeFeedbackTimer && controlHintEl.style.color) {
      controlHintEl.style.color = "";
      updateGuideHint();
    }

    const maxRadius = Math.min(state.width, state.height) * 0.48;
    const centrifugal = 18 * state.spinSpeed;
    const maxSpeed = 220;
    const damping = Math.pow(0.992, dt * 60);

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      const dist = Math.hypot(p.x, p.y) || 1;
      const nx = p.x / dist;
      const ny = p.y / dist;

      // Controlled centrifugal + tangential force scaled by particle mass
      const accel = centrifugal / (p.mass || 1);
      p.vx += (nx * accel - ny * accel * 0.65) * dt;
      p.vy += (ny * accel + nx * accel * 0.65) * dt;

      // Shard geometry & symmetry alignment trajectory influence
      const angle = Math.atan2(p.y, p.x);
      const nearestSpoke = Math.round(angle / sliceRad) * sliceRad;
      const spokeOffset = angle - nearestSpoke;
      const alignmentForce = (1 - state.misalignmentSeverity) * 14 * state.spinSpeed;
      const scatterForce = state.misalignmentSeverity * 12 * state.spinSpeed;
      const tangentialSign = spokeOffset >= 0 ? -1 : 1;

      p.vx += (-ny * tangentialSign * alignmentForce + nx * Math.sin(spokeOffset * 4) * scatterForce) * dt;
      p.vy += (nx * tangentialSign * alignmentForce + ny * Math.sin(spokeOffset * 4) * scatterForce) * dt;

      // Framerate-independent damping
      p.vx *= damping;
      p.vy *= damping;

      // Clamp velocity to keep simulation bounded and stable
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > maxSpeed) {
        const scale = maxSpeed / speed;
        p.vx *= scale;
        p.vy *= scale;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Outer collector ring detection & ore classification (prevent duplicate collection)
      const collectorInner = maxRadius * 0.84;
      const newDist = Math.hypot(p.x, p.y);
      if (p.state === "active" && newDist >= collectorInner) {
        const twoPi = Math.PI * 2;
        const relAngle = (((Math.atan2(p.y, p.x) - state.rotation) % twoPi) + twoPi) % twoPi;
        const sector = Math.floor(relAngle / sliceRad) % state.symmetry;
        const expectedOre = ORE_TYPES[sector % ORE_TYPES.length].type;

        if (p.type === expectedOre) {
          p.state = "collected";
          state.collected += 1;
          state.collectedByType[p.type] = (state.collectedByType[p.type] || 0) + 1;
          const activeUnit = state.units[sector % state.units.length];
          if (activeUnit) {
            activeUnit.collected += 1;
            activeUnit.collectedByType[p.type] = (activeUnit.collectedByType[p.type] || 0) + 1;
          }
          state.score += 100;
          showRouteFeedback(`Correct: ${p.type} routed (+100)!`, true);
          state.particles.splice(i, 1);

          if (state.mode === STATES.PLAYING && allObjectivesComplete()) {
            setState(state.level >= TOTAL_LEVELS ? STATES.VICTORY : STATES.LEVEL_COMPLETE);
          }
          continue;
        } else {
          showRouteFeedback(`Misrouted: ${p.type} hit ${expectedOre} collector.`, false);
        }
      }

      // Soft bounce inside centrifuge ring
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

  function drawRoseWindow(ringRadius) {
    const slice = (Math.PI * 2) / state.symmetry;
    const walkwayInner = ringRadius * 0.16;
    const walkwayOuter = ringRadius * 0.30;
    const midRing = ringRadius * 0.62;
    const collectorInner = ringRadius * 0.84;
    const collectorOuter = ringRadius * 0.98;

    const glassPalette = [
      "rgba(56, 189, 248, 0.16)",
      "rgba(168, 85, 247, 0.15)",
      "rgba(236, 72, 153, 0.14)",
      "rgba(250, 204, 21, 0.12)",
    ];

    ctx.save();
    ctx.rotate(state.rotation);

    // 1. Stained-glass symmetry sectors
    for (let s = 0; s < state.symmetry; s++) {
      const a0 = s * slice;
      const a1 = a0 + slice;

      // Inner petal wedge
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * walkwayOuter, Math.sin(a0) * walkwayOuter);
      ctx.arc(0, 0, midRing, a0, a1);
      ctx.arc(0, 0, walkwayOuter, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = glassPalette[s % glassPalette.length];
      ctx.fill();

      // Outer petal wedge
      ctx.beginPath();
      ctx.moveTo(Math.cos(a0) * midRing, Math.sin(a0) * midRing);
      ctx.arc(0, 0, collectorInner, a0, a1);
      ctx.arc(0, 0, midRing, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = glassPalette[(s + 2) % glassPalette.length];
      ctx.fill();
    }

    // 2. Outer collector ring base track
    ctx.beginPath();
    ctx.arc(0, 0, collectorOuter, 0, Math.PI * 2);
    ctx.arc(0, 0, collectorInner, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fill();

    // 3. Distinguishable Collector Zones (emerald/cyan) vs Hazards (crimson/amber)
    for (let s = 0; s < state.symmetry; s++) {
      const a0 = s * slice;
      const pad = slice * 0.14;
      const isCollector = s % 2 === 0;

      ctx.beginPath();
      ctx.arc(0, 0, collectorOuter - 2, a0 + pad, a0 + slice - pad);
      ctx.arc(0, 0, collectorInner + 2, a0 + slice - pad, a0 + pad, true);
      ctx.closePath();

      if (isCollector) {
        ctx.fillStyle = "rgba(16, 185, 129, 0.32)";
        ctx.fill();
        ctx.strokeStyle = "rgba(110, 231, 183, 0.85)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner tick marker for collector zone
        const mid = a0 + slice * 0.5;
        ctx.beginPath();
        ctx.arc(
          Math.cos(mid) * ((collectorInner + collectorOuter) * 0.5),
          Math.sin(mid) * ((collectorInner + collectorOuter) * 0.5),
          4,
          0,
          Math.PI * 2
        );
        ctx.fillStyle = "#6ee7b7";
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
        ctx.fill();
        ctx.strokeStyle = "rgba(252, 165, 165, 0.85)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Hazard diamond crystal at mid-ring lane center
        const mid = a0 + slice * 0.5;
        const hx = Math.cos(mid) * (midRing + (collectorInner - midRing) * 0.5);
        const hy = Math.sin(mid) * (midRing + (collectorInner - midRing) * 0.5);
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(mid);
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-9, 0);
        ctx.lineTo(0, -6);
        ctx.closePath();
        ctx.fillStyle = "rgba(248, 113, 113, 0.85)";
        ctx.fill();
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Central walkway ring (warm gold/stone sanctuary)
    ctx.beginPath();
    ctx.arc(0, 0, walkwayOuter, 0, Math.PI * 2);
    ctx.arc(0, 0, walkwayInner, 0, Math.PI * 2, true);
    ctx.closePath();
    ctx.fillStyle = "rgba(245, 208, 120, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(253, 224, 71, 0.5)";
    ctx.lineWidth = 1.75;
    ctx.stroke();

    // Inner hub rosette with alignment status ring
    const isSafe = state.alignmentOffsetDeg <= ALIGNMENT.safeToleranceDeg;
    const isDanger = state.overload >= 70 || state.alignmentOffsetDeg >= ALIGNMENT.overloadThresholdDeg;
    const statusColor = isDanger ? "#f87171" : isSafe ? "#6ee7b7" : "#fbbf24";

    ctx.beginPath();
    ctx.arc(0, 0, walkwayInner, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fill();
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Overload gauge arc inside hub
    if (state.overload > 0) {
      const endAngle = -Math.PI / 2 + (state.overload / 100) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, walkwayInner - 5, -Math.PI / 2, endAngle);
      ctx.strokeStyle = statusColor;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // 5. Clear radial lane boundaries (lead caming spokes)
    for (let s = 0; s < state.symmetry; s++) {
      const a = s * slice;
      const cos = Math.cos(a);
      const sin = Math.sin(a);

      // Dark lead line
      ctx.beginPath();
      ctx.moveTo(cos * walkwayInner, sin * walkwayInner);
      ctx.lineTo(cos * collectorOuter, sin * collectorOuter);
      ctx.strokeStyle = "rgba(7, 8, 15, 0.9)";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Subtle luminous bevel
      ctx.beginPath();
      ctx.moveTo(cos * walkwayInner, sin * walkwayInner);
      ctx.lineTo(cos * collectorOuter, sin * collectorOuter);
      ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    // Concentric lead-caming divider rings
    [walkwayInner, walkwayOuter, midRing, collectorInner, collectorOuter].forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = idx === 4 ? "rgba(103, 232, 249, 0.4)" : "rgba(226, 232, 240, 0.25)";
      ctx.lineWidth = idx === 4 ? 2 : 1.25;
      ctx.stroke();
    });

    // Outer danger telegraph ring when overload is high
    if (state.overload >= 65) {
      const pulse = 0.35 + 0.35 * Math.sin(state.elapsedTime * 10);
      ctx.beginPath();
      ctx.arc(0, 0, collectorOuter + 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(248, 113, 113, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawSentries(ringRadius) {
    const walkwayRadius = ringRadius * 0.23;
    const stateColors = {
      PATROL: "#67e8f9",
      SUSPICIOUS: "#fbbf24",
      ALERT: "#f87171",
      RESET: "#94a3b8",
    };

    for (let i = 0; i < state.sentries.length; i++) {
      const s = state.sentries[i];
      const sx = Math.cos(s.angle) * walkwayRadius;
      const sy = Math.sin(s.angle) * walkwayRadius;
      const color = stateColors[s.state] || "#67e8f9";

      // Hearing radius indicator
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, s.hearingRadius, 0, Math.PI * 2);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle =
        s.state === SENTRY_STATES.ALERT
          ? "rgba(248, 113, 113, 0.55)"
          : s.state === SENTRY_STATES.SUSPICIOUS
          ? "rgba(251, 191, 36, 0.4)"
          : "rgba(103, 232, 249, 0.24)";
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.setLineDash([]);

      // Alert meter arc around sentry
      if (s.alertMeter > 0) {
        ctx.beginPath();
        ctx.arc(sx, sy, 14, -Math.PI / 2, -Math.PI / 2 + (s.alertMeter / 100) * Math.PI * 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Directional sentry chevron body
      ctx.translate(sx, sy);
      ctx.rotate(s.angle + (s.direction > 0 ? Math.PI / 2 : -Math.PI / 2));
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, 6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, -6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }
  }

  function render() {
    // Subtle trail fade
    ctx.fillStyle = "rgba(7, 8, 15, 0.22)";
    ctx.fillRect(0, 0, state.width, state.height);

    const ringRadius = Math.min(state.width, state.height) * 0.48;

    ctx.save();
    ctx.translate(state.cx, state.cy);

    drawRoseWindow(ringRadius);
    drawSentries(ringRadius);

    // Kaleidoscopic mirrored slices for particles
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
      state.fpsAccum = 0;
      state.fpsFrames = 0;
    }

    if (state.running) {
      update(dt);
    }
    render();

    const totalSec = Math.floor(state.elapsedTime);
    const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const secs = String(totalSec % 60).padStart(2, "0");
    hudSpinDisplayEl.textContent = `${state.spinSpeed.toFixed(1)}x`;
    objectiveDisplayEl.textContent = formatObjectives();
    alignmentDisplayEl.textContent = `${state.alignmentOffsetDeg.toFixed(0)}°`;
    severityDisplayEl.textContent = `${Math.round(state.misalignmentSeverity * 100)}%`;
    scoreDisplayEl.textContent = String(state.score);
    timeDisplayEl.textContent = `${mins}:${secs}`;

    requestAnimationFrame(loop);
  }

  function injectFromPointer(clientX, clientY) {
    const x = clientX - state.cx;
    const y = clientY - state.cy;
    for (let i = 0; i < 3; i++) {
      const a = rng() * Math.PI * 2;
      const spd = 25 + rng() * 65;
      spawnParticle(x, y, Math.cos(a) * spd, Math.sin(a) * spd, i);
    }
    advanceGuide(2);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!state.running) return;
    state.pointerDown = true;
    injectFromPointer(e.clientX, e.clientY);
  });

  window.addEventListener("pointerup", () => {
    state.pointerDown = false;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state.pointerDown && state.running) {
      injectFromPointer(e.clientX, e.clientY);
    }
  });

  toggleRunBtn.addEventListener("click", () => {
    if (state.mode === STATES.PLAYING) {
      setState(STATES.PAUSED);
    } else if (state.mode === STATES.PAUSED) {
      setState(STATES.PLAYING);
    }
  });

  resetBtn.addEventListener("click", () => {
    startLevel(state.level);
  });

  hudMenuBtn.addEventListener("click", () => {
    setState(STATES.TITLE);
  });

  startBtn.addEventListener("click", () => {
    startLevel(state.level);
  });

  levelSelectBtn.addEventListener("click", () => {
    setState(STATES.LEVEL_SELECT);
  });

  resumeBtn.addEventListener("click", () => {
    setState(STATES.PLAYING);
  });

  continueBtn.addEventListener("click", () => {
    if (state.level < TOTAL_LEVELS) {
      startLevel(state.level + 1);
    } else {
      setState(STATES.VICTORY);
    }
  });

  restartBtn.addEventListener("click", () => {
    startLevel(state.level);
  });

  mainMenuBtn.addEventListener("click", () => {
    setState(STATES.TITLE);
  });

  levelButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      startLevel(Number(btn.dataset.level));
    });
  });

  symmetryInput.addEventListener("input", () => {
    setSymmetry(Number(symmetryInput.value));
  });

  spinInput.addEventListener("input", () => {
    setSpinSpeed(Number(spinInput.value));
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (!state.running) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setSpinSpeed(state.spinSpeed + delta);
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyP" || e.code === "Escape") {
      if (state.mode === STATES.PLAYING) setState(STATES.PAUSED);
      else if (state.mode === STATES.PAUSED) setState(STATES.PLAYING);
      return;
    }

    if (!state.running) return;
    heldKeys.add(e.code);

    if (e.code === "KeyW" || e.code === "ArrowUp") {
      setSpinSpeed(state.spinSpeed + 0.1);
    } else if (e.code === "KeyS" || e.code === "ArrowDown") {
      setSpinSpeed(state.spinSpeed - 0.1);
    } else if (e.code === "KeyE" || e.code === "BracketRight") {
      setSymmetry(state.symmetry + 1);
    } else if (e.code === "KeyQ" || e.code === "BracketLeft") {
      setSymmetry(state.symmetry - 1);
    }
  });

  window.addEventListener("keyup", (e) => {
    heldKeys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    heldKeys.clear();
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
  setState(STATES.TITLE);
  requestAnimationFrame(loop);
})();
