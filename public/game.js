// Battle City (Танчики 1990) — Core 60 FPS Co-Op Game Engine
// Classic 26x26 sub-tile grid (416x416 playfield) + 96px Dendy HUD sidebar = 512x416 canvas.

(() => {
  const FIELD_SIZE = 416;
  const HUD_WIDTH = 96;
  const CANVAS_W = FIELD_SIZE + HUD_WIDTH; // 512
  const CANVAS_H = FIELD_SIZE;             // 416
  const SUB = 16;
  const TANK_SIZE = 32;
  const T = window.TILE;

  const DIR_VEC = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 },
  };
  const DIRS = ['up', 'down', 'left', 'right'];

  const ENEMY_SPECS = {
    basic: { hp: 1, speed: 1.05, bulletSpeed: 3.3, score: 100, fireRate: 85, label: 'ОБЫЧНЫЙ' },
    fast:  { hp: 1, speed: 1.75, bulletSpeed: 3.6, score: 200, fireRate: 78, label: 'БЫСТРЫЙ' },
    power: { hp: 1, speed: 1.15, bulletSpeed: 5.0, score: 300, fireRate: 62, label: 'СКОРОСТР.' },
    armor: { hp: 4, speed: 0.95, bulletSpeed: 3.7, score: 400, fireRate: 70, label: 'БРОНЯ' },
  };

  const POWERUP_KINDS = ['star', 'helmet', 'clock', 'shovel', 'grenade', 'tank'];
  const POWERUP_NAMES = {
    star: 'ЗВЕЗДА!',
    helmet: 'ЩИТ!',
    clock: 'СТОП ВРЕМЯ!',
    shovel: 'БЕТОН БАЗЫ!',
    grenade: 'ГРАНАТА!',
    tank: '+1 ЖИЗНЬ!',
  };

  const BONUS_SPAWN_INDICES = new Set([3, 10, 17]); // 4th, 11th, 18th enemies flash red!

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const audio = new window.RetroAudio();
  const input = new window.InputManager();
  input.onAnyGesture = () => audio.unlock();

  // UI DOM elements
  const pad1Card = document.getElementById('pad-1-card');
  const pad2Card = document.getElementById('pad-2-card');
  const pad1Status = document.getElementById('pad-1-status');
  const pad2Status = document.getElementById('pad-2-status');
  const btnSwap = document.getElementById('btn-swap');
  const btnSound = document.getElementById('btn-sound');
  const btnCrt = document.getElementById('btn-crt');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const btnPause = document.getElementById('btn-pause');
  const cabinetEl = document.getElementById('arcade-cabinet');

  // Persistent high score (safe localStorage fallback)
  let highScore = 20000;
  try {
    const saved = Number(localStorage.getItem('tanki1990_hi'));
    if (saved > highScore) highScore = saved;
  } catch (_) {}

  function saveHighScore(val) {
    if (val > highScore) {
      highScore = val;
      try { localStorage.setItem('tanki1990_hi', String(highScore)); } catch (_) {}
    }
  }

  // Game state
  const state = {
    screen: 'MENU', // MENU, STAGE_INTRO, PLAYING, PAUSED, STAGE_TALLY, GAME_OVER, VICTORY
    tick: 0,

    // Menu options
    menuIndex: 0, // 0: Start/Players, 1: Stage, 2: Friendly Fire, 3: Sound
    playerCount: 2, // Default to 2 players (dad + son!)
    selectedStage: 0, // 0..11
    friendlyFire: 'off', // 'off' (Дружелюбный) | 'classic' (Dendy freeze)

    // Pause menu
    pauseIndex: 0, // 0: Resume, 1: Toggle FF, 2: Swap Pads, 3: Restart Stage, 4: Main Menu

    // Active campaign state
    stageIndex: 0,
    stageName: '',
    grid: [],
    eagleAlive: true,
    enemyQueue: [],
    enemiesSpawnedTotal: 0,
    nextSpawnSlot: 0,
    enemySpawnTimer: 60,
    spawnEffects: [],
    enemies: [],
    players: [],
    bullets: [],
    explosions: [],
    powerups: [],
    popups: [],

    // Global timers
    freezeEnemiesTimer: 0,
    fortifyTimer: 0,
    introTimer: 0,
    stageClearDelay: 0,
    gameOverBannerY: CANVAS_H + 20,
    gameOverTimer: 0,

    // Tally state
    tallyStep: 0,
    tallyTimer: 0,
    tallyDisplay: {
      p1: { basic: 0, fast: 0, power: 0, armor: 0 },
      p2: { basic: 0, fast: 0, power: 0, armor: 0 },
    },
    tallyBonusAwarded: false,
    tallyWinner: 0, // 0 none/tie, 1 p1, 2 p2
  };

  function createPlayer(id, keepStats = null) {
    const spawnX = id === 1 ? 8 * SUB : 16 * SUB;
    const spawnY = 24 * SUB;
    return {
      isPlayer: true,
      playerId: id,
      x: spawnX,
      y: spawnY,
      spawnX,
      spawnY,
      dir: 'up',
      tier: keepStats ? keepStats.tier : 0, // 0..3
      lives: keepStats ? keepStats.lives : 3,
      score: keepStats ? keepStats.score : 0,
      nextExtraLifeAt: keepStats ? keepStats.nextExtraLifeAt : 20000,
      alive: true,
      respawnTimer: 0,
      shieldTimer: 180, // 3s spawn shield
      stunTimer: 0,
      fireCooldown: 0,
      iceSlideTimer: 0,
      iceDir: null,
      treadDist: 0,
      kills: { basic: 0, fast: 0, power: 0, armor: 0 },
    };
  }

  function startNewCampaign() {
    state.stageIndex = state.selectedStage;
    state.players = [createPlayer(1)];
    if (state.playerCount === 2) {
      state.players.push(createPlayer(2));
    }
    loadStage(state.stageIndex, true);
  }

  function loadStage(idx, isFreshCampaign = false) {
    const built = window.buildStageMap(idx);
    state.stageIndex = idx;
    state.stageName = built.name;
    state.grid = built.grid;
    state.enemyQueue = built.queue;
    state.enemiesSpawnedTotal = 0;
    state.nextSpawnSlot = 0;
    state.enemySpawnTimer = 30;
    state.eagleAlive = true;
    state.enemies = [];
    state.bullets = [];
    state.explosions = [];
    state.powerups = [];
    state.popups = [];
    state.spawnEffects = [];
    state.freezeEnemiesTimer = 0;
    state.fortifyTimer = 0;
    state.stageClearDelay = 0;
    state.gameOverBannerY = CANVAS_H + 20;
    state.gameOverTimer = 0;

    // Position surviving players (and revive a fallen teammate with 1 life on next stage for fun co-op!)
    state.players.forEach((p) => {
      p.kills = { basic: 0, fast: 0, power: 0, armor: 0 };
      if (!isFreshCampaign && !p.alive) {
        p.lives = 1;
        p.tier = 0;
      }
      if (p.lives > 0) {
        p.alive = true;
        p.x = p.spawnX;
        p.y = p.spawnY;
        p.dir = 'up';
        p.shieldTimer = 180;
        p.stunTimer = 0;
        p.respawnTimer = 0;
        p.iceSlideTimer = 0;
      }
    });

    state.screen = 'STAGE_INTRO';
    state.introTimer = 125;
    audio.stopEngine();
    audio.playStageStart();
  }

  function addPopup(x, y, text, color = '#ffffff') {
    state.popups.push({
      x: Math.max(24, Math.min(FIELD_SIZE - 24, x)),
      y: Math.max(18, Math.min(FIELD_SIZE - 12, y)),
      text,
      color,
      timer: 55,
    });
  }

  function addScore(player, pts) {
    if (!player) return;
    player.score += pts;
    saveHighScore(player.score);
    if (player.score >= player.nextExtraLifeAt) {
      player.lives = Math.min(9, player.lives + 1);
      player.nextExtraLifeAt += 20000;
      audio.playExtraLife();
      addPopup(player.x + 16, player.y, '1-UP!', '#6bff87');
    }
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function isSolidForTank(tile) {
    return tile === T.BRICK || tile === T.STEEL || tile === T.WATER || tile === T.EAGLE || tile === T.EAGLE_DEAD;
  }

  function canTankStandAt(x, y, ignoreTank = null) {
    if (x < 0 || y < 0 || x + TANK_SIZE > FIELD_SIZE || y + TANK_SIZE > FIELD_SIZE) {
      return false;
    }

    const leftCol = Math.floor(x / SUB);
    const rightCol = Math.floor((x + TANK_SIZE - 0.01) / SUB);
    const topRow = Math.floor(y / SUB);
    const bottomRow = Math.floor((y + TANK_SIZE - 0.01) / SUB);

    for (let r = topRow; r <= bottomRow; r++) {
      for (let c = leftCol; c <= rightCol; c++) {
        if (isSolidForTank(state.grid[r][c])) return false;
      }
    }

    // Tank-to-tank collision (with slight forgiveness so newly spawned tanks can separate cleanly)
    const allTanks = [...state.players.filter((p) => p.alive), ...state.enemies];
    for (const other of allTanks) {
      if (other === ignoreTank) continue;
      // Allow separating if already overlapping
      const currentlyOverlapping = ignoreTank && rectsOverlap(
        ignoreTank.x + 2, ignoreTank.y + 2, TANK_SIZE - 4, TANK_SIZE - 4,
        other.x + 2, other.y + 2, TANK_SIZE - 4, TANK_SIZE - 4
      );
      if (currentlyOverlapping) continue;

      if (rectsOverlap(x + 2, y + 2, TANK_SIZE - 4, TANK_SIZE - 4, other.x + 2, other.y + 2, TANK_SIZE - 4, TANK_SIZE - 4)) {
        return false;
      }
    }

    return true;
  }

  function isTankOnIce(tank) {
    const c = Math.floor((tank.x + 16) / SUB);
    const r = Math.floor((tank.y + 16) / SUB);
    return state.grid[r] && state.grid[r][c] === T.ICE;
  }

  // Smooth NES Battle City tank movement with corner-assist lane alignment!
  function moveTank(tank, dir, speed) {
    const prevAxisHorizontal = tank.dir === 'left' || tank.dir === 'right';
    const nextAxisHorizontal = dir === 'left' || dir === 'right';

    // Snap perpendicular axis when turning 90 degrees so tanks glide cleanly into 32px corridors
    if (prevAxisHorizontal !== nextAxisHorizontal) {
      if (nextAxisHorizontal) {
        const nearestY = Math.round(tank.y / SUB) * SUB;
        if (Math.abs(tank.y - nearestY) <= 9 && canTankStandAt(tank.x, nearestY, tank)) {
          tank.y = nearestY;
        }
      } else {
        const nearestX = Math.round(tank.x / SUB) * SUB;
        if (Math.abs(tank.x - nearestX) <= 9 && canTankStandAt(nearestX, tank.y, tank)) {
          tank.x = nearestX;
        }
      }
    }

    tank.dir = dir;
    const v = DIR_VEC[dir];
    const nx = tank.x + v.x * speed;
    const ny = tank.y + v.y * speed;

    if (canTankStandAt(nx, ny, tank)) {
      tank.x = nx;
      tank.y = ny;
      tank.treadDist += speed;
      return true;
    }

    // Gentle corner-assist nudge if slightly misaligned on a corner
    if (v.x !== 0) {
      const targetY = Math.round(tank.y / SUB) * SUB;
      const diff = targetY - tank.y;
      if (Math.abs(diff) > 0.1 && Math.abs(diff) <= 10) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), speed);
        if (canTankStandAt(tank.x, tank.y + step, tank)) {
          tank.y += step;
          tank.treadDist += Math.abs(step);
          return true;
        }
      }
    } else if (v.y !== 0) {
      const targetX = Math.round(tank.x / SUB) * SUB;
      const diff = targetX - tank.x;
      if (Math.abs(diff) > 0.1 && Math.abs(diff) <= 10) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), speed);
        if (canTankStandAt(tank.x + step, tank.y, tank)) {
          tank.x += step;
          tank.treadDist += Math.abs(step);
          return true;
        }
      }
    }

    return false;
  }

  function fireBullet(tank) {
    const activeOwnBullets = state.bullets.filter((b) => b.owner === tank).length;
    const maxBullets = tank.isPlayer ? (tank.tier >= 2 ? 2 : 1) : 1;
    if (activeOwnBullets >= maxBullets) return false;

    const v = DIR_VEC[tank.dir];
    const speed = tank.isPlayer
      ? (tank.tier >= 1 ? 5.2 : 3.8)
      : ENEMY_SPECS[tank.kind].bulletSpeed;

    state.bullets.push({
      x: tank.x + 16 + v.x * 16,
      y: tank.y + 16 + v.y * 16,
      vx: v.x * speed,
      vy: v.y * speed,
      dir: tank.dir,
      owner: tank,
      isPlayer: tank.isPlayer,
      canBreakSteel: tank.isPlayer && tank.tier >= 3,
      alive: true,
    });

    audio.playShoot(tank.isPlayer);
    return true;
  }

  function spawnExplosion(x, y, big = false) {
    state.explosions.push({
      x,
      y,
      big,
      timer: big ? 28 : 14,
      maxTimer: big ? 28 : 14,
    });
  }

  function spawnPowerup() {
    const kind = POWERUP_KINDS[Math.floor(Math.random() * POWERUP_KINDS.length)];
    // Find a nice visible spot not on top of the eagle
    let px = 32;
    let py = 32;
    for (let tries = 0; tries < 40; tries++) {
      const c = 1 + Math.floor(Math.random() * 23);
      const r = 2 + Math.floor(Math.random() * 20);
      // Avoid water and eagle zone
      if (state.grid[r][c] !== T.WATER && state.grid[r + 1][c] !== T.WATER &&
          state.grid[r][c + 1] !== T.WATER && state.grid[r + 1][c + 1] !== T.WATER) {
        px = c * SUB;
        py = r * SUB;
        break;
      }
    }
    state.powerups.push({
      x: px,
      y: py,
      kind,
      timer: 660, // 11 seconds on map
    });
    audio.playPowerupSpawn();
  }

  function applyPowerup(player, item) {
    addScore(player, 500);
    addPopup(item.x + 16, item.y + 8, POWERUP_NAMES[item.kind] || '+500', '#ffe46b');

    switch (item.kind) {
      case 'star':
        player.tier = Math.min(3, player.tier + 1);
        audio.playPowerupPickup();
        break;
      case 'helmet':
        player.shieldTimer = 600; // 10 seconds
        audio.playPowerupPickup();
        break;
      case 'clock':
        state.freezeEnemiesTimer = 600; // 10 seconds
        audio.playPowerupPickup();
        break;
      case 'shovel':
        state.fortifyTimer = 900; // 15 seconds steel eagle defense
        window.BASE_WALL_COORDS.forEach(([c, r]) => {
          state.grid[r][c] = T.STEEL;
        });
        audio.playPowerupPickup();
        break;
      case 'grenade':
        audio.playBigExplosion();
        state.enemies.forEach((e) => {
          spawnExplosion(e.x + 16, e.y + 16, true);
          player.kills[e.kind]++;
          addScore(player, ENEMY_SPECS[e.kind].score);
        });
        state.enemies = [];
        break;
      case 'tank':
        player.lives = Math.min(9, player.lives + 1);
        audio.playExtraLife();
        break;
      default:
        audio.playPowerupPickup();
        break;
    }
  }

  function destroyEagle() {
    if (!state.eagleAlive) return;
    state.eagleAlive = false;
    state.grid[24][12] = T.EAGLE_DEAD;
    state.grid[24][13] = T.EAGLE_DEAD;
    state.grid[25][12] = T.EAGLE_DEAD;
    state.grid[25][13] = T.EAGLE_DEAD;
    spawnExplosion(13 * SUB, 25 * SUB, true);
    audio.playBigExplosion();
    triggerGameOver();
  }

  function triggerGameOver() {
    if (state.screen === 'GAME_OVER') return;
    state.screen = 'GAME_OVER';
    state.gameOverBannerY = CANVAS_H + 24;
    state.gameOverTimer = 0;
    audio.stopEngine();
    audio.playGameOver();
  }

  function damagePlayer(player) {
    if (!player.alive || player.shieldTimer > 0) return;
    spawnExplosion(player.x + 16, player.y + 16, true);
    audio.playBigExplosion();
    player.alive = false;
    player.lives--;
    player.tier = 0;
    player.stunTimer = 0;

    if (player.lives > 0) {
      player.respawnTimer = 65;
    } else {
      // Check if all players are out of lives
      const anyLeft = state.players.some((p) => p.alive || p.lives > 0);
      if (!anyLeft) {
        triggerGameOver();
      }
    }
  }

  function spawnEnemyFromQueue() {
    const maxOnField = state.playerCount === 2 ? 6 : 4;
    const totalPendingOrActive = state.enemies.length + state.spawnEffects.filter((s) => !s.isPlayer).length;
    if (state.enemyQueue.length === 0 || totalPendingOrActive >= maxOnField) return;

    const spawnPoints = [
      { x: 0, y: 0 },
      { x: 12 * SUB, y: 0 },
      { x: 24 * SUB, y: 0 },
    ];

    for (let attempt = 0; attempt < 3; attempt++) {
      const slot = (state.nextSpawnSlot + attempt) % 3;
      const pt = spawnPoints[slot];
      const blocked = [...state.players.filter((p) => p.alive), ...state.enemies].some((t) =>
        rectsOverlap(pt.x, pt.y, TANK_SIZE, TANK_SIZE, t.x, t.y, TANK_SIZE, TANK_SIZE)
      ) || state.spawnEffects.some((s) => s.x === pt.x && s.y === pt.y);

      if (!blocked) {
        const kind = state.enemyQueue.shift();
        const isBonus = BONUS_SPAWN_INDICES.has(state.enemiesSpawnedTotal);
        state.enemiesSpawnedTotal++;
        state.nextSpawnSlot = (slot + 1) % 3;

        state.spawnEffects.push({
          x: pt.x,
          y: pt.y,
          timer: 42,
          isPlayer: false,
          kind,
          isBonus,
        });
        state.enemySpawnTimer = state.playerCount === 2 ? 120 : 155;
        return;
      }
    }
  }

  function updatePlaying(inp) {
    // Pause check
    if (inp.menu.pause) {
      state.screen = 'PAUSED';
      state.pauseIndex = 0;
      audio.stopEngine();
      audio.playPause();
      return;
    }

    // Global bonus timers
    if (state.freezeEnemiesTimer > 0) state.freezeEnemiesTimer--;

    if (state.fortifyTimer > 0) {
      state.fortifyTimer--;
      if (state.fortifyTimer === 0) {
        window.BASE_WALL_COORDS.forEach(([c, r]) => {
          state.grid[r][c] = T.BRICK;
        });
      } else if (state.fortifyTimer < 180) {
        // Classic warning flash before steel base reverts to brick
        const tileType = Math.floor(state.fortifyTimer / 12) % 2 === 0 ? T.BRICK : T.STEEL;
        window.BASE_WALL_COORDS.forEach(([c, r]) => {
          state.grid[r][c] = tileType;
        });
      }
    }

    // Enemy spawning
    if (state.enemySpawnTimer > 0) {
      state.enemySpawnTimer--;
    } else {
      spawnEnemyFromQueue();
    }

    // Update spawn star animations
    for (let i = state.spawnEffects.length - 1; i >= 0; i--) {
      const s = state.spawnEffects[i];
      s.timer--;
      if (s.timer <= 0) {
        const spec = ENEMY_SPECS[s.kind];
        state.enemies.push({
          isPlayer: false,
          kind: s.kind,
          isBonus: s.isBonus,
          x: s.x,
          y: s.y,
          dir: 'down',
          hp: spec.hp,
          speed: spec.speed,
          aiTurnTimer: 50 + Math.floor(Math.random() * 80),
          aiFireTimer: 35 + Math.floor(Math.random() * spec.fireRate),
          treadDist: 0,
        });
        state.spawnEffects.splice(i, 1);
      }
    }

    // Update players
    let anyPlayerMoving = false;
    state.players.forEach((p, idx) => {
      if (!p.alive) {
        if (p.lives > 0) {
          p.respawnTimer--;
          if (p.respawnTimer <= 0) {
            p.x = p.spawnX;
            p.y = p.spawnY;
            p.dir = 'up';
            p.alive = true;
            p.shieldTimer = 180;
            p.stunTimer = 0;
          }
        }
        return;
      }

      if (p.shieldTimer > 0) p.shieldTimer--;
      if (p.fireCooldown > 0) p.fireCooldown--;
      if (p.stunTimer > 0) {
        p.stunTimer--;
        return;
      }

      let ctrl = idx === 0 ? inp.p1 : inp.p2;
      // In 1-player mode, let arrow keys + Enter also control Player 1 seamlessly!
      if (state.playerCount === 1 && idx === 0) {
        ctrl = {
          dir: ctrl.dir || inp.p1FallbackArrows,
          fire: ctrl.fire || inp.p1FallbackFire,
          fireJustPressed: ctrl.fireJustPressed,
        };
      }

      const speed = 1.68;
      const onIce = isTankOnIce(p);

      if (ctrl.dir) {
        moveTank(p, ctrl.dir, speed);
        anyPlayerMoving = true;
        if (onIce) {
          p.iceDir = ctrl.dir;
          p.iceSlideTimer = 18;
        } else {
          p.iceSlideTimer = 0;
        }
      } else if (p.iceSlideTimer > 0 && p.iceDir) {
        p.iceSlideTimer--;
        moveTank(p, p.iceDir, speed * 0.72);
      }

      if (ctrl.fire && p.fireCooldown <= 0) {
        if (fireBullet(p)) {
          p.fireCooldown = p.tier >= 2 ? 12 : 16;
        }
      }

      // Check power-up pickups
      for (let i = state.powerups.length - 1; i >= 0; i--) {
        const item = state.powerups[i];
        if (rectsOverlap(p.x + 2, p.y + 2, TANK_SIZE - 4, TANK_SIZE - 4, item.x + 2, item.y + 2, 28, 28)) {
          applyPowerup(p, item);
          state.powerups.splice(i, 1);
        }
      }
    });

    audio.updateEngine(true, anyPlayerMoving);

    // Update enemies (unless frozen by Clock bonus)
    if (state.freezeEnemiesTimer === 0) {
      state.enemies.forEach((e) => {
        const moved = moveTank(e, e.dir, e.speed);
        e.aiTurnTimer--;

        if (!moved || e.aiTurnTimer <= 0) {
          // Slight bias downward toward the Eagle base (classic Battle City pressure!)
          const r = Math.random();
          if (r < 0.36) {
            e.dir = 'down';
          } else if (r < 0.56) {
            // Steer horizontally toward center eagle column
            e.dir = e.x < 192 ? 'right' : 'left';
          } else {
            e.dir = DIRS[Math.floor(Math.random() * DIRS.length)];
          }
          e.aiTurnTimer = 45 + Math.floor(Math.random() * 95);
        }

        e.aiFireTimer--;
        if (e.aiFireTimer <= 0) {
          fireBullet(e);
          const spec = ENEMY_SPECS[e.kind];
          e.aiFireTimer = Math.floor(spec.fireRate * (0.65 + Math.random() * 0.7));
        }
      });
    }

    // Update bullets
    for (let i = 0; i < state.bullets.length; i++) {
      const b = state.bullets[i];
      if (!b.alive) continue;

      b.x += b.vx;
      b.y += b.vy;

      // Arena border check
      if (b.x < 2 || b.x > FIELD_SIZE - 2 || b.y < 2 || b.y > FIELD_SIZE - 2) {
        b.alive = false;
        spawnExplosion(Math.max(4, Math.min(FIELD_SIZE - 4, b.x)), Math.max(4, Math.min(FIELD_SIZE - 4, b.y)), false);
        if (b.isPlayer) audio.playHitSteel();
        continue;
      }

      // Tile collision (carves full 2-subtile corridor cleanly!)
      const horiz = b.dir === 'left' || b.dir === 'right';
      const halfW = horiz ? 3 : 7;
      const halfH = horiz ? 7 : 3;

      const minC = Math.max(0, Math.floor((b.x - halfW) / SUB));
      const maxC = Math.min(25, Math.floor((b.x + halfW) / SUB));
      const minR = Math.max(0, Math.floor((b.y - halfH) / SUB));
      const maxR = Math.min(25, Math.floor((b.y + halfH) / SUB));

      let hitBrick = false;
      let hitSteel = false;
      let hitEagle = false;

      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const tile = state.grid[r][c];
          if (tile === T.BRICK) {
            state.grid[r][c] = T.EMPTY;
            hitBrick = true;
          } else if (tile === T.STEEL) {
            if (b.canBreakSteel) {
              state.grid[r][c] = T.EMPTY;
              hitBrick = true;
            }
            hitSteel = true;
          } else if (tile === T.EAGLE) {
            hitEagle = true;
          }
        }
      }

      if (hitEagle) {
        b.alive = false;
        destroyEagle();
        continue;
      }
      if (hitBrick || hitSteel) {
        b.alive = false;
        spawnExplosion(b.x, b.y, false);
        if (hitSteel && !b.canBreakSteel) {
          if (b.isPlayer) audio.playHitSteel();
        } else if (b.isPlayer) {
          audio.playHitBrick();
        }
        continue;
      }

      // Bullet vs Bullet interception
      for (let j = i + 1; j < state.bullets.length; j++) {
        const b2 = state.bullets[j];
        if (!b2.alive || b.isPlayer === b2.isPlayer) continue;
        if (Math.abs(b.x - b2.x) < 8 && Math.abs(b.y - b2.y) < 8) {
          b.alive = false;
          b2.alive = false;
          spawnExplosion((b.x + b2.x) / 2, (b.y + b2.y) / 2, false);
          break;
        }
      }
      if (!b.alive) continue;

      // Player bullet hits enemy
      if (b.isPlayer) {
        for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
          const e = state.enemies[ei];
          if (rectsOverlap(b.x - 3, b.y - 3, 6, 6, e.x + 1, e.y + 1, TANK_SIZE - 2, TANK_SIZE - 2)) {
            b.alive = false;
            if (e.isBonus) {
              e.isBonus = false;
              spawnPowerup();
            }
            e.hp--;
            if (e.hp <= 0) {
              spawnExplosion(e.x + 16, e.y + 16, true);
              audio.playEnemyExplosion();
              const pts = ENEMY_SPECS[e.kind].score;
              if (b.owner && b.owner.isPlayer) {
                b.owner.kills[e.kind]++;
                addScore(b.owner, pts);
              }
              addPopup(e.x + 16, e.y + 12, String(pts), '#ffffff');
              state.enemies.splice(ei, 1);
            } else {
              spawnExplosion(b.x, b.y, false);
              audio.playHitSteel();
            }
            break;
          }
        }
        if (!b.alive) continue;

        // Friendly Fire check (Player bullet vs Teammate!)
        if (state.friendlyFire === 'classic') {
          for (const p of state.players) {
            if (!p.alive || p === b.owner) continue;
            if (rectsOverlap(b.x - 3, b.y - 3, 6, 6, p.x + 2, p.y + 2, TANK_SIZE - 4, TANK_SIZE - 4)) {
              b.alive = false;
              if (p.shieldTimer <= 0) {
                p.stunTimer = 150; // 2.5s classic Dendy stun blink!
                audio.playFriendlyFreeze();
              }
              break;
            }
          }
        }
      } else {
        // Enemy bullet hits player
        for (const p of state.players) {
          if (!p.alive) continue;
          if (rectsOverlap(b.x - 3, b.y - 3, 6, 6, p.x + 2, p.y + 2, TANK_SIZE - 4, TANK_SIZE - 4)) {
            b.alive = false;
            if (p.shieldTimer > 0) {
              spawnExplosion(b.x, b.y, false);
              audio.playHitSteel();
            } else {
              damagePlayer(p);
            }
            break;
          }
        }
      }
    }

    state.bullets = state.bullets.filter((b) => b.alive);

    // Update explosions, powerups, popups
    for (let i = state.explosions.length - 1; i >= 0; i--) {
      state.explosions[i].timer--;
      if (state.explosions[i].timer <= 0) state.explosions.splice(i, 1);
    }

    for (let i = state.powerups.length - 1; i >= 0; i--) {
      state.powerups[i].timer--;
      if (state.powerups[i].timer <= 0) state.powerups.splice(i, 1);
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      state.popups[i].y -= 0.35;
      state.popups[i].timer--;
      if (state.popups[i].timer <= 0) state.popups.splice(i, 1);
    }

    // Check Stage Clear!
    if (state.eagleAlive && state.enemyQueue.length === 0 && state.enemies.length === 0 && state.spawnEffects.length === 0) {
      if (state.stageClearDelay === 0) {
        state.stageClearDelay = 120;
      } else {
        state.stageClearDelay--;
        if (state.stageClearDelay === 0) {
          startStageTally();
        }
      }
    }
  }

  function startStageTally() {
    state.screen = 'STAGE_TALLY';
    state.tallyStep = 0;
    state.tallyTimer = 35;
    state.tallyBonusAwarded = false;
    state.tallyWinner = 0;
    state.tallyDisplay = {
      p1: { basic: 0, fast: 0, power: 0, armor: 0 },
      p2: { basic: 0, fast: 0, power: 0, armor: 0 },
    };
    audio.stopEngine();
    audio.playStageClear();
  }

  function updateStageTally(inp) {
    const kinds = ['basic', 'fast', 'power', 'armor'];
    const p1 = state.players[0];
    const p2 = state.players[1] || null;

    if (state.tallyStep < 4) {
      state.tallyTimer--;
      if (state.tallyTimer <= 0) {
        const k = kinds[state.tallyStep];
        let ticked = false;
        if (p1 && state.tallyDisplay.p1[k] < p1.kills[k]) {
          state.tallyDisplay.p1[k]++;
          ticked = true;
        }
        if (p2 && state.tallyDisplay.p2[k] < p2.kills[k]) {
          state.tallyDisplay.p2[k]++;
          ticked = true;
        }
        if (ticked) {
          audio.playScoreTick();
          state.tallyTimer = 8;
        } else {
          state.tallyStep++;
          state.tallyTimer = 24;
        }
      }
    } else if (!state.tallyBonusAwarded) {
      state.tallyTimer--;
      if (state.tallyTimer <= 0) {
        state.tallyBonusAwarded = true;
        if (p1 && p2) {
          const total1 = p1.kills.basic + p1.kills.fast + p1.kills.power + p1.kills.armor;
          const total2 = p2.kills.basic + p2.kills.fast + p2.kills.power + p2.kills.armor;
          if (total1 > total2) {
            state.tallyWinner = 1;
            addScore(p1, 1000);
            audio.playPowerupPickup();
          } else if (total2 > total1) {
            state.tallyWinner = 2;
            addScore(p2, 1000);
            audio.playPowerupPickup();
          }
        }
        state.tallyTimer = 135;
      }
    } else {
      state.tallyTimer--;
      if (state.tallyTimer <= 0 || inp.menu.confirm) {
        if (state.stageIndex + 1 >= window.TOTAL_STAGES) {
          state.screen = 'VICTORY';
          audio.playExtraLife();
        } else {
          loadStage(state.stageIndex + 1, false);
        }
      }
    }
  }

  function updateMenu(inp) {
    audio.stopEngine();

    if (inp.menu.up) {
      state.menuIndex = (state.menuIndex + 3) % 4;
      audio.playMenuMove();
    } else if (inp.menu.down) {
      state.menuIndex = (state.menuIndex + 1) % 4;
      audio.playMenuMove();
    }

    if (inp.menu.left || inp.menu.right) {
      const delta = inp.menu.right ? 1 : -1;
      if (state.menuIndex === 0) {
        state.playerCount = state.playerCount === 2 ? 1 : 2;
        audio.playMenuMove();
      } else if (state.menuIndex === 1) {
        state.selectedStage = (state.selectedStage + delta + window.TOTAL_STAGES) % window.TOTAL_STAGES;
        audio.playMenuMove();
      } else if (state.menuIndex === 2) {
        state.friendlyFire = state.friendlyFire === 'off' ? 'classic' : 'off';
        audio.playMenuMove();
      } else if (state.menuIndex === 3) {
        audio.toggleMute();
        syncToolbarButtons();
      }
    }

    if (inp.menu.select) {
      input.swapControllers();
      audio.playMenuMove();
    }

    if (inp.menu.confirm) {
      if (state.menuIndex === 0) {
        audio.playMenuConfirm();
        startNewCampaign();
      } else if (state.menuIndex === 1) {
        state.selectedStage = (state.selectedStage + 1) % window.TOTAL_STAGES;
        audio.playMenuMove();
      } else if (state.menuIndex === 2) {
        state.friendlyFire = state.friendlyFire === 'off' ? 'classic' : 'off';
        audio.playMenuMove();
      } else if (state.menuIndex === 3) {
        audio.toggleMute();
        syncToolbarButtons();
      }
    }
  }

  function updatePaused(inp) {
    if (inp.menu.pause) {
      state.screen = 'PLAYING';
      audio.playPause();
      return;
    }

    if (inp.menu.up) {
      state.pauseIndex = (state.pauseIndex + 4) % 5;
      audio.playMenuMove();
    } else if (inp.menu.down) {
      state.pauseIndex = (state.pauseIndex + 1) % 5;
      audio.playMenuMove();
    }

    if (inp.menu.left || inp.menu.right) {
      if (state.pauseIndex === 1) {
        state.friendlyFire = state.friendlyFire === 'off' ? 'classic' : 'off';
        audio.playMenuMove();
      } else if (state.pauseIndex === 2) {
        input.swapControllers();
        audio.playMenuMove();
      }
    }

    if (inp.menu.confirm) {
      if (state.pauseIndex === 0) {
        state.screen = 'PLAYING';
        audio.playPause();
      } else if (state.pauseIndex === 1) {
        state.friendlyFire = state.friendlyFire === 'off' ? 'classic' : 'off';
        audio.playMenuMove();
      } else if (state.pauseIndex === 2) {
        input.swapControllers();
        audio.playMenuMove();
      } else if (state.pauseIndex === 3) {
        audio.playMenuConfirm();
        loadStage(state.stageIndex, false);
      } else if (state.pauseIndex === 4) {
        audio.playMenuConfirm();
        state.screen = 'MENU';
      }
    }
  }

  function updateGameOver(inp) {
    state.gameOverTimer++;
    if (state.gameOverBannerY > CANVAS_H / 2 - 22) {
      state.gameOverBannerY -= 2.4;
    }
    // Keep explosions animating briefly
    for (let i = state.explosions.length - 1; i >= 0; i--) {
      state.explosions[i].timer--;
      if (state.explosions[i].timer <= 0) state.explosions.splice(i, 1);
    }

    if (state.gameOverTimer > 70 && inp.menu.confirm) {
      audio.playMenuConfirm();
      state.screen = 'MENU';
    }
  }

  // ==================== RENDERING ====================

  function drawPixelText(text, x, y, size = 14, color = '#ffffff', align = 'left', withShadow = true) {
    ctx.save();
    ctx.font = `bold ${size}px "Press Start 2P", "Courier New", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    if (withShadow) {
      ctx.fillStyle = '#000000';
      ctx.fillText(text, Math.round(x) + 2, Math.round(y) + 2);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, Math.round(x), Math.round(y));
    ctx.restore();
  }

  function drawPlayfield() {
    // Black battlefield background
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, FIELD_SIZE, FIELD_SIZE);

    // Base terrain (everything except trees)
    for (let r = 0; r < 26; r++) {
      for (let c = 0; c < 26; c++) {
        const tile = state.grid[r][c];
        const x = c * SUB;
        const y = r * SUB;
        if (tile === T.BRICK) window.Sprites.drawBrick(ctx, x, y);
        else if (tile === T.STEEL) window.Sprites.drawSteel(ctx, x, y);
        else if (tile === T.WATER) window.Sprites.drawWater(ctx, x, y, state.tick);
        else if (tile === T.ICE) window.Sprites.drawIce(ctx, x, y);
      }
    }

    // Eagle base (32x32)
    window.Sprites.drawEagle(ctx, 12 * SUB, 24 * SUB, state.eagleAlive);

    // Spawn sparkles
    state.spawnEffects.forEach((s) => window.Sprites.drawSpawnStar(ctx, s.x, s.y, s.timer));

    // Tanks
    state.players.forEach((p) => {
      if (p.alive) window.Sprites.drawTank(ctx, p, state.tick);
    });
    state.enemies.forEach((e) => window.Sprites.drawTank(ctx, e, state.tick));

    // Bullets
    state.bullets.forEach((b) => window.Sprites.drawBullet(ctx, b));

    // Forest canopy drawn OVER tanks & bullets (authentic Dendy ambush!)
    for (let r = 0; r < 26; r++) {
      for (let c = 0; c < 26; c++) {
        if (state.grid[r][c] === T.TREES) {
          window.Sprites.drawTrees(ctx, c * SUB, r * SUB);
        }
      }
    }

    // Power-ups (drawn over trees so players can spot them)
    state.powerups.forEach((item) => window.Sprites.drawPowerup(ctx, item, state.tick));

    // Explosions & score popups
    state.explosions.forEach((exp) => window.Sprites.drawExplosion(ctx, exp));
    state.popups.forEach((pop) => {
      drawPixelText(pop.text, pop.x, pop.y, 10, pop.color, 'center');
    });
  }

  function drawHudSidebar() {
    // Classic warm Dendy gray bezel panel
    ctx.fillStyle = '#737373';
    ctx.fillRect(FIELD_SIZE, 0, HUD_WIDTH, CANVAS_H);
    ctx.fillStyle = '#525252';
    ctx.fillRect(FIELD_SIZE, 0, 2, CANVAS_H);

    // Remaining enemies icon grid (2 columns x 10 rows)
    const remaining = state.enemyQueue.length;
    for (let i = 0; i < remaining; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const ix = FIELD_SIZE + 22 + col * 24;
      const iy = 18 + row * 16;
      // Mini classic black/red enemy tank icon
      ctx.fillStyle = '#141414';
      ctx.fillRect(ix, iy + 2, 14, 10);
      ctx.fillRect(ix + 5, iy, 4, 4);
      ctx.fillStyle = '#c4311d';
      ctx.fillRect(ix + 2, iy + 4, 10, 6);
    }

    // Player 1 lives & stars
    const p1 = state.players[0];
    if (p1) {
      drawPixelText('1P', FIELD_SIZE + 16, 200, 12, '#ffe46b');
      // Mini yellow tank icon
      ctx.fillStyle = '#e8b325';
      ctx.fillRect(FIELD_SIZE + 16, 220, 14, 12);
      ctx.fillRect(FIELD_SIZE + 21, 216, 4, 5);
      drawPixelText(String(Math.max(0, p1.lives)), FIELD_SIZE + 38, 220, 12, '#111111', 'left', false);
      if (p1.tier > 0) {
        drawPixelText('★'.repeat(p1.tier), FIELD_SIZE + 16, 238, 10, '#ffe46b');
      }
    }

    // Player 2 lives & stars
    const p2 = state.players[1];
    if (p2) {
      drawPixelText('2P', FIELD_SIZE + 16, 266, 12, '#7ef796');
      ctx.fillStyle = '#2ec74c';
      ctx.fillRect(FIELD_SIZE + 16, 286, 14, 12);
      ctx.fillRect(FIELD_SIZE + 21, 282, 4, 5);
      drawPixelText(String(Math.max(0, p2.lives)), FIELD_SIZE + 38, 286, 12, '#111111', 'left', false);
      if (p2.tier > 0) {
        drawPixelText('★'.repeat(p2.tier), FIELD_SIZE + 16, 304, 10, '#7ef796');
      }
    }

    // Active status badges (Clock freeze / Steel fortress)
    if (state.freezeEnemiesTimer > 0) {
      drawPixelText('СТОП', FIELD_SIZE + 48, 326, 9, '#99e1ff', 'center');
    } else if (state.fortifyTimer > 0) {
      drawPixelText('БЕТОН', FIELD_SIZE + 48, 326, 9, '#ffffff', 'center');
    }

    // Stage Flag + number
    const fx = FIELD_SIZE + 22;
    const fy = 350;
    ctx.fillStyle = '#141414';
    ctx.fillRect(fx, fy, 4, 30);
    ctx.fillStyle = '#e65022';
    ctx.fillRect(fx + 4, fy + 2, 22, 14);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(fx + 6, fy + 4, 16, 4);
    drawPixelText(String(state.stageIndex + 1).padStart(2, '0'), FIELD_SIZE + 56, 366, 14, '#111111', 'left', false);
  }

  function drawMenu() {
    ctx.fillStyle = '#09090d';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Top score bar (classic Battle City style)
    const p1Score = state.players[0] ? state.players[0].score : 0;
    const p2Score = state.players[1] ? state.players[1].score : 0;
    drawPixelText(`I-${String(p1Score).padStart(6, '0')}`, 24, 18, 10, '#ffe46b');
    drawPixelText(`HI-${String(highScore).padStart(6, '0')}`, CANVAS_W / 2, 18, 10, '#ff8f5e', 'center');
    drawPixelText(`II-${String(p2Score).padStart(6, '0')}`, CANVAS_W - 24, 18, 10, '#7ef796', 'right');

    // Brick-patterned retro title banner: "ТАНЧИКИ 1990"
    ctx.save();
    ctx.fillStyle = '#b8421b';
    ctx.fillRect(36, 54, CANVAS_W - 72, 92);
    ctx.fillStyle = '#5c2614';
    for (let y = 54; y < 146; y += 8) {
      ctx.fillRect(36, y, CANVAS_W - 72, 2);
    }
    ctx.strokeStyle = '#ff9d52';
    ctx.lineWidth = 3;
    ctx.strokeRect(38, 56, CANVAS_W - 76, 88);
    ctx.restore();

    drawPixelText('ТАНЧИКИ', CANVAS_W / 2, 70, 32, '#ffd94a', 'center');
    drawPixelText('DENDY 1990  •  КООПЕРАТИВ', CANVAS_W / 2, 114, 11, '#fff3cc', 'center');

    // Menu rows
    const stagePreview = window.buildStageMap(state.selectedStage);
    const items = [
      {
        label: state.playerCount === 2 ? 'ИГРАТЬ: 2 ИГРОКА (ПАПА + СЫН)' : 'ИГРАТЬ: 1 ИГРОК',
        color: '#6bff87',
      },
      {
        label: `УРОВЕНЬ: ${String(state.selectedStage + 1).padStart(2, '0')} (${stagePreview.name})`,
        color: '#ffe46b',
      },
      {
        label: state.friendlyFire === 'off'
          ? 'ОГОНЬ ПО СВОИМ: ВЫКЛ (БЕЗ ПОМЕХ)'
          : 'ОГОНЬ ПО СВОИМ: КЛАССИКА (DENDY)',
        color: state.friendlyFire === 'off' ? '#7ce3ff' : '#ff9466',
      },
      {
        label: audio.muted ? '8-БИТ ЗВУК: ВЫКЛ' : '8-БИТ ЗВУК: ВКЛ',
        color: '#d8dde6',
      },
    ];

    const startY = 178;
    const rowH = 40;
    items.forEach((item, idx) => {
      const y = startY + idx * rowH;
      const selected = idx === state.menuIndex;

      if (selected) {
        ctx.fillStyle = 'rgba(255, 217, 74, 0.12)';
        ctx.fillRect(36, y - 8, CANVAS_W - 72, 32);
        // Classic yellow tank cursor pointing right!
        window.Sprites.drawTank(ctx, {
          isPlayer: true,
          playerId: 1,
          x: 42,
          y: y - 9,
          dir: 'right',
          tier: 1,
          treadDist: state.tick * 0.6,
          shieldTimer: 0,
          stunTimer: 0,
        }, state.tick);
      }

      drawPixelText(item.label, 84, y, 11, selected ? item.color : '#8b93a6');
    });

    // Bottom prompt
    const blink = Math.floor(state.tick / 26) % 2 === 0;
    drawPixelText(
      '◄ ► ИЗМЕНИТЬ   •   СТАРТ / ENTER — В БОЙ!',
      CANVAS_W / 2,
      362,
      9,
      blink ? '#ffffff' : '#9aa3b5',
      'center'
    );
    drawPixelText(
      'ЗАЩИТИТЕ БАЗУ-ОРЛА И УНИЧТОЖЬТЕ 20 ТАНКОВ ВРАГА',
      CANVAS_W / 2,
      386,
      8,
      '#6c758a',
      'center'
    );
  }

  function drawStageIntro() {
    drawPlayfield();
    drawHudSidebar();

    // Classic gray curtain slide
    const t = state.introTimer;
    let curtainRatio = 1;
    if (t > 95) {
      curtainRatio = (125 - t) / 30; // closing
    } else if (t < 30) {
      curtainRatio = t / 30; // opening
    }
    const h = Math.round((CANVAS_H / 2) * Math.max(0, Math.min(1, curtainRatio)));
    ctx.fillStyle = '#737373';
    ctx.fillRect(0, 0, CANVAS_W, h);
    ctx.fillRect(0, CANVAS_H - h, CANVAS_W, h);

    if (curtainRatio > 0.85) {
      drawPixelText(`УРОВЕНЬ ${String(state.stageIndex + 1).padStart(2, '0')}`, CANVAS_W / 2, CANVAS_H / 2 - 22, 20, '#111111', 'center');
      drawPixelText(state.stageName, CANVAS_W / 2, CANVAS_H / 2 + 12, 12, '#ffe46b', 'center');
    }
  }

  function drawPauseOverlay() {
    drawPlayfield();
    drawHudSidebar();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.76)';
    ctx.fillRect(0, 0, FIELD_SIZE, FIELD_SIZE);

    ctx.fillStyle = '#151822';
    ctx.fillRect(46, 72, FIELD_SIZE - 92, 270);
    ctx.strokeStyle = '#ffd94a';
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 72, FIELD_SIZE - 92, 270);

    drawPixelText('ПАУЗА', FIELD_SIZE / 2, 92, 20, '#ffd94a', 'center');

    const opts = [
      'ПРОДОЛЖИТЬ',
      state.friendlyFire === 'off' ? 'ОГОНЬ ПО СВОИМ: ВЫКЛ' : 'ОГОНЬ ПО СВОИМ: DENDY',
      'ПОМЕНЯТЬ ГЕЙМПАДЫ 1P↔2P',
      'ЗАНОВО УРОВЕНЬ',
      'ГЛАВНОЕ МЕНЮ',
    ];

    opts.forEach((label, i) => {
      const y = 144 + i * 36;
      const sel = i === state.pauseIndex;
      if (sel) {
        drawPixelText('►', 64, y, 11, '#ffd94a');
      }
      drawPixelText(label, 84, y, 10, sel ? '#ffffff' : '#8b93a6');
    });
  }

  function drawStageTally() {
    ctx.fillStyle = '#09090d';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    drawPixelText(`УРОВЕНЬ ${String(state.stageIndex + 1).padStart(2, '0')} ПРОЙДЕН!`, CANVAS_W / 2, 24, 16, '#ffd94a', 'center');

    const p1 = state.players[0];
    const p2 = state.players[1] || null;

    drawPixelText('ИГРОК 1', 120, 64, 12, '#ffe46b', 'center');
    drawPixelText(String(p1 ? p1.score : 0).padStart(6, '0'), 120, 84, 11, '#ffffff', 'center');

    if (p2) {
      drawPixelText('ИГРОК 2', CANVAS_W - 120, 64, 12, '#7ef796', 'center');
      drawPixelText(String(p2.score).padStart(6, '0'), CANVAS_W - 120, 84, 11, '#ffffff', 'center');
    }

    const kinds = ['basic', 'fast', 'power', 'armor'];
    kinds.forEach((k, idx) => {
      const y = 126 + idx * 48;
      const spec = ENEMY_SPECS[k];

      // Center enemy sprite
      window.Sprites.drawTank(ctx, {
        isPlayer: false,
        kind: k,
        hp: spec.hp,
        x: CANVAS_W / 2 - 16,
        y: y - 6,
        dir: 'up',
        treadDist: 0,
        shieldTimer: 0,
        stunTimer: 0,
      }, state.tick);

      // P1 stats
      const c1 = state.tallyDisplay.p1[k];
      drawPixelText(`${String(c1 * spec.score).padStart(4, ' ')}  ${String(c1).padStart(2, ' ')} ◄`, CANVAS_W / 2 - 28, y + 6, 10, '#ffe46b', 'right');

      // P2 stats
      if (p2) {
        const c2 = state.tallyDisplay.p2[k];
        drawPixelText(`► ${String(c2).padStart(2, ' ')}  ${String(c2 * spec.score).padStart(4, ' ')}`, CANVAS_W / 2 + 28, y + 6, 10, '#7ef796', 'left');
      }
    });

    // Totals line
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(60, 322, CANVAS_W - 120, 2);

    const t1 = Object.values(state.tallyDisplay.p1).reduce((a, b) => a + b, 0);
    drawPixelText(`ВСЕГО: ${t1}`, 120, 336, 11, '#ffe46b', 'center');

    if (p2) {
      const t2 = Object.values(state.tallyDisplay.p2).reduce((a, b) => a + b, 0);
      drawPixelText(`ВСЕГО: ${t2}`, CANVAS_W - 120, 336, 11, '#7ef796', 'center');
    }

    if (state.tallyBonusAwarded && state.tallyWinner > 0) {
      const winText = state.tallyWinner === 1 ? 'БОНУС ИГРОКУ 1: +1000!' : 'БОНУС ИГРОКУ 2: +1000!';
      drawPixelText(winText, CANVAS_W / 2, 372, 12, '#ff8f5e', 'center');
    } else if (state.tallyBonusAwarded) {
      drawPixelText('НАЖМИТЕ СТАРТ ДЛЯ СЛЕДУЮЩЕГО УРОВНЯ', CANVAS_W / 2, 376, 9, '#a5b0c7', 'center');
    }
  }

  function drawGameOverOverlay() {
    drawPlayfield();
    drawHudSidebar();

    // Classic rising red GAME OVER text!
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(FIELD_SIZE / 2 - 128, state.gameOverBannerY - 12, 256, 72);
    ctx.strokeStyle = '#e63b1c';
    ctx.lineWidth = 3;
    ctx.strokeRect(FIELD_SIZE / 2 - 128, state.gameOverBannerY - 12, 256, 72);

    drawPixelText('GAME OVER', FIELD_SIZE / 2, state.gameOverBannerY, 22, '#ff4d38', 'center');
    if (state.gameOverTimer > 70) {
      drawPixelText('СТАРТ / ENTER — В МЕНЮ', FIELD_SIZE / 2, state.gameOverBannerY + 34, 9, '#ffe46b', 'center');
    }
  }

  function drawVictory() {
    ctx.fillStyle = '#09090d';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawPixelText('ПОБЕДА!', CANVAS_W / 2, 70, 32, '#ffd94a', 'center');
    drawPixelText('ВСЕ 12 УРОВНЕЙ ПРОЙДЕНЫ!', CANVAS_W / 2, 124, 13, '#7ef796', 'center');

    const p1 = state.players[0];
    const p2 = state.players[1];
    if (p1) drawPixelText(`ИГРОК 1: ${p1.score} ОЧКОВ`, CANVAS_W / 2, 194, 13, '#ffe46b', 'center');
    if (p2) drawPixelText(`ИГРОК 2: ${p2.score} ОЧКОВ`, CANVAS_W / 2, 232, 13, '#7ef796', 'center');

    drawPixelText('ОТЛИЧНАЯ КОМАНДНАЯ РАБОТА!', CANVAS_W / 2, 294, 11, '#ffffff', 'center');
    drawPixelText('НАЖМИТЕ СТАРТ / ENTER', CANVAS_W / 2, 344, 10, '#a5b0c7', 'center');
  }

  // ==================== CONTROLLER DOCK UI SYNC ====================
  let lastDockSig = '';
  function syncControllerDock(inp) {
    const p1 = inp.padSlots[0];
    const p2 = inp.padSlots[1];
    const pulse1 = inp.padPulse[0] > 0;
    const pulse2 = inp.padPulse[1] > 0;

    const sig = `${p1 ? p1.name : 'none'}-${pulse1}|${p2 ? p2.name : 'none'}-${pulse2}|${state.screen}`;
    if (sig === lastDockSig) return;
    lastDockSig = sig;

    if (p1) {
      pad1Card.classList.add('connected');
      pad1Status.textContent = p1.name;
    } else {
      pad1Card.classList.remove('connected');
      pad1Status.textContent = 'Ждём кнопку (или WASD + Пробел)';
    }
    pad1Card.classList.toggle('pulsing', pulse1);

    if (p2) {
      pad2Card.classList.add('connected');
      pad2Status.textContent = p2.name;
    } else {
      pad2Card.classList.remove('connected');
      pad2Status.textContent = 'Ждём кнопку (или Стрелки + Enter)';
    }
    pad2Card.classList.toggle('pulsing', pulse2);

    btnPause.disabled = state.screen !== 'PLAYING' && state.screen !== 'PAUSED';
    btnPause.textContent = state.screen === 'PAUSED' ? '▶ Продолжить' : '⏸ Пауза';
  }

  function syncToolbarButtons() {
    btnSound.textContent = audio.muted ? '🔇 Звук: Выкл' : '🔊 Звук: Вкл';
    btnSound.classList.toggle('active', !audio.muted);
  }

  // Mouse click support on the canvas menu for effortless MacBook trackpad control too!
  canvas.addEventListener('click', (e) => {
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_H;

    if (state.screen === 'MENU') {
      const startY = 170;
      const rowH = 40;
      const idx = Math.floor((cy - startY) / rowH);
      if (idx >= 0 && idx < 4) {
        state.menuIndex = idx;
        if (idx === 0) {
          // Click left/right side toggles 1P/2P? Better: click row 0 starts directly if already selected, or toggles if clicking small area; simplest & best: row 0 starts! Wait — what if user clicks to toggle 1P/2P?
          // If clicking right third of row 0, toggle 1P/2P; otherwise start game!
          if (cx > CANVAS_W - 150) {
            state.playerCount = state.playerCount === 2 ? 1 : 2;
            audio.playMenuMove();
          } else {
            audio.playMenuConfirm();
            startNewCampaign();
          }
        } else if (idx === 1) {
          state.selectedStage = (state.selectedStage + 1) % window.TOTAL_STAGES;
          audio.playMenuMove();
        } else if (idx === 2) {
          state.friendlyFire = state.friendlyFire === 'off' ? 'classic' : 'off';
          audio.playMenuMove();
        } else if (idx === 3) {
          audio.toggleMute();
          syncToolbarButtons();
        }
      }
    } else if (state.screen === 'GAME_OVER' && state.gameOverTimer > 60) {
      audio.playMenuConfirm();
      state.screen = 'MENU';
    } else if (state.screen === 'VICTORY') {
      audio.playMenuConfirm();
      state.screen = 'MENU';
    } else if (state.screen === 'PAUSED') {
      const idx = Math.floor((cy - 138) / 36);
      if (idx >= 0 && idx < 5) {
        state.pauseIndex = idx;
        if (idx === 0) { state.screen = 'PLAYING'; audio.playPause(); }
        else if (idx === 1) { state.friendlyFire = state.friendlyFire === 'off' ? 'classic' : 'off'; audio.playMenuMove(); }
        else if (idx === 2) { input.swapControllers(); audio.playMenuMove(); }
        else if (idx === 3) { audio.playMenuConfirm(); loadStage(state.stageIndex, false); }
        else if (idx === 4) { audio.playMenuConfirm(); state.screen = 'MENU'; }
      }
    }
  });

  // Toolbar button bindings
  btnSwap.addEventListener('click', () => {
    audio.unlock();
    input.swapControllers();
    audio.playMenuMove();
  });

  btnSound.addEventListener('click', () => {
    audio.unlock();
    audio.toggleMute();
    syncToolbarButtons();
  });

  btnCrt.addEventListener('click', () => {
    const on = cabinetEl.classList.toggle('crt-on');
    btnCrt.textContent = on ? '📺 CRT: Вкл' : '📺 CRT: Выкл';
    btnCrt.classList.toggle('active', on);
  });

  btnPause.addEventListener('click', () => {
    audio.unlock();
    if (state.screen === 'PLAYING') {
      state.screen = 'PAUSED';
      state.pauseIndex = 0;
      audio.stopEngine();
      audio.playPause();
    } else if (state.screen === 'PAUSED') {
      state.screen = 'PLAYING';
      audio.playPause();
    }
  });

  btnFullscreen.addEventListener('click', () => {
    const target = document.getElementById('tv-stage');
    if (!document.fullscreenElement) {
      (target.requestFullscreen || target.webkitRequestFullscreen)?.call(target);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    }
  });

  syncToolbarButtons();

  // ==================== FIXED 60 FPS GAME LOOP ====================
  let lastTime = performance.now();
  let accumulator = 0;
  const STEP = 1000 / 60;

  function stepFrame() {
    state.tick++;
    const inp = input.poll();
    syncControllerDock(inp);

    switch (state.screen) {
      case 'MENU':
        updateMenu(inp);
        break;
      case 'STAGE_INTRO':
        state.introTimer--;
        if (state.introTimer <= 0) {
          state.screen = 'PLAYING';
        }
        break;
      case 'PLAYING':
        updatePlaying(inp);
        break;
      case 'PAUSED':
        updatePaused(inp);
        break;
      case 'STAGE_TALLY':
        updateStageTally(inp);
        break;
      case 'GAME_OVER':
        updateGameOver(inp);
        break;
      case 'VICTORY':
        if (inp.menu.confirm) {
          audio.playMenuConfirm();
          state.screen = 'MENU';
        }
        break;
      default:
        break;
    }
  }

  function render() {
    switch (state.screen) {
      case 'MENU':
        drawMenu();
        break;
      case 'STAGE_INTRO':
        drawStageIntro();
        break;
      case 'PLAYING':
        drawPlayfield();
        drawHudSidebar();
        break;
      case 'PAUSED':
        drawPauseOverlay();
        break;
      case 'STAGE_TALLY':
        drawStageTally();
        break;
      case 'GAME_OVER':
        drawGameOverOverlay();
        break;
      case 'VICTORY':
        drawVictory();
        break;
      default:
        break;
    }
  }

  function loop(now) {
    const dt = Math.min(100, now - lastTime);
    lastTime = now;
    accumulator += dt;

    while (accumulator >= STEP) {
      stepFrame();
      accumulator -= STEP;
    }

    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
