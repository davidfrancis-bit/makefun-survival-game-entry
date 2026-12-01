// The screenshot scenes behind ?shot=day|night|build|siege. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (gather the nearest node, build a campfire when it can, fight at night),
// so the frame is what a short game really looks like and the same seed always gives
// the same frame.
import { BUILD, DAY, ENEMY, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

function nearestNode(state, kinds) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best ? { target: best, d: bestD } : null;
}

function nearestEnemy(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best ? { target: best, d: bestD } : null;
}

function hasCampfire(state) {
  return state.buildings.some((b) => b.kind === 'campfire');
}

function countBuilding(state, kind) {
  return state.buildings.filter((b) => b.kind === kind).length;
}

/** One autopilot step: returns the input the world should run this tick. */
function autopilot(world, opts) {
  const state = world.state;
  const p = state.player;
  const input = { dx: 0, dy: 0, attack: false, eat: false, place: null, aimX: p.x, aimY: p.y - 40 };
  const inv = state.inv;

  // Eat when hungry (or hurt) and carrying berries.
  if ((p.hunger < 55 || p.hp < 60) && inv.berries > 0) input.eat = true;

  // Build a campfire as soon as it can be afforded, then walls and a torch.
  // The placement spot slowly rotates so a blocked spot is retried elsewhere.
  if (!hasCampfire(state) && inv.wood >= BUILD.campfire.wood && inv.stone >= BUILD.campfire.stone) {
    const a = state.elapsed * 0.9;
    input.place = { type: 'campfire', x: p.x + Math.cos(a) * 80, y: p.y + Math.sin(a) * 80 };
    return input;
  }
  if (opts.fortify && hasCampfire(state)) {
    const fire = state.buildings.find((b) => b.kind === 'campfire');
    if (countBuilding(state, 'wall') < 3 && inv.wood >= BUILD.wall.wood) {
      const a = countBuilding(state, 'wall') * 2.1 + state.elapsed * 0.5;
      input.place = { type: 'wall', x: fire.x + Math.cos(a) * 95, y: fire.y + Math.sin(a) * 95 };
      return input;
    }
    if (countBuilding(state, 'torch') < 2 && inv.wood >= BUILD.torch.wood && inv.stone >= BUILD.torch.stone) {
      const a = countBuilding(state, 'torch') * 3.1 + state.elapsed * 0.3;
      input.place = { type: 'torch', x: fire.x + Math.cos(a) * 70, y: fire.y + Math.sin(a) * 70 };
      return input;
    }
  }

  // At night: hold the campfire. Wolves fear its light, so fight from inside it
  // and never chase into the dark; without a fire, kite and strike at arm's length.
  const night = world.isNight();
  if (night) {
    const fire = state.buildings.find((b) => b.kind === 'campfire');
    const foe = nearestEnemy(state);
    if (fire) {
      const dFire = Math.hypot(fire.x - p.x, fire.y - p.y);
      if (dFire > 70) {
        input.dx = (fire.x - p.x) / dFire;
        input.dy = (fire.y - p.y) / dFire;
        if (foe) {
          input.aimX = foe.target.x;
          input.aimY = foe.target.y;
        }
        return input;
      }
    }
    if (foe) {
      const d = foe.d;
      input.aimX = foe.target.x;
      input.aimY = foe.target.y;
      if (d <= 70) {
        input.attack = true;
      } else if (fire) {
        // Stay put: they come to the fire.
      } else if (d < 110) {
        input.dx = (p.x - foe.target.x) / d;
        input.dy = (p.y - foe.target.y) / d;
      } else {
        input.dx = (foe.target.x - p.x) / d;
        input.dy = (foe.target.y - p.y) / d;
      }
      return input;
    }
  }

  // By day: gather. Trees first for building, then stone, then berries.
  const kinds = inv.wood < 12 ? ['tree'] : inv.stone < 8 ? ['rock'] : inv.berries < 6 ? ['bush'] : ['tree', 'rock', 'bush'];
  const found = nearestNode(state, kinds);
  if (found) {
    const n = found.target;
    const d = found.d;
    input.aimX = n.x;
    input.aimY = n.y;
    if (d > 72) {
      input.dx = (n.x - p.x) / d;
      input.dy = (n.y - p.y) / d;
    } else {
      input.attack = true;
    }
  }
  return input;
}

function runFor(world, seconds, opts) {
  for (let i = 0; i < seconds / SAMPLE; i += 1) {
    world.step(SAMPLE, autopilot(world, opts));
    if (world.state.gameOver) break;
  }
}

/** Put the player beside their campfire so the camp is in frame for the shot. */
function frameCamp(world) {
  const fire = world.state.buildings.find((b) => b.kind === 'campfire');
  if (!fire) return;
  const p = world.state.player;
  p.x = fire.x - 70;
  p.y = fire.y + 50;
  p.face = Math.atan2(fire.y - p.y, fire.x - p.x);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * day: morning gathering, inventory filling. night: first night, campfire lit,
 * wolves closing in. build: a camp with fire, walls and torches by midday.
 * siege: night three, a ring of defences and a pack at the walls.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'night') {
    state.cycle = DAY.dayFraction - 0.16; // late afternoon
    runFor(world, 21, { fortify: true }); // ~3s into the night: the pack has just arrived
    runFor(world, 2, { fortify: false });
  } else if (name === 'build') {
    runFor(world, 50, { fortify: true });
    state.cycle = Math.min(state.cycle, 0.45);
    frameCamp(world);
  } else if (name === 'siege') {
    state.day = 3;
    state.kills = 6;
    state.score = 290; // two survived nights (+200) and six kills
    state.cycle = DAY.dayFraction + 0.1;
    state.inv.wood = 14;
    state.inv.stone = 9;
    state.inv.berries = 5;
    const p = state.player;
    state.buildings.push({ kind: 'campfire', x: p.x + 70, y: p.y + 20, hp: Infinity, maxHp: Infinity });
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      state.buildings.push({ kind: 'wall', x: p.x + 70 + Math.cos(a) * 105, y: p.y + 20 + Math.sin(a) * 105, hp: 120, maxHp: 120 });
    }
    state.buildings.push({ kind: 'torch', x: p.x - 40, y: p.y - 60, hp: Infinity, maxHp: Infinity });
    state.buildings.push({ kind: 'torch', x: p.x + 170, y: p.y + 80, hp: Infinity, maxHp: Infinity });
    const kinds = ['wolf', 'wolf', 'wolf', 'husk', 'husk', 'spitter', 'spitter', 'wolf'];
    kinds.forEach((kind, i) => {
      const a = (i / kinds.length) * Math.PI * 2;
      const d = 300 + (i % 3) * 70;
      const def = ENEMY[kind];
      state.enemies.push({ kind, x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, hp: def.hp, maxHp: def.hp, attackCd: 0, spitCd: 1 + i * 0.3, flash: 0 });
    });
    state.nightSpawned = true;
    state.midSpawned = true;
    runFor(world, 4, { fortify: false });
  } else {
    // day (and anything else): a busy morning of gathering.
    runFor(world, 42, { fortify: false });
    frameCamp(world);
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
