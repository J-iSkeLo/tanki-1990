// Dual Gamepad + Keyboard Input Manager tailored for macOS (Chrome, Safari, Edge, Firefox)
// Supports PS5 DualSense, PS4 DualShock, Xbox, Switch Pro, 8BitDo, and generic USB/BT controllers.

class InputManager {
  constructor() {
    this.keys = new Set();
    this.prevKeys = new Set();
    this.swapped = false;

    this.padSlots = [null, null]; // [P1 gamepad info, P2 gamepad info]
    this.prevPadButtons = [new Set(), new Set()];
    this.prevPadDirs = [null, null];
    this.padPulse = [0, 0]; // frames to highlight pad activity in UI
    this.onAnyGesture = null;

    this._bindEvents();
  }

  _bindEvents() {
    const preventCodes = new Set([
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    ]);

    window.addEventListener('keydown', (e) => {
      if (preventCodes.has(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code) && this.onAnyGesture) {
        this.onAnyGesture();
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    window.addEventListener('gamepadconnected', () => {
      if (this.onAnyGesture) this.onAnyGesture();
      this.poll();
    });

    window.addEventListener('gamepaddisconnected', () => {
      this.poll();
    });
  }

  swapControllers() {
    this.swapped = !this.swapped;
    this.padPulse = [18, 18];
  }

  _friendlyName(rawId) {
    if (!rawId) return 'Геймпад';
    const id = rawId.toLowerCase();
    if (id.includes('dualsense') || id.includes('0ce6') || id.includes('0df2')) return 'PS5 DualSense';
    if (id.includes('dualshock') || id.includes('05c4') || id.includes('09cc') || id.includes('wireless controller')) return 'PS4 DualShock';
    if (id.includes('xbox') || id.includes('045e') || id.includes('xinput')) return 'Xbox Геймпад';
    if (id.includes('8bitdo')) return '8BitDo';
    if (id.includes('pro controller') || id.includes('joy-con') || id.includes('057e')) return 'Nintendo Switch';
    if (id.includes('logitech') || id.includes('046d')) return 'Logitech';
    // Trim vendor/product noise in parentheses
    const cleaned = rawId.replace(/\s*\(.*?\)\s*/g, '').trim();
    return cleaned.length > 18 ? cleaned.slice(0, 17) + '…' : (cleaned || 'USB Геймпад');
  }

  _readGamepad(gp) {
    const state = {
      dir: null,
      fire: false,
      start: false,
      select: false,
      anyActive: false,
      pressedSet: new Set(),
    };

    if (!gp || !gp.connected) return state;

    const btn = (idx) => Boolean(gp.buttons && gp.buttons[idx] && (gp.buttons[idx].pressed || gp.buttons[idx].value > 0.45));

    // Check D-pad buttons (standard mapping: 12=Up, 13=Down, 14=Left, 15=Right)
    let up = btn(12);
    let down = btn(13);
    let left = btn(14);
    let right = btn(15);

    // Check Left Analog Stick (axes 0, 1) with clean dominant-axis snap
    const ax = gp.axes && gp.axes.length > 0 ? gp.axes[0] : 0;
    const ay = gp.axes && gp.axes.length > 1 ? gp.axes[1] : 0;
    const deadzone = 0.36;
    if (!up && !down && !left && !right) {
      if (Math.abs(ax) > deadzone || Math.abs(ay) > deadzone) {
        if (Math.abs(ax) > Math.abs(ay)) {
          if (ax < -deadzone) left = true;
          else if (ax > deadzone) right = true;
        } else {
          if (ay < -deadzone) up = true;
          else if (ay > deadzone) down = true;
        }
      }
    }

    // Support macOS generic USB retro NES/Dendy hat-switch (axis 9)
    if (!up && !down && !left && !right && gp.axes && gp.axes.length >= 10) {
      const hat = gp.axes[9];
      if (hat >= -1.05 && hat <= 1.05) {
        if (hat < -0.75) up = true;
        else if (hat > -0.6 && hat < -0.25) right = true;
        else if (hat > -0.05 && hat < 0.35) down = true;
        else if (hat > 0.55 && hat < 0.9) left = true;
      }
    }

    if (up) state.dir = 'up';
    else if (down) state.dir = 'down';
    else if (left) state.dir = 'left';
    else if (right) state.dir = 'right';

    // Any primary face button or right shoulder/trigger shoots (kid-friendly!)
    if (btn(0) || btn(1) || btn(2) || btn(3) || btn(5) || btn(7)) {
      state.fire = true;
      state.pressedSet.add('fire');
    }

    // Start / Options / Plus (9) or Home (16)
    if (btn(9) || btn(16)) {
      state.start = true;
      state.pressedSet.add('start');
    }

    // Select / Share / Minus (8)
    if (btn(8)) {
      state.select = true;
      state.pressedSet.add('select');
    }

    if (state.dir || state.fire || state.start || state.select) {
      state.anyActive = true;
    } else if (gp.buttons) {
      for (let i = 0; i < gp.buttons.length; i++) {
        if (gp.buttons[i] && gp.buttons[i].pressed) {
          state.anyActive = true;
          break;
        }
      }
    }

    return state;
  }

  poll() {
    const rawPads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((g) => g && g.connected) : [];
    const ordered = this.swapped && rawPads.length >= 2
      ? [rawPads[1], rawPads[0]]
      : [rawPads[0] || null, rawPads[1] || null];

    const padStates = [this._readGamepad(ordered[0]), this._readGamepad(ordered[1])];

    for (let i = 0; i < 2; i++) {
      const gp = ordered[i];
      if (gp) {
        this.padSlots[i] = {
          connected: true,
          index: gp.index,
          name: this._friendlyName(gp.id),
          active: padStates[i].anyActive,
        };
        if (padStates[i].anyActive) {
          this.padPulse[i] = 14;
          if (this.onAnyGesture) this.onAnyGesture();
        }
      } else {
        this.padSlots[i] = null;
      }
      if (this.padPulse[i] > 0) this.padPulse[i]--;
    }

    // Keyboard reading for Player 1 (WASD + Space/F/J) and Player 2 (Arrows + Enter/ShiftRight/M)
    const p1KeyDir = this.keys.has('KeyW') ? 'up'
      : this.keys.has('KeyS') ? 'down'
      : this.keys.has('KeyA') ? 'left'
      : this.keys.has('KeyD') ? 'right' : null;
    const p1KeyFire = this.keys.has('Space') || this.keys.has('KeyF') || this.keys.has('KeyJ');

    const p2KeyDir = this.keys.has('ArrowUp') ? 'up'
      : this.keys.has('ArrowDown') ? 'down'
      : this.keys.has('ArrowLeft') ? 'left'
      : this.keys.has('ArrowRight') ? 'right' : null;
    const p2KeyFire = this.keys.has('Enter') || this.keys.has('ShiftRight') || this.keys.has('KeyM') || this.keys.has('Numpad0');

    // In 1P mode allow arrow keys too as convenience
    const p1 = {
      dir: padStates[0].dir || p1KeyDir,
      fire: padStates[0].fire || p1KeyFire,
      fireJustPressed: (padStates[0].fire && !this.prevPadButtons[0].has('fire')) ||
        (this._keyJustPressed('Space') || this._keyJustPressed('KeyF') || this._keyJustPressed('KeyJ')),
    };

    const p2 = {
      dir: padStates[1].dir || p2KeyDir,
      fire: padStates[1].fire || p2KeyFire,
      fireJustPressed: (padStates[1].fire && !this.prevPadButtons[1].has('fire')) ||
        (this._keyJustPressed('Enter') || this._keyJustPressed('ShiftRight') || this._keyJustPressed('KeyM') || this._keyJustPressed('Numpad0')),
    };

    // Edge-triggered menu & system commands from either controller or keyboard
    const padDirJust = (dir) => {
      for (let i = 0; i < 2; i++) {
        if (padStates[i].dir === dir && this.prevPadDirs[i] !== dir) return true;
      }
      return false;
    };

    const padBtnJust = (name) => {
      for (let i = 0; i < 2; i++) {
        if (padStates[i].pressedSet.has(name) && !this.prevPadButtons[i].has(name)) return true;
      }
      return false;
    };

    const menu = {
      up: padDirJust('up') || this._keyJustPressed('ArrowUp') || this._keyJustPressed('KeyW'),
      down: padDirJust('down') || this._keyJustPressed('ArrowDown') || this._keyJustPressed('KeyS'),
      left: padDirJust('left') || this._keyJustPressed('ArrowLeft') || this._keyJustPressed('KeyA'),
      right: padDirJust('right') || this._keyJustPressed('ArrowRight') || this._keyJustPressed('KeyD'),
      confirm: padBtnJust('fire') || padBtnJust('start') || this._keyJustPressed('Enter') || this._keyJustPressed('Space'),
      pause: padBtnJust('start') || this._keyJustPressed('KeyP') || this._keyJustPressed('Escape'),
      select: padBtnJust('select') || this._keyJustPressed('Tab'),
    };

    // Save previous frame state
    this.prevKeys = new Set(this.keys);
    for (let i = 0; i < 2; i++) {
      this.prevPadButtons[i] = new Set(padStates[i].pressedSet);
      this.prevPadDirs[i] = padStates[i].dir;
    }

    return {
      p1,
      p2,
      p1FallbackArrows: p2KeyDir,
      p1FallbackFire: p2KeyFire,
      menu,
      padSlots: this.padSlots,
      padPulse: [...this.padPulse],
      connectedCount: rawPads.length,
    };
  }

  _keyJustPressed(code) {
    return this.keys.has(code) && !this.prevKeys.has(code);
  }
}

window.InputManager = InputManager;
