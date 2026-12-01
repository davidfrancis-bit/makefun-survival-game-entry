// The simulation: one fixed-step world. The player gathers wood, stone and berries,
// builds a campfire, walls and torches, eats to stay fed, and survives nights when
// wolves, husks and spitters come out. Days survived and kills are the score.
import { BUILD, DAY, EAT, ENEMY, NIGHT_SPAWN, NODE, PLAYER, WORLD } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_PICKUP = 4;
export const EVENT_BUILD = 8;
export const EVENT_NIGHT = 16;
export const EVENT_DAWN = 32;
export const EVENT_EAT = 64;
export const EVENT_CHOP = 128;
export const EVENT_KILL = 256;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return Math.abs(d);
}

export function createWorld(random) {
  const state = {
    player: { x: WORLD.width / 2, y: WORLD.height / 2, hp: PLAYER.maxHp, hunger: PLAYER.maxHunger, face: -Math.PI / 2, attackCd: 0, swing: 0, swingAngle: 0, hurtFlash: 0 },
    inv: { wood: 0, stone: 0, berries: 0 },
    nodes: [],
    buildings: [],
    enemies: [],
    projectiles: [],
    floats: [],
    respawns: [],
    decor: [],
    day: 1,
    cycle: 0, // 0..1 through the day/night cycle; < DAY.dayFraction is daylight
    nightSpawned: false,
    midSpawned: false,
    kills: 0,
    gathered: 0,
    score: 0,
    gameOver: false,
    overReason: '',
    elapsed: 0,
    message: '',
    messageT: 0,
  };

  function scatter(kind, count, radius) {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 20; tries += 1) {
        x = 80 + random() * (WORLD.width - 160);
        y = 80 + random() * (WORLD.height - 160);
        if (dist(x, y, state.player.x, state.player.y) > 220) break;
      }
      const def = NODE[kind];
      state.nodes.push({ kind, x, y, hp: def.hp, maxHp: def.hp, radius: def.radius });
    }
  }

  function reset() {
    state.player.x = WORLD.width / 2;
    state.player.y = WORLD.height / 2;
    state.player.hp = PLAYER.maxHp;
    state.player.hunger = PLAYER.maxHunger;
    state.player.face = -Math.PI / 2;
    state.player.attackCd = 0;
    state.player.swing = 0;
    state.player.hurtFlash = 0;
    state.inv = { wood: 0, stone: 0, berries: 0 };
    state.nodes = [];
    state.buildings = [];
    state.enemies = [];
    state.projectiles = [];
    state.floats = [];
    state.respawns = [];
    state.decor = [];
    state.day = 1;
    state.cycle = 0.08; // morning
    state.nightSpawned = false;
    state.midSpawned = false;
    state.kills = 0;
    state.gathered = 0;
    state.score = 0;
    state.gameOver = false;
    state.overReason = '';
    state.elapsed = 0;
    state.message = '';
    state.messageT = 0;
    scatter('tree', 64, NODE.tree.radius);
    scatter('rock', 30, NODE.rock.radius);
    scatter('bush', 26, NODE.bush.radius);
    for (let i = 0; i < 260; i += 1) {
      state.decor.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        kind: random() < 0.6 ? 'tuft' : random() < 0.5 ? 'pebble' : 'flower',
        s: 0.6 + random() * 0.9,
      });
    }
  }

  function isNight() {
    return state.cycle >= DAY.dayFraction;
  }

  function spawnEnemy(kind) {
    // Appear off-screen from the player, inside the world.
    const angle = random() * TAU;
    const d = 560 + random() * 160;
    let x = state.player.x + Math.cos(angle) * d;
    let y = state.player.y + Math.sin(angle) * d;
    x = Math.max(60, Math.min(WORLD.width - 60, x));
    y = Math.max(60, Math.min(WORLD.height - 60, y));
    const def = ENEMY[kind];
    state.enemies.push({ kind, x, y, hp: def.hp, maxHp: def.hp, attackCd: 0, spitCd: 1 + random(), flash: 0 });
  }

  function spawnNightWave() {
    const count = Math.min(NIGHT_SPAWN.base + (state.day - 1) * NIGHT_SPAWN.perNight, NIGHT_SPAWN.cap);
    const kinds = ['wolf', 'wolf', 'husk', 'spitter'];
    for (let i = 0; i < count; i += 1) {
      const kind = state.day === 1 && i < 2 ? 'wolf' : kinds[Math.floor(random() * kinds.length)];
      spawnEnemy(kind);
    }
    state.message = `Night ${state.day} — they are coming!`;
    state.messageT = 4;
  }

  function addFloat(x, y, text, colour) {
    state.floats.push({ x, y, text, colour, life: 1.1 });
  }

  function hurtPlayer(dmg, events) {
    if (state.gameOver) return events;
    state.player.hp -= dmg;
    state.player.hurtFlash = 0.35;
    events |= EVENT_HIT;
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.gameOver = true;
      state.overReason = `You fell on night ${state.day}.`;
      events |= EVENT_OVER;
    }
    return events;
  }

  function tryPlace(type, wx, wy) {
    const def = BUILD[type];
    if (!def) return false;
    if (state.inv.wood < def.wood || state.inv.stone < def.stone) {
      state.message = `Need ${def.wood} wood${def.stone ? ` + ${def.stone} stone` : ''} for a ${def.name}.`;
      state.messageT = 2.5;
      return false;
    }
    if (wx < 40 || wy < 40 || wx > WORLD.width - 40 || wy > WORLD.height - 40) return false;
    for (const b of state.buildings) if (dist(wx, wy, b.x, b.y) < 70) return false;
    for (const n of state.nodes) if (dist(wx, wy, n.x, n.y) < 60) return false;
    if (dist(wx, wy, state.player.x, state.player.y) < 50) return false;
    state.inv.wood -= def.wood;
    state.inv.stone -= def.stone;
    state.buildings.push({ kind: type, x: wx, y: wy, hp: def.hp ?? Infinity, maxHp: def.hp ?? Infinity });
    addFloat(wx, wy - 24, def.name, '#ffd27a');
    return true;
  }

  function swingAxe(events) {
    const p = state.player;
    if (p.attackCd > 0) return events;
    p.attackCd = PLAYER.attackCooldown;
    p.swing = 0.22;
    p.swingAngle = p.face;
    let hitSomething = false;
    // Enemies first: the nearest one inside range and the swing arc.
    let bestEnemy = null;
    let bestD = Infinity;
    for (const e of state.enemies) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d > PLAYER.attackRange + ENEMY[e.kind].radius) continue;
      if (angleDiff(Math.atan2(e.y - p.y, e.x - p.x), p.face) > PLAYER.attackArc) continue;
      if (d < bestD) {
        bestD = d;
        bestEnemy = e;
      }
    }
    if (bestEnemy) {
      const def = ENEMY[bestEnemy.kind];
      bestEnemy.hp -= PLAYER.swingDamage;
      bestEnemy.flash = 0.15;
      const a = Math.atan2(bestEnemy.y - p.y, bestEnemy.x - p.x);
      bestEnemy.x += Math.cos(a) * 26;
      bestEnemy.y += Math.sin(a) * 26;
      addFloat(bestEnemy.x, bestEnemy.y - 24, `-${PLAYER.swingDamage}`, '#ffcf5c');
      events |= EVENT_CHOP;
      if (bestEnemy.hp <= 0) {
        state.enemies.splice(state.enemies.indexOf(bestEnemy), 1);
        state.kills += 1;
        state.score += def.score;
        addFloat(bestEnemy.x, bestEnemy.y, `+${def.score}`, '#9be37a');
        events |= EVENT_KILL;
      }
      return events;
    }
    // Then resource nodes.
    let bestNode = null;
    bestD = Infinity;
    for (const n of state.nodes) {
      const d = dist(p.x, p.y, n.x, n.y);
      if (d > PLAYER.attackRange + n.radius) continue;
      if (angleDiff(Math.atan2(n.y - p.y, n.x - p.x), p.face) > PLAYER.attackArc) continue;
      if (d < bestD) {
        bestD = d;
        bestNode = n;
      }
    }
    if (bestNode) {
      bestNode.hp -= PLAYER.chopDamage;
      hitSomething = true;
      events |= EVENT_CHOP;
      if (bestNode.hp <= 0) {
        const def = NODE[bestNode.kind];
        if (bestNode.kind === 'tree') {
          state.inv.wood += def.yieldWood;
          addFloat(bestNode.x, bestNode.y - 20, `+${def.yieldWood} wood`, '#e8b64c');
        } else if (bestNode.kind === 'rock') {
          state.inv.stone += def.yieldStone;
          addFloat(bestNode.x, bestNode.y - 20, `+${def.yieldStone} stone`, '#cfd3da');
        } else {
          state.inv.berries += def.yieldBerries;
          addFloat(bestNode.x, bestNode.y - 20, `+${def.yieldBerries} berries`, '#ff7d9c');
        }
        state.gathered += 1;
        state.score += 2;
        state.respawns.push({ kind: bestNode.kind, t: 18 + random() * 10 });
        state.nodes.splice(state.nodes.indexOf(bestNode), 1);
        events |= EVENT_PICKUP;
      }
    }
    if (!hitSomething) events |= EVENT_CHOP; // a whiff still swings
    return events;
  }

  function step(dt, input) {
    let events = 0;
    if (state.gameOver) return events;
    state.elapsed += dt;
    const p = state.player;

    // --- clock: day into night, night into a new day ---
    const wasNight = isNight();
    state.cycle += dt / DAY.length;
    if (state.cycle >= 1) {
      state.cycle -= 1;
      state.day += 1;
      state.nightSpawned = false;
      state.midSpawned = false;
      state.score += 100;
      state.message = `Day ${state.day} — you survived the night! (+100)`;
      state.messageT = 4;
      events |= EVENT_DAWN;
    }
    const night = isNight();
    if (night && !wasNight && !state.nightSpawned) {
      state.nightSpawned = true;
      spawnNightWave();
      events |= EVENT_NIGHT;
    }
    if (night && !state.midSpawned && state.cycle > DAY.dayFraction + (1 - DAY.dayFraction) / 2) {
      state.midSpawned = true;
      spawnEnemy(state.day === 1 ? 'wolf' : 'husk');
      spawnEnemy('wolf');
    }

    // --- movement ---
    const speed = PLAYER.speed * (input.sprint ? 1.35 : 1);
    p.x = Math.max(24, Math.min(WORLD.width - 24, p.x + input.dx * speed * dt));
    p.y = Math.max(24, Math.min(WORLD.height - 24, p.y + input.dy * speed * dt));
    if (input.dx !== 0 || input.dy !== 0) p.face = Math.atan2(input.dy, input.dx);
    if (input.aimX !== undefined) {
      const ax = input.aimX - p.x;
      const ay = input.aimY - p.y;
      if (Math.hypot(ax, ay) > 8) p.face = Math.atan2(ay, ax);
    }
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.swing = Math.max(0, p.swing - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    // --- hunger, starvation, fireside rest ---
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) {
      p.hp -= PLAYER.starveDps * dt;
      if (p.hp <= 0) {
        p.hp = 0;
        state.gameOver = true;
        state.overReason = 'You starved. Keep berries close.';
        events |= EVENT_OVER;
        return events;
      }
    }
    let nearFire = false;
    for (const b of state.buildings) {
      if (b.kind === 'campfire' && dist(p.x, p.y, b.x, b.y) < 130) nearFire = true;
    }
    if (nearFire && p.hp < PLAYER.maxHp && p.hunger > 0) {
      p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.firesideRegen * dt);
    }

    if (input.eat && state.inv.berries > 0) {
      state.inv.berries -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + EAT.berryHunger);
      p.hp = Math.min(PLAYER.maxHp, p.hp + EAT.berryHeal);
      addFloat(p.x, p.y - 28, `+${EAT.berryHunger} food`, '#ff7d9c');
      events |= EVENT_EAT;
    }

    if (input.attack) events = swingAxe(events);
    if (input.place) {
      if (tryPlace(input.place.type, input.place.x, input.place.y)) events |= EVENT_BUILD;
    }

    // --- node regrowth ---
    for (let i = state.respawns.length - 1; i >= 0; i -= 1) {
      state.respawns[i].t -= dt;
      if (state.respawns[i].t <= 0) {
        const kind = state.respawns[i].kind;
        const def = NODE[kind];
        let x = 80 + random() * (WORLD.width - 160);
        let y = 80 + random() * (WORLD.height - 160);
        if (dist(x, y, p.x, p.y) < 200) {
          x = WORLD.width - x;
          y = WORLD.height - y;
        }
        state.nodes.push({ kind, x, y, hp: def.hp, maxHp: def.hp, radius: def.radius });
        state.respawns.splice(i, 1);
      }
    }

    // --- enemies ---
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      const def = ENEMY[e.kind];
      e.flash = Math.max(0, e.flash - dt);
      e.attackCd = Math.max(0, e.attackCd - dt);
      e.spitCd = Math.max(0, e.spitCd - dt);
      const dPlayer = dist(e.x, e.y, p.x, p.y);
      // Wolves keep clear of a lit campfire.
      let tx = p.x;
      let ty = p.y;
      if (e.kind === 'wolf') {
        for (const b of state.buildings) {
          if (b.kind === 'campfire' && dist(e.x, e.y, b.x, b.y) < 120 && dPlayer > 60) {
            tx = e.x + (e.x - b.x);
            ty = e.y + (e.y - b.y);
            break;
          }
        }
      }
      // Walls block: an enemy that touches one chews through it instead of passing.
      let blocked = null;
      for (const b of state.buildings) {
        if (b.kind !== 'wall') continue;
        if (dist(e.x, e.y, b.x, b.y) < def.radius + 20) {
          blocked = b;
          break;
        }
      }
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (blocked) {
        if (e.attackCd <= 0) {
          e.attackCd = 0.9;
          blocked.hp -= def.damage;
          if (blocked.hp <= 0) {
            state.buildings.splice(state.buildings.indexOf(blocked), 1);
            addFloat(blocked.x, blocked.y - 20, 'Wall broken!', '#ff8a7a');
          }
        }
      } else if (e.kind === 'spitter' && dPlayer < 340 && dPlayer > 90) {
        if (e.spitCd <= 0) {
          e.spitCd = 2.4;
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          state.projectiles.push({ x: e.x, y: e.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: 1.6, dmg: def.damage });
        }
      } else if (dPlayer > def.radius + PLAYER.radius + 2) {
        e.x += (dx / d) * def.speed * dt;
        e.y += (dy / d) * def.speed * dt;
      } else if (e.attackCd <= 0) {
        e.attackCd = 0.9;
        events = hurtPlayer(def.damage, events);
        addFloat(p.x, p.y - 28, `-${def.damage}`, '#ff6b5e');
      }
      e.x = Math.max(20, Math.min(WORLD.width - 20, e.x));
      e.y = Math.max(20, Math.min(WORLD.height - 20, e.y));
    }

    // --- spitter projectiles ---
    for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
      const pr = state.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      let dead = pr.life <= 0;
      if (!dead && dist(pr.x, pr.y, p.x, p.y) < PLAYER.radius + 8) {
        events = hurtPlayer(pr.dmg, events);
        dead = true;
      }
      if (!dead) {
        for (const b of state.buildings) {
          if (b.kind === 'wall' && dist(pr.x, pr.y, b.x, b.y) < 24) {
            dead = true;
            break;
          }
        }
      }
      if (dead) state.projectiles.splice(i, 1);
    }

    // --- floating texts ---
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      state.floats[i].life -= dt;
      state.floats[i].y -= 22 * dt;
      if (state.floats[i].life <= 0) state.floats.splice(i, 1);
    }
    if (state.messageT > 0) state.messageT -= dt;

    return events;
  }

  reset();
  return { state, reset, step, isNight };
}
