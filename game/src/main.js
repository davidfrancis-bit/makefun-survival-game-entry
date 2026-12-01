// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world. ?shot=day|night|build|siege (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_CHOP, EVENT_DAWN, EVENT_EAT, EVENT_HIT, EVENT_KILL, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP } from './world.js';
import { ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
window.__world = world; // inspectable in a headless play-test
const renderer = createRenderer(canvas);
const audio = createAudio();

// Surface any runtime error as text, so a headless play-test can see it.
window.addEventListener('error', (event) => {
  const el = document.getElementById('errors');
  if (el) el.textContent += `${event.message} @ ${event.filename}:${event.lineno}; `;
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__world = world; // inspectable in a headless play-test
  let painted = 0;
  function paint() {
    renderer.draw(world.state, { screen: scene.screen, best: scene.best, buildPick: null, mouseWorld: null, time: world.state.elapsed });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before nightfall.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.gameOver();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  // Build buttons live in the HUD's bottom-right corner (same geometry as render.js):
  // three 168-wide buttons, left to right campfire, wall, torch, 56px up from the bottom.
  function buildButtonAt(cssX, cssY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const y0 = rect.height - 56 * scale;
    const y1 = rect.height - 16 * scale;
    if (cssY < y0 || cssY > y1) return null;
    const types = ['campfire', 'wall', 'torch'];
    let bx = rect.width - 16 * scale;
    for (let i = types.length - 1; i >= 0; i -= 1) {
      const bw = 168 * scale;
      const x0 = bx - bw;
      const x1 = bx - 8 * scale;
      if (cssX >= x0 && cssX <= x1) return types[i];
      bx = x0 - 8 * scale;
    }
    return null;
  }

  function screenToWorld(cssX, cssY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const cam = renderer.cameraFor(world.state);
    return { x: cam.x + cssX / scale, y: cam.y + cssY / scale };
  }

  function playEvents(events) {
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_KILL) audio.hit();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_NIGHT) audio.night();
    if (events & EVENT_DAWN) audio.dawn();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += dt;
    accumulator += dt;

    const actions = input.takeActions();
    const mouse = input.mouse();
    // One click per frame: on a HUD build button it picks a build, elsewhere it
    // swings the axe (or places the picked build — input queues that separately).
    const clicked = input.takeAttack();
    const button = clicked ? buildButtonAt(mouse.x, mouse.y) : null;
    const attack = clicked && button === null;
    if (button) {
      input.setBuildPick(input.buildPick() === button ? null : button);
      audio.unlock();
    }
    if (clicked && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }

    if (screen === SCREEN_TITLE) {
      // The title screen idles over a living world.
      world.step(STEP, { dx: 0, dy: 0, attack: false, eat: false, place: null });
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      const dir = input.direction();
      const aim = screenToWorld(mouse.x, mouse.y);
      const placeReq = input.takePlace();
      let placeWorld = null;
      if (placeReq) {
        const w = screenToWorld(placeReq.x, placeReq.y);
        placeWorld = { type: placeReq.type, x: w.x, y: w.y };
      }
      let first = true;
      let events = 0;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        events |= world.step(STEP, {
          dx: dir.dx,
          dy: dir.dy,
          attack: first && attack,
          eat: first && Boolean(actions & ACTION_EAT),
          place: first ? placeWorld : null,
          aimX: aim.x,
          aimY: aim.y,
        });
        accumulator -= STEP;
        first = false;
      }
      playEvents(events);
    } else {
      accumulator = 0;
    }

    const mouseWorld = screen === SCREEN_PLAY ? screenToWorld(mouse.x, mouse.y) : null;
    renderer.draw(world.state, {
      screen,
      best,
      buildPick: input.buildPick(),
      mouseWorld,
      time: elapsed,
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
