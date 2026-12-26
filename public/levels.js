// Classic Battle City 12-stage campaign (13x13 macro grid expanded to 26x26 16px sub-tiles)
// Tile legend for 13x13 macro templates:
// '.' = Empty
// '#' = Full 2x2 Brick
// 'B' = Bottom half Brick (rows 1 of macro)
// 'T' = Top half Brick
// 'L' = Left half Brick
// 'R' = Right half Brick
// '@' = Full 2x2 Steel
// 's' = Bottom half Steel
// 'S' = Top half Steel
// '~' = Water (impassable to tanks, bullets fly over)
// '%' = Forest / Bushes (tanks hide underneath)
// '=' = Ice (slippery!)

window.TILE = {
  EMPTY: 0,
  BRICK: 1,
  STEEL: 2,
  WATER: 3,
  TREES: 4,
  ICE: 5,
  EAGLE: 6,
  EAGLE_DEAD: 7,
};

const MACRO_STAGES = [
  // Stage 1: Classic Battle City Stage 1 — iconic columns & center steel
  {
    name: 'КЛАССИКА',
    enemies: { basic: 16, fast: 4, power: 0, armor: 0 },
    grid: [
      '.............',
      '.#.#.#.#.#.#.',
      '.#.#.#.#.#.#.',
      '.#.#.#@#.#.#.',
      '.#.#.#.#.#.#.',
      '.#.#.....#.#.',
      '#..#.#.#.#..#',
      'S..#.#.#.#..S',
      '.#.#.#.#.#.#.',
      '.#.#.#.#.#.#.',
      '.#.#.....#.#.',
      '.#.#.....#.#.',
      '.............',
    ],
  },
  // Stage 2: Steel Fortress & Forests
  {
    name: 'КРЕПОСТЬ',
    enemies: { basic: 12, fast: 4, power: 2, armor: 2 },
    grid: [
      '.............',
      '..#@.....@#..',
      '..#..###..#..',
      '.%#..#@#..#%.',
      '.%%..###..%%.',
      '....#...#....',
      '.@..#.#.#..@.',
      '.#..#...#..#.',
      '.#..%%.%%..#.',
      '.#..#...#..#.',
      '.##.#...#.##.',
      '.............',
      '.............',
    ],
  },
  // Stage 3: River Crossing
  {
    name: 'ПЕРЕПРАВА',
    enemies: { basic: 10, fast: 6, power: 2, armor: 2 },
    grid: [
      '.............',
      '.##..###..##.',
      '.#...#@#...#.',
      '....%...%....',
      '~~~..###..~~~',
      '~~~..###..~~~',
      '..%..#.#..%..',
      '.##..#.#..##.',
      '.#@.......@#.',
      '.##..###..##.',
      '....#...#....',
      '.#.........#.',
      '.............',
    ],
  },
  // Stage 4: Brick Labyrinth
  {
    name: 'ЛАБИРИНТ',
    enemies: { basic: 8, fast: 4, power: 6, armor: 2 },
    grid: [
      '.............',
      '.####.#.####.',
      '.#....#....#.',
      '.#.@@.#.@@.#.',
      '.#....#....#.',
      '.###..#..###.',
      '.....@@@.....',
      '.###..#..###.',
      '.#....#....#.',
      '.#.##.#.##.#.',
      '.#.........#.',
      '.##.......##.',
      '.............',
    ],
  },
  // Stage 5: Frozen Lake (Ice + Ambush)
  {
    name: 'ЛЕДЯНОЙ БОЙ',
    enemies: { basic: 6, fast: 8, power: 4, armor: 2 },
    grid: [
      '.............',
      '.%..=====..%.',
      '.#..=###=..#.',
      '.#..=#@#=..#.',
      '.%..=====..%.',
      '..@.......@..',
      '.###.===.###.',
      '.#.#.===.#.#.',
      '..%..===..%..',
      '.#..##.##..#.',
      '.#.........#.',
      '..#.......#..',
      '.............',
    ],
  },
  // Stage 6: Twin Islands
  {
    name: 'ОСТРОВА',
    enemies: { basic: 6, fast: 4, power: 6, armor: 4 },
    grid: [
      '.............',
      '.#@..###..@#.',
      '.....#.#.....',
      '.~~..#.#..~~.',
      '.~~..@@@..~~.',
      '.~~.......~~.',
      '..%%.#.#.%%..',
      '.##..#.#..##.',
      '.#...###...#.',
      '.#.@.....@.#.',
      '.#.........#.',
      '.#.........#.',
      '.............',
    ],
  },
  // Stage 7: Forest Ambush
  {
    name: 'ЗАСАДА В ЛЕСУ',
    enemies: { basic: 4, fast: 8, power: 4, armor: 4 },
    grid: [
      '.............',
      '.%%%.###.%%%.',
      '.%#%.#.#.%#%.',
      '.%%%.#.#.%%%.',
      '....@@.@@....',
      '.##.%%%%%.##.',
      '.#@.%%#%%.@#.',
      '.##.%%%%%.##.',
      '....#...#....',
      '.%%.#.#.#.%%.',
      '.#..#...#..#.',
      '.#.........#.',
      '.............',
    ],
  },
  // Stage 8: Iron Wall
  {
    name: 'ЖЕЛЕЗНЫЙ ЩИТ',
    enemies: { basic: 4, fast: 4, power: 6, armor: 6 },
    grid: [
      '.............',
      '..#..###..#..',
      '.@#..#.#..#@.',
      '..#..#.#..#..',
      '.@@.##.##.@@.',
      '....#...#....',
      '.##.@.#.@.##.',
      '.#....#....#.',
      '.#..##@##..#.',
      '.#..#...#..#.',
      '.##.......##.',
      '.............',
      '.............',
    ],
  },
  // Stage 9: Canal Siege
  {
    name: 'КАНАЛЫ',
    enemies: { basic: 2, fast: 6, power: 6, armor: 6 },
    grid: [
      '.............',
      '.##..###..##.',
      '.#...#@#...#.',
      '~~~..###..~~~',
      '.==.......==.',
      '.##.~~.~~.##.',
      '.##.~~.~~.##.',
      '.%....#....%.',
      '.#..#####..#.',
      '.#..#...#..#.',
      '.@.........@.',
      '.............',
      '.............',
    ],
  },
  // Stage 10: Heavy Armor Division
  {
    name: 'БРОНЕКУЛАК',
    enemies: { basic: 2, fast: 4, power: 6, armor: 8 },
    grid: [
      '.............',
      '.###.#.#.###.',
      '.#@#.#.#.#@#.',
      '.###.....###.',
      '....@@.@@....',
      '.%..#...#..%.',
      '.%.##@@@##.%.',
      '.%..#...#..%.',
      '....#...#....',
      '.##.#.#.#.##.',
      '.#.........#.',
      '.#.........#.',
      '.............',
    ],
  },
  // Stage 11: Arctic Bastion
  {
    name: 'СЕВЕРНЫЙ ФОРТ',
    enemies: { basic: 0, fast: 6, power: 6, armor: 8 },
    grid: [
      '.............',
      '.===.###.===.',
      '.=#=.#@#.=#=.',
      '.===.###.===.',
      '.~~.......~~.',
      '..@.##.##.@..',
      '.%%.#===#.%%.',
      '.##.#===#.##.',
      '.#..##.##..#.',
      '.@.........@.',
      '.#.........#.',
      '.............',
      '.............',
    ],
  },
  // Stage 12: Final Citadel
  {
    name: 'ЦИТАДЕЛЬ',
    enemies: { basic: 0, fast: 4, power: 6, armor: 10 },
    grid: [
      '.............',
      '.#@..###..@#.',
      '.##..#@#..##.',
      '....#####....',
      '.~~.%@@@%.~~.',
      '.==.%.#.%===.',
      '.##..###..##.',
      '.#@..#.#..@#.',
      '.##..#.#..##.',
      '....##.##....',
      '.%.........%.',
      '.#.........#.',
      '.............',
    ],
  },
];

// Protective wall sub-tile coordinates around the Eagle at (12..13, 24..25)
window.BASE_WALL_COORDS = [
  [11, 25],
  [11, 24],
  [11, 23],
  [12, 23],
  [13, 23],
  [14, 23],
  [14, 24],
  [14, 25],
];

window.TOTAL_STAGES = MACRO_STAGES.length;

window.buildStageMap = function buildStageMap(stageIndex) {
  const def = MACRO_STAGES[stageIndex % MACRO_STAGES.length];
  const T = window.TILE;
  const grid = Array.from({ length: 26 }, () => new Array(26).fill(T.EMPTY));

  for (let mr = 0; mr < 13; mr++) {
    const rowStr = def.grid[mr] || '.............';
    for (let mc = 0; mc < 13; mc++) {
      const ch = rowStr[mc] || '.';
      const r = mr * 2;
      const c = mc * 2;

      switch (ch) {
        case '#':
          grid[r][c] = T.BRICK;
          grid[r][c + 1] = T.BRICK;
          grid[r + 1][c] = T.BRICK;
          grid[r + 1][c + 1] = T.BRICK;
          break;
        case 'T':
          grid[r][c] = T.BRICK;
          grid[r][c + 1] = T.BRICK;
          break;
        case 'B':
          grid[r + 1][c] = T.BRICK;
          grid[r + 1][c + 1] = T.BRICK;
          break;
        case 'L':
          grid[r][c] = T.BRICK;
          grid[r + 1][c] = T.BRICK;
          break;
        case 'R':
          grid[r][c + 1] = T.BRICK;
          grid[r + 1][c + 1] = T.BRICK;
          break;
        case '@':
          grid[r][c] = T.STEEL;
          grid[r][c + 1] = T.STEEL;
          grid[r + 1][c] = T.STEEL;
          grid[r + 1][c + 1] = T.STEEL;
          break;
        case 'S':
          grid[r][c] = T.STEEL;
          grid[r][c + 1] = T.STEEL;
          break;
        case 's':
          grid[r + 1][c] = T.STEEL;
          grid[r + 1][c + 1] = T.STEEL;
          break;
        case '~':
          grid[r][c] = T.WATER;
          grid[r][c + 1] = T.WATER;
          grid[r + 1][c] = T.WATER;
          grid[r + 1][c + 1] = T.WATER;
          break;
        case '%':
          grid[r][c] = T.TREES;
          grid[r][c + 1] = T.TREES;
          grid[r + 1][c] = T.TREES;
          grid[r + 1][c + 1] = T.TREES;
          break;
        case '=':
          grid[r][c] = T.ICE;
          grid[r][c + 1] = T.ICE;
          grid[r + 1][c] = T.ICE;
          grid[r + 1][c + 1] = T.ICE;
          break;
        default:
          break;
      }
    }
  }

  // Always guarantee clear spawn zones (3 enemy + 2 player)
  const clear2x2 = (sc, sr) => {
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        grid[sr + dy][sc + dx] = T.EMPTY;
      }
    }
  };
  clear2x2(0, 0);   // Enemy spawn left
  clear2x2(12, 0);  // Enemy spawn center
  clear2x2(24, 0);  // Enemy spawn right
  clear2x2(8, 24);  // Player 1 spawn
  clear2x2(16, 24); // Player 2 spawn
  // Also keep exit directly above player spawns walkable if solid
  [8, 9, 16, 17].forEach((c) => {
    if (grid[23][c] === T.STEEL || grid[23][c] === T.WATER) {
      grid[23][c] = T.EMPTY;
    }
  });

  // Stamp Eagle at (12..13, 24..25) and surrounding brick fortress
  grid[24][12] = T.EAGLE;
  grid[24][13] = T.EAGLE;
  grid[25][12] = T.EAGLE;
  grid[25][13] = T.EAGLE;
  window.BASE_WALL_COORDS.forEach(([c, r]) => {
    grid[r][c] = T.BRICK;
  });

  // Build ordered 20-enemy queue (interleaved nicely for fun pacing)
  const counts = { ...def.enemies };
  const queue = [];
  const types = ['basic', 'fast', 'power', 'armor'];
  let total = counts.basic + counts.fast + counts.power + counts.armor;
  // Interleave so stages start approachable and ramp up
  let guard = 0;
  while (queue.length < total && guard < 200) {
    guard++;
    for (const t of types) {
      if (counts[t] > 0) {
        // Delay armor tanks slightly until wave progresses
        if (t === 'armor' && queue.length < 3 && (counts.basic + counts.fast + counts.power > 0)) {
          continue;
        }
        queue.push(t);
        counts[t]--;
      }
    }
  }

  return {
    name: def.name,
    grid,
    queue,
  };
};
