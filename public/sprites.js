// Authentic 8-bit Pixel Art Renderer for Battle City (Танчики 1990)
// Crisp nearest-neighbor sprites drawn procedurally at exact 16x16 / 32x32 NES proportions.

window.Sprites = (() => {
  const DIR_ANGLES = {
    up: 0,
    right: Math.PI / 2,
    down: Math.PI,
    left: -Math.PI / 2,
  };

  function drawBrick(ctx, x, y) {
    // Classic terracotta NES brick tile (16x16)
    ctx.fillStyle = '#5c2614'; // dark mortar
    ctx.fillRect(x, y, 16, 16);

    ctx.fillStyle = '#b8421b'; // main brick red-orange
    // Row 1
    ctx.fillRect(x + 1, y + 1, 6, 3);
    ctx.fillRect(x + 8, y + 1, 7, 3);
    // Row 2
    ctx.fillRect(x + 0, y + 5, 3, 3);
    ctx.fillRect(x + 4, y + 5, 7, 3);
    ctx.fillRect(x + 12, y + 5, 4, 3);
    // Row 3
    ctx.fillRect(x + 1, y + 9, 6, 3);
    ctx.fillRect(x + 8, y + 9, 7, 3);
    // Row 4
    ctx.fillRect(x + 0, y + 13, 3, 2);
    ctx.fillRect(x + 4, y + 13, 7, 2);
    ctx.fillRect(x + 12, y + 13, 4, 2);

    // Subtle light highlight on top edge of bricks
    ctx.fillStyle = '#de6d37';
    ctx.fillRect(x + 1, y + 1, 6, 1);
    ctx.fillRect(x + 8, y + 1, 7, 1);
    ctx.fillRect(x + 4, y + 5, 7, 1);
    ctx.fillRect(x + 1, y + 9, 6, 1);
    ctx.fillRect(x + 8, y + 9, 7, 1);
    ctx.fillRect(x + 4, y + 13, 7, 1);
  }

  function drawSteel(ctx, x, y) {
    // Classic beveled NES concrete/steel tile (16x16)
    ctx.fillStyle = '#737373';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, 15, 2);
    ctx.fillRect(x, y, 2, 15);
    ctx.fillStyle = '#404040';
    ctx.fillRect(x + 14, y + 1, 2, 15);
    ctx.fillRect(x + 1, y + 14, 15, 2);
    ctx.fillStyle = '#c4c4c4';
    ctx.fillRect(x + 3, y + 3, 10, 10);
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(x + 4, y + 4, 4, 4);
  }

  function drawWater(ctx, x, y, tick) {
    const phase = Math.floor(tick / 18) % 2;
    ctx.fillStyle = '#1b47b8';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = '#4f91ff';
    const offset = phase * 4;
    ctx.fillRect(x + ((2 + offset) % 12), y + 3, 5, 2);
    ctx.fillRect(x + ((9 - offset + 12) % 12), y + 8, 5, 2);
    ctx.fillRect(x + ((4 + offset) % 12), y + 12, 5, 2);
    ctx.fillStyle = '#99c7ff';
    ctx.fillRect(x + ((3 + offset) % 12), y + 3, 2, 1);
    ctx.fillRect(x + ((5 + offset) % 12), y + 12, 2, 1);
  }

  function drawTrees(ctx, x, y) {
    // Semi-open lush pixel forest canopy drawn ABOVE tanks
    ctx.fillStyle = '#19691f';
    ctx.fillRect(x + 1, y + 1, 14, 14);
    ctx.fillStyle = '#2fa332';
    ctx.fillRect(x + 2, y + 1, 5, 5);
    ctx.fillRect(x + 9, y + 2, 5, 5);
    ctx.fillRect(x + 1, y + 8, 6, 5);
    ctx.fillRect(x + 8, y + 9, 6, 5);
    ctx.fillStyle = '#62d94c';
    ctx.fillRect(x + 3, y + 2, 2, 2);
    ctx.fillRect(x + 10, y + 3, 2, 2);
    ctx.fillRect(x + 3, y + 9, 2, 2);
    ctx.fillRect(x + 10, y + 10, 2, 2);
    // Tiny gaps to glimpse tank underneath
    ctx.clearRect(x + 7, y + 7, 2, 2);
  }

  function drawIce(ctx, x, y) {
    ctx.fillStyle = '#a8c6d8';
    ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = '#d6edf9';
    ctx.fillRect(x + 1, y + 1, 14, 14);
    ctx.fillStyle = '#7ea3ba';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(x + 2 + i * 3, y + 12 - i * 3, 2, 2);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 2, y + 3, 4, 2);
    ctx.fillRect(x + 10, y + 10, 3, 2);
  }

  function drawEagle(ctx, x, y, alive) {
    // Drawn at 32x32 starting at (12*16, 24*16)
    ctx.fillStyle = '#000000';
    ctx.fillRect(x, y, 32, 32);

    if (alive) {
      // Iconic Battle City golden-gray eagle emblem
      ctx.fillStyle = '#8b939c';
      // Wings
      ctx.fillRect(x + 2, y + 6, 8, 14);
      ctx.fillRect(x + 22, y + 6, 8, 14);
      ctx.fillStyle = '#d4dbe0';
      ctx.fillRect(x + 4, y + 8, 6, 10);
      ctx.fillRect(x + 22, y + 8, 6, 10);
      // Feather notches
      ctx.fillStyle = '#000000';
      ctx.fillRect(x + 2, y + 10, 3, 2);
      ctx.fillRect(x + 2, y + 14, 3, 2);
      ctx.fillRect(x + 27, y + 10, 3, 2);
      ctx.fillRect(x + 27, y + 14, 3, 2);
      // Body & Shield
      ctx.fillStyle = '#b4bcc4';
      ctx.fillRect(x + 10, y + 10, 12, 14);
      ctx.fillStyle = '#e5b832';
      ctx.fillRect(x + 12, y + 12, 8, 8);
      // Head & Beak
      ctx.fillStyle = '#e8eef2';
      ctx.fillRect(x + 12, y + 3, 8, 7);
      ctx.fillStyle = '#e5b832';
      ctx.fillRect(x + 15, y + 5, 5, 3);
      ctx.fillStyle = '#111111';
      ctx.fillRect(x + 14, y + 5, 2, 2);
      // Tail & Talons
      ctx.fillStyle = '#d4dbe0';
      ctx.fillRect(x + 10, y + 24, 12, 5);
      ctx.fillStyle = '#e5b832';
      ctx.fillRect(x + 8, y + 25, 4, 4);
      ctx.fillRect(x + 20, y + 25, 4, 4);
    } else {
      // Destroyed base — classic ruined flag/rubble
      ctx.fillStyle = '#4a4a4a';
      ctx.fillRect(x + 4, y + 24, 24, 6);
      ctx.fillStyle = '#7c7c7c';
      ctx.fillRect(x + 8, y + 20, 16, 6);
      ctx.fillRect(x + 14, y + 6, 3, 18); // broken flagpole
      ctx.fillStyle = '#dcdcdc';
      ctx.fillRect(x + 17, y + 7, 10, 7); // white surrender flag
      ctx.fillStyle = '#b8421b';
      ctx.fillRect(x + 6, y + 26, 5, 3);
      ctx.fillRect(x + 20, y + 25, 5, 3);
    }
  }

  function getTankPalette(tank, tick) {
    if (tank.isPlayer) {
      if (tank.playerId === 1) {
        return {
          light: '#ffe46b',
          main: '#e8b325',
          dark: '#9e6810',
          tread: '#6e4508',
          barrel: '#fff1a6',
        };
      }
      return {
        light: '#7ef796',
        main: '#2ec74c',
        dark: '#147a2a',
        tread: '#0c4d1a',
        barrel: '#baffc7',
      };
    }

    // Enemy flashing bonus tank
    if (tank.isBonus && Math.floor(tick / 6) % 2 === 0) {
      return {
        light: '#ff9ca8',
        main: '#e0354b',
        dark: '#8c1424',
        tread: '#570a14',
        barrel: '#ffd6dc',
      };
    }

    if (tank.kind === 'armor') {
      // Classic Battle City armored tank changes color by remaining HP!
      if (tank.hp >= 4) {
        return {
          light: '#7df58c',
          main: '#2ba647',
          dark: '#145e25',
          tread: '#0f3d19',
          barrel: '#d1ffd6',
        };
      }
      if (tank.hp === 3) {
        return {
          light: '#ffe473',
          main: '#d9a426',
          dark: '#8a5d0e',
          tread: '#573a07',
          barrel: '#fff3ba',
        };
      }
      if (tank.hp === 2) {
        return {
          light: '#99e1ff',
          main: '#4898c9',
          dark: '#22597d',
          tread: '#16384f',
          barrel: '#d9f4ff',
        };
      }
    }

    if (tank.kind === 'fast') {
      return {
        light: '#d8f4ff',
        main: '#84b7cc',
        dark: '#466c7d',
        tread: '#2c4652',
        barrel: '#ffffff',
      };
    }

    if (tank.kind === 'power') {
      return {
        light: '#ffd59e',
        main: '#cf823a',
        dark: '#7d4416',
        tread: '#4d280b',
        barrel: '#ffebd1',
      };
    }

    // Basic silver enemy
    return {
      light: '#f0f2f5',
      main: '#aeb5bd',
      dark: '#636a73',
      tread: '#3c4147',
      barrel: '#ffffff',
    };
  }

  function drawTank(ctx, tank, tick) {
    // Freeze blink for classic friendly-fire stun
    if (tank.stunTimer > 0 && Math.floor(tick / 4) % 2 === 0) {
      return;
    }

    const pal = getTankPalette(tank, tick);
    const cx = Math.round(tank.x + 16);
    const cy = Math.round(tank.y + 16);
    const treadPhase = Math.floor(tank.treadDist / 3) % 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_ANGLES[tank.dir] || 0);

    // Draw tank facing UP in local coords (-16..+16)
    // Left & Right treads
    ctx.fillStyle = pal.dark;
    ctx.fillRect(-14, -13, 6, 26);
    ctx.fillRect(8, -13, 6, 26);

    // Tread ribs (animated when moving)
    ctx.fillStyle = pal.tread;
    for (let ry = -12 + treadPhase * 2; ry <= 11; ry += 4) {
      ctx.fillRect(-14, ry, 6, 2);
      ctx.fillRect(8, ry, 6, 2);
    }
    ctx.fillStyle = pal.light;
    ctx.fillRect(-13, -12, 2, 24);
    ctx.fillRect(11, -12, 2, 24);

    // Hull body
    ctx.fillStyle = pal.main;
    ctx.fillRect(-8, -10, 16, 20);
    ctx.fillStyle = pal.light;
    ctx.fillRect(-8, -10, 16, 3);
    ctx.fillRect(-8, -10, 3, 18);
    ctx.fillStyle = pal.dark;
    ctx.fillRect(-8, 8, 16, 3);
    ctx.fillRect(5, -8, 3, 18);

    // Extra visual armor plates for upgraded players / heavy enemy
    const tier = tank.isPlayer ? tank.tier : (tank.kind === 'armor' ? 3 : tank.kind === 'power' ? 2 : 0);
    if (tier >= 2) {
      ctx.fillStyle = pal.light;
      ctx.fillRect(-9, -4, 18, 8);
      ctx.fillStyle = pal.main;
      ctx.fillRect(-7, -2, 14, 6);
    }

    // Turret dome
    ctx.fillStyle = pal.dark;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.fillStyle = pal.light;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.fillStyle = pal.main;
    ctx.fillRect(-3, -3, 6, 6);

    // Cannon barrel (longer/thicker for higher tiers)
    const barrelW = tier >= 3 ? 4 : 3;
    const barrelLen = tier >= 1 ? 15 : 13;
    ctx.fillStyle = pal.barrel;
    ctx.fillRect(-Math.floor(barrelW / 2), -barrelLen, barrelW, barrelLen - 2);
    if (tier >= 3) {
      ctx.fillStyle = pal.dark;
      ctx.fillRect(-3, -15, 6, 3);
      ctx.fillStyle = pal.barrel;
      ctx.fillRect(-2, -15, 4, 2);
    }

    ctx.restore();

    // Invulnerability shield ring (flickering classic white aura)
    if (tank.shieldTimer > 0) {
      const f = Math.floor(tick / 3) % 2;
      ctx.save();
      ctx.strokeStyle = f === 0 ? '#ffffff' : '#6be6ff';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.lineDashOffset = f * 3;
      ctx.strokeRect(Math.round(tank.x) + 1, Math.round(tank.y) + 1, 30, 30);
      ctx.restore();
    }
  }

  function drawSpawnStar(ctx, x, y, timer) {
    // Classic 4-frame expanding/contracting NES spawn sparkle
    const phase = Math.floor(timer / 4) % 4;
    const radii = [4, 8, 12, 8];
    const r = radii[phase];
    const cx = Math.round(x + 16);
    const cy = Math.round(y + 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - r, cy - 2, r * 2, 4);
    ctx.fillRect(cx - 2, cy - r, 4, r * 2);
    ctx.fillStyle = '#ffe46b';
    const d = Math.floor(r * 0.65);
    ctx.fillRect(cx - d, cy - d, d * 2, d * 2);
  }

  function drawPowerup(ctx, item, tick) {
    // Classic blinking 32x32 power-up tile
    if (Math.floor(tick / 8) % 2 === 0 && item.timer < 180) {
      return; // fast blink before disappearing
    }
    if (Math.floor(tick / 14) % 2 === 0 && item.timer >= 180) {
      // gentle shimmer always visible
    }

    const x = Math.round(item.x);
    const y = Math.round(item.y);

    // Classic NES badge frame
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 1, y + 1, 30, 30);
    ctx.fillStyle = '#182436';
    ctx.fillRect(x + 3, y + 3, 26, 26);
    ctx.fillStyle = '#8fa4bf';
    ctx.fillRect(x + 3, y + 3, 26, 2);
    ctx.fillRect(x + 3, y + 3, 2, 26);

    switch (item.kind) {
      case 'star':
        ctx.fillStyle = '#ffd633';
        ctx.fillRect(x + 14, y + 6, 4, 20);
        ctx.fillRect(x + 6, y + 13, 20, 4);
        ctx.fillRect(x + 10, y + 10, 12, 12);
        ctx.fillStyle = '#fff5b8';
        ctx.fillRect(x + 13, y + 12, 6, 6);
        break;
      case 'helmet':
        ctx.fillStyle = '#a8e6ff';
        ctx.fillRect(x + 8, y + 9, 16, 12);
        ctx.fillRect(x + 10, y + 7, 12, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 11, y + 10, 5, 4);
        ctx.fillStyle = '#3b6ea5';
        ctx.fillRect(x + 7, y + 20, 18, 4);
        break;
      case 'clock':
        ctx.fillStyle = '#e8ecf2';
        ctx.fillRect(x + 8, y + 8, 16, 16);
        ctx.fillStyle = '#d9483b';
        ctx.fillRect(x + 10, y + 6, 12, 2);
        ctx.fillRect(x + 10, y + 24, 12, 2);
        ctx.fillStyle = '#182436';
        ctx.fillRect(x + 15, y + 10, 2, 7);
        ctx.fillRect(x + 15, y + 15, 6, 2);
        break;
      case 'shovel':
        ctx.fillStyle = '#d4d9de';
        ctx.fillRect(x + 15, y + 7, 9, 9);
        ctx.fillStyle = '#e09a43';
        ctx.fillRect(x + 9, y + 15, 8, 3);
        ctx.fillRect(x + 7, y + 18, 5, 6);
        break;
      case 'grenade':
        ctx.fillStyle = '#ff6b57';
        ctx.fillRect(x + 10, y + 11, 12, 14);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(x + 13, y + 7, 6, 4);
        ctx.fillRect(x + 18, y + 6, 5, 2);
        ctx.fillStyle = '#8c1d18';
        ctx.fillRect(x + 12, y + 14, 8, 2);
        ctx.fillRect(x + 12, y + 19, 8, 2);
        break;
      case 'tank':
        ctx.fillStyle = '#5ee86e';
        ctx.fillRect(x + 8, y + 12, 16, 12);
        ctx.fillRect(x + 14, y + 7, 4, 8);
        ctx.fillStyle = '#bfffc7';
        ctx.fillRect(x + 12, y + 15, 8, 6);
        break;
      default:
        break;
    }
  }

  function drawExplosion(ctx, exp) {
    const progress = 1 - exp.timer / exp.maxTimer;
    const cx = Math.round(exp.x);
    const cy = Math.round(exp.y);
    const maxR = exp.big ? 28 : 13;
    const r = Math.max(4, Math.round(maxR * Math.sin(progress * Math.PI)));

    ctx.fillStyle = '#e63b1c';
    ctx.fillRect(cx - r, cy - Math.floor(r * 0.6), r * 2, Math.floor(r * 1.2));
    ctx.fillRect(cx - Math.floor(r * 0.6), cy - r, Math.floor(r * 1.2), r * 2);

    const r2 = Math.floor(r * 0.7);
    ctx.fillStyle = '#ffaa1d';
    ctx.fillRect(cx - r2, cy - r2, r2 * 2, r2 * 2);

    const r3 = Math.floor(r * 0.38);
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(cx - r3, cy - r3, r3 * 2, r3 * 2);
  }

  function drawBullet(ctx, b) {
    ctx.fillStyle = '#fff5cc';
    ctx.fillRect(Math.round(b.x - 3), Math.round(b.y - 3), 6, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(b.x - 2), Math.round(b.y - 2), 4, 4);
  }

  return {
    drawBrick,
    drawSteel,
    drawWater,
    drawTrees,
    drawIce,
    drawEagle,
    drawTank,
    drawSpawnStar,
    drawPowerup,
    drawExplosion,
    drawBullet,
  };
})();
