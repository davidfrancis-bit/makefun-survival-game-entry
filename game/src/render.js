// All drawing: the world, its day/night light, the HUD, and the title/pause/game-over
// screens. Everything is procedural canvas art — no images, no fonts loaded.
import { BUILD, DAY, ENEMY, FONT, PALETTE, PLAYER, VIEW, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lctx = light.getContext('2d');
  let time = 0;

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    light.width = canvas.width;
    light.height = canvas.height;
  }

  function viewTransform() {
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    return scale;
  }

  // 0 = full daylight, 1 = deepest night, from the cycle position.
  function darkness(cycle) {
    const dayEnd = DAY.dayFraction;
    const fade = DAY.dawn;
    if (cycle < dayEnd - fade) return 0;
    if (cycle < dayEnd) return (cycle - (dayEnd - fade)) / fade;
    if (cycle < 1 - fade) return 1;
    return 1 - (cycle - (1 - fade)) / fade;
  }

  function drawGround(cam, state) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(cam.x - 40, cam.y - 40, VIEW.width + 80, VIEW.height + 80);
    // Patchy ground: darker and dry grass blobs, clipped to the view.
    const gx0 = Math.floor((cam.x - 60) / 90);
    const gy0 = Math.floor((cam.y - 60) / 90);
    for (let gy = gy0; gy < gy0 + 12; gy += 1) {
      for (let gx = gx0; gx < gx0 + 18; gx += 1) {
        const h = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1;
        if (h < 0.28) {
          ctx.fillStyle = h < 0.14 ? PALETTE.grassDark : PALETTE.grassDry;
          ctx.beginPath();
          ctx.ellipse(gx * 90 + 45, gy * 90 + 45, 52, 34, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // World border: a ring of dark pines hems the map in.
    ctx.strokeStyle = '#2c4a26';
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, WORLD.width - 26, WORLD.height - 26);
    for (const d of state.decor) {
      if (d.x < cam.x - 30 || d.x > cam.x + VIEW.width + 30 || d.y < cam.y - 30 || d.y > cam.y + VIEW.height + 30) continue;
      if (d.kind === 'tuft') {
        ctx.strokeStyle = '#3f6b34';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x - 4 * d.s, d.y);
        ctx.lineTo(d.x - 5 * d.s, d.y - 8 * d.s);
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x, d.y - 10 * d.s);
        ctx.moveTo(d.x + 4 * d.s, d.y);
        ctx.lineTo(d.x + 5 * d.s, d.y - 8 * d.s);
        ctx.stroke();
      } else if (d.kind === 'pebble') {
        ctx.fillStyle = '#7c8a6a';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, 4 * d.s, 3 * d.s, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e8e36a';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.5 * d.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawNode(n) {
    if (n.kind === 'tree') {
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(n.x - 5, n.y - 6, 10, 18);
      ctx.fillStyle = PALETTE.treeDark;
      ctx.beginPath();
      ctx.arc(n.x, n.y - 22, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.tree;
      ctx.beginPath();
      ctx.arc(n.x - 8, n.y - 30, 16, 0, Math.PI * 2);
      ctx.arc(n.x + 10, n.y - 28, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(n.x - 22, n.y + 10);
      ctx.lineTo(n.x - 12, n.y - 16);
      ctx.lineTo(n.x + 10, n.y - 18);
      ctx.lineTo(n.x + 22, n.y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(n.x - 16, n.y + 8);
      ctx.lineTo(n.x - 8, n.y - 12);
      ctx.lineTo(n.x + 8, n.y - 12);
      ctx.lineTo(n.x + 16, n.y + 6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(n.x - 8, n.y, 12, 0, Math.PI * 2);
      ctx.arc(n.x + 9, n.y - 2, 11, 0, Math.PI * 2);
      ctx.arc(n.x, n.y - 10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.berryFruit;
      ctx.beginPath();
      ctx.arc(n.x - 8, n.y - 4, 3, 0, Math.PI * 2);
      ctx.arc(n.x + 8, n.y - 6, 3, 0, Math.PI * 2);
      ctx.arc(n.x, n.y - 12, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (n.hp < n.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(n.x - 16, n.y - 52, 32, 5);
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(n.x - 16, n.y - 52, 32 * (n.hp / n.maxHp), 5);
    }
  }

  function drawBuilding(b) {
    if (b.kind === 'wall') {
      ctx.fillStyle = PALETTE.wall;
      ctx.fillRect(b.x - 18, b.y - 10, 36, 20);
      ctx.strokeStyle = '#5d4226';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x - 18, b.y - 3);
      ctx.lineTo(b.x + 18, b.y - 3);
      ctx.moveTo(b.x - 18, b.y + 4);
      ctx.lineTo(b.x + 18, b.y + 4);
      ctx.stroke();
      if (b.hp < b.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(b.x - 18, b.y - 20, 36, 4);
        ctx.fillStyle = '#ff8a7a';
        ctx.fillRect(b.x - 18, b.y - 20, 36 * (b.hp / b.maxHp), 4);
      }
      return;
    }
    if (b.kind === 'torch') {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(b.x - 3, b.y - 4, 6, 16);
      drawFlame(b.x, b.y - 8, 7);
      return;
    }
    // Campfire: stone ring, logs, animated flame.
    ctx.fillStyle = '#7a7a80';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 16, b.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5d4226';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(b.x - 10, b.y + 6);
    ctx.lineTo(b.x + 10, b.y - 4);
    ctx.moveTo(b.x + 10, b.y + 6);
    ctx.lineTo(b.x - 10, b.y - 4);
    ctx.stroke();
    drawFlame(b.x, b.y - 6, 13);
  }

  function drawFlame(x, y, size) {
    const flick = 1 + Math.sin(time * 9 + x) * 0.15;
    ctx.fillStyle = PALETTE.campfire;
    ctx.beginPath();
    ctx.moveTo(x - size * 0.6, y + size * 0.5);
    ctx.quadraticCurveTo(x - size * 0.7, y - size * 0.6, x, y - size * flick);
    ctx.quadraticCurveTo(x + size * 0.7, y - size * 0.6, x + size * 0.6, y + size * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(x - size * 0.3, y + size * 0.4);
    ctx.quadraticCurveTo(x - size * 0.35, y - size * 0.3, x, y - size * 0.6 * flick);
    ctx.quadraticCurveTo(x + size * 0.35, y - size * 0.3, x + size * 0.3, y + size * 0.4);
    ctx.closePath();
    ctx.fill();
  }

  function drawEnemy(e) {
    const def = ENEMY[e.kind];
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.flash > 0) ctx.globalAlpha = 0.6;
    if (e.kind === 'wolf') {
      ctx.fillStyle = def.colour;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(-2, -18);
      ctx.lineTo(2, -8);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(6, -8);
      ctx.lineTo(10, -18);
      ctx.lineTo(14, -8);
      ctx.fill();
      ctx.fillStyle = '#5d6169';
      ctx.beginPath();
      ctx.arc(15, -2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath();
      ctx.arc(17, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.arc(14, -6, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'husk') {
      ctx.fillStyle = def.colour;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d7a44';
      ctx.beginPath();
      ctx.arc(-6, -6, 6, 0, Math.PI * 2);
      ctx.arc(8, -4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c2416';
      ctx.beginPath();
      ctx.arc(-4, -2, 2.5, 0, Math.PI * 2);
      ctx.arc(6, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5d7a44';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-14, 8);
      ctx.lineTo(-22, 16);
      ctx.moveTo(14, 8);
      ctx.lineTo(22, 16);
      ctx.stroke();
    } else {
      // Spitter: a purple blob with a glowing sac.
      ctx.fillStyle = def.colour;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e08ae0';
      ctx.beginPath();
      ctx.arc(0, -6, 7 + Math.sin(time * 5 + e.x) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a1030';
      ctx.beginPath();
      ctx.arc(-4, 2, 2.5, 0, Math.PI * 2);
      ctx.arc(5, 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(e.x - 16, e.y - 30, 32, 4);
      ctx.fillStyle = '#ff6b5e';
      ctx.fillRect(e.x - 16, e.y - 30, 32 * (e.hp / e.maxHp), 4);
    }
  }

  function drawPlayer(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.hurtFlash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 30);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: a hooded survivor in a warm yellow coat.
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerDark;
    ctx.beginPath();
    ctx.arc(0, 2, PLAYER.radius - 5, 0, Math.PI * 2);
    ctx.fill();
    // Face toward the aim direction.
    const fx = Math.cos(p.face);
    const fy = Math.sin(p.face);
    ctx.fillStyle = '#f7d9a0';
    ctx.beginPath();
    ctx.arc(fx * 6, fy * 6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.beginPath();
    ctx.arc(fx * 9, fy * 9 - 2, 1.8, 0, Math.PI * 2);
    ctx.arc(fx * 9, fy * 9 + 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // The axe, swung when attacking.
    ctx.save();
    ctx.rotate(p.face + (p.swing > 0 ? Math.sin((0.22 - p.swing) / 0.22 * Math.PI) * 1.6 - 0.8 : -0.5));
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.fillStyle = '#cfd3da';
    ctx.beginPath();
    ctx.moveTo(30, -7);
    ctx.lineTo(38, 0);
    ctx.lineTo(30, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawNight(cam, state, dark) {
    if (dark <= 0.02) return;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, light.width, light.height);
    lctx.fillStyle = `rgba(8, 12, 34, ${0.82 * dark})`;
    lctx.fillRect(0, 0, light.width, light.height);
    lctx.globalCompositeOperation = 'destination-out';
    const scale = viewTransform();
    function hole(wx, wy, radius) {
      const sx = (wx - cam.x) * scale;
      const sy = (wy - cam.y) * scale;
      const r = radius * scale;
      const g = lctx.createRadialGradient(sx, sy, r * 0.15, sx, sy, r);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, r, 0, Math.PI * 2);
      lctx.fill();
    }
    const p = state.player;
    hole(p.x, p.y, 210);
    for (const b of state.buildings) {
      if (b.kind === 'campfire') hole(b.x, b.y, BUILD.campfire.light);
      if (b.kind === 'torch') hole(b.x, b.y, BUILD.torch.light);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(light, 0, 0);
  }

  function bar(x, y, w, h, frac, colour, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#3a3f4a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawHud(state, ui) {
    const p = state.player;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const scale = viewTransform();
    const W = canvas.width;
    const H = canvas.height;
    // Top panel.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, W, 58 * scale);
    bar(16 * scale, 12 * scale, 220 * scale, 16 * scale, p.hp / PLAYER.maxHp, PALETTE.hp, `HP ${Math.ceil(p.hp)}`);
    bar(16 * scale, 34 * scale, 220 * scale, 16 * scale, p.hunger / PLAYER.maxHunger, PALETTE.hunger, `Food ${Math.ceil(p.hunger)}`);
    // Day + time dial.
    const cx = 330 * scale;
    const cy = 29 * scale;
    const r = 20 * scale;
    ctx.strokeStyle = PALETTE.muted;
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    const frac = state.cycle;
    const a = -Math.PI / 2 + frac * Math.PI * 2;
    const night = frac >= DAY.dayFraction;
    ctx.fillStyle = night ? '#cfd3e8' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, 7 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold ${15 * scale}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Day ${state.day}  ${night ? 'Night' : 'Day'}`, (360) * scale, cy);
    ctx.fillText(`Score ${state.score}   Kills ${state.kills}`, (520) * scale, cy);
    ctx.textAlign = 'right';
    ctx.fillText(`Best ${ui.best}`, W - 16 * scale, cy);
    ctx.textAlign = 'left';
    // Message line.
    if (state.messageT > 0 && state.message) {
      ctx.fillStyle = '#ffd27a';
      ctx.font = `bold ${16 * scale}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, W / 2, 84 * scale);
      ctx.textAlign = 'left';
    }
    // Inventory, bottom left.
    const slots = [
      { label: 'Wood', value: state.inv.wood, colour: '#c98f4e' },
      { label: 'Stone', value: state.inv.stone, colour: '#b9bec8' },
      { label: 'Berries', value: state.inv.berries, colour: '#ff7d9c' },
    ];
    let ix = 16 * scale;
    const iy = H - 56 * scale;
    ctx.font = `bold ${13 * scale}px ${FONT}`;
    for (const s of slots) {
      ctx.fillStyle = PALETTE.panel;
      ctx.fillRect(ix, iy, 92 * scale, 40 * scale);
      ctx.fillStyle = s.colour;
      ctx.beginPath();
      ctx.arc(ix + 16 * scale, iy + 20 * scale, 8 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`${s.label} ${s.value}`, ix + 30 * scale, iy + 21 * scale);
      ix += 100 * scale;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `${12 * scale}px ${FONT}`;
    ctx.fillText('E: eat a berry', ix + 4 * scale, iy + 21 * scale);
    // Build buttons, bottom right.
    const builds = [
      { type: 'campfire', key: '1', cost: '5 wood + 3 stone' },
      { type: 'wall', key: '2', cost: '4 wood' },
      { type: 'torch', key: '3', cost: '2 wood + 1 stone' },
    ];
    let bx = W - 16 * scale;
    ctx.font = `bold ${13 * scale}px ${FONT}`;
    for (let i = builds.length - 1; i >= 0; i -= 1) {
      const b = builds[i];
      const bw = 168 * scale;
      bx -= bw;
      const by = H - 56 * scale;
      const afford = state.inv.wood >= BUILD[b.type].wood && state.inv.stone >= BUILD[b.type].stone;
      ctx.fillStyle = ui.buildPick === b.type ? 'rgba(232,182,76,0.9)' : PALETTE.panel;
      ctx.fillRect(bx, by, bw - 8 * scale, 40 * scale);
      ctx.fillStyle = ui.buildPick === b.type ? '#20242c' : afford ? PALETTE.text : PALETTE.muted;
      ctx.fillText(`[${b.key}] ${BUILD[b.type].name}`, bx + 10 * scale, by + 13 * scale);
      ctx.font = `${11 * scale}px ${FONT}`;
      ctx.fillText(b.cost, bx + 10 * scale, by + 29 * scale);
      ctx.font = `bold ${13 * scale}px ${FONT}`;
      bx -= 8 * scale;
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `${12 * scale}px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('Click a build, then click the ground to place it', W - 16 * scale, H - 66 * scale);
    ctx.textAlign = 'left';
  }

  function overlay(title, lines, hint) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const scale = viewTransform();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.font = `bold ${44 * scale}px ${FONT}`;
    ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 90 * scale);
    ctx.font = `${18 * scale}px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    let y = canvas.height / 2 - 40 * scale;
    for (const line of lines) {
      ctx.fillText(line, canvas.width / 2, y);
      y += 30 * scale;
    }
    ctx.fillStyle = '#ffd27a';
    ctx.font = `bold ${17 * scale}px ${FONT}`;
    ctx.fillText(hint, canvas.width / 2, y + 24 * scale);
    ctx.textAlign = 'left';
  }

  function draw(state, ui) {
    time = ui.time;
    if (canvas.width !== Math.round((canvas.clientWidth || window.innerWidth) * Math.min(window.devicePixelRatio || 1, 2))) resize();
    const scale = viewTransform();
    const p = state.player;
    const cam = {
      x: clamp(p.x - VIEW.width / 2, 0, Math.max(0, WORLD.width - VIEW.width)),
      y: clamp(p.y - VIEW.height / 2, 0, Math.max(0, WORLD.height - VIEW.height)),
    };
    ctx.setTransform(scale, 0, 0, scale, -cam.x * scale, -cam.y * scale);
    drawGround(cam, state);
    // Draw order: nodes and buildings under the actors, sorted roughly by y.
    const drawables = [];
    for (const n of state.nodes) drawables.push({ y: n.y, fn: () => drawNode(n) });
    for (const b of state.buildings) drawables.push({ y: b.y, fn: () => drawBuilding(b) });
    for (const e of state.enemies) drawables.push({ y: e.y, fn: () => drawEnemy(e) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawPlayer(p);
    for (const pr of state.projectiles) {
      ctx.fillStyle = '#d06ad0';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Floating pickup/damage texts.
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of state.floats) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    // Build ghost at the mouse.
    if (ui.buildPick && ui.mouseWorld) {
      const def = BUILD[ui.buildPick];
      const afford = state.inv.wood >= def.wood && state.inv.stone >= def.stone;
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = afford ? '#9be37a' : '#ff6b5e';
      ctx.beginPath();
      ctx.arc(ui.mouseWorld.x, ui.mouseWorld.y, def.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const dark = darkness(state.cycle);
    drawNight(cam, state, dark);
    if (ui.screen === SCREEN_PLAY || ui.screen === SCREEN_PAUSED) drawHud(state, ui);
    if (ui.screen === SCREEN_TITLE) {
      overlay('EMBERWILD', [
        'A tiny survival game: gather by day, build before dark,',
        'and hold the campfire through the night.',
        '',
        'WASD / arrows to move  •  Click to chop and fight',
        'E eats a berry  •  1/2/3 build campfire, wall, torch',
        'Wolves fear fire. Husks do not. Spitters keep their distance.',
      ], 'Press Space or click to start');
    } else if (ui.screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The wild waits for no one — except now.'], 'Press P or Space to keep going');
    } else if (ui.screen === SCREEN_OVER) {
      overlay('YOU DID NOT SURVIVE', [
        state.overReason,
        `You lasted ${state.day} day${state.day === 1 ? '' : 's'}, felled ${state.kills} creatures,`,
        `and scored ${state.score}. Best: ${ui.best}.`,
      ], 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, viewTransform, cameraFor(state) {
    const p = state.player;
    return {
      x: clamp(p.x - VIEW.width / 2, 0, Math.max(0, WORLD.width - VIEW.width)),
      y: clamp(p.y - VIEW.height / 2, 0, Math.max(0, WORLD.height - VIEW.height)),
    };
  } };
}
