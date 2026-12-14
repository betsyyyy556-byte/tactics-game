// Bannerfall Tactics — game state, rendering, input, turn flow.
import { COLS, ROWS, CLASSES, MISSIONS, TERRAIN } from './data.js';
import { key, reachable, canHit, attackPreview, blastTiles, terrainAt, rangeOf } from './board.js';
import { enemyAct, intentLabel } from './ai.js';

const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed') || 7);
const rng = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

let missionIdx = 0, units = [], map = [], turn = 1, phase = 'player';
let selected = null, mode = 'move', hover = null, logLines = [], over = false;
let piercing = false;

const $ = id => document.getElementById(id);
const alive = side => units.filter(u => u.side === side && u.hp > 0);
const unitAt = (x, y) => units.find(u => u.hp > 0 && u.x === x && u.y === y);
const log = s => { logLines.unshift(s); logLines = logLines.slice(0, 7); };

function startMission(i) {
  missionIdx = i; turn = 1; phase = 'player'; over = false; mode = 'move'; piercing = false;
  const m = MISSIONS[i];
  map = m.map;
  const mk = (side) => ([cls, x, y]) => ({
    cls, x, y, side, hp: CLASSES[cls].hp, maxhp: CLASSES[cls].hp,
    moved: false, acted: false, cd: 0, shielded: false,
  });
  units = [...m.squad.map(mk('player')), ...m.foes.map(mk('enemy'))];
  selected = units[0];
  logLines = [`${m.name} — your move, Commander.`];
  $('banner').hidden = true;
  render();
}

function moveTiles() {
  if (!selected || selected.moved || selected.acted || phase !== 'player') return new Map();
  return reachable(map, units, selected);
}
function targets() {
  if (!selected || selected.acted || phase !== 'player') return [];
  return alive('enemy').filter(e => canHit(map, selected, e));
}

function afterAction() {
  if (!alive('enemy').length) return endMission(true);
  if (!alive('player').length) return endMission(false);
  const next = alive('player').find(u => !u.acted);
  if (next) selected = next;
  render();
}

function attack(attacker, defender) {
  const opts = piercing && attacker.side === 'player' ? { ignoreCover: true, bonusDmg: 4 } : {};
  const { acc, dmg, notes } = attackPreview(map, attacker, defender, opts);
  if (rng() * 100 < acc) {
    defender.hp -= dmg;
    log(`${CLASSES[attacker.cls].name} hits ${CLASSES[defender.cls].name} for ${dmg}` +
      (notes.length ? ` (${notes.join(', ')})` : '') + '.');
    if (defender.hp <= 0) log(`${CLASSES[defender.cls].name} falls!`);
  } else {
    log(`${CLASSES[attacker.cls].name} misses ${CLASSES[defender.cls].name} — ${acc}%` +
      (notes.length ? ` (${notes.join(', ')})` : '') + '.');
  }
  piercing = false;
  attacker.acted = true; attacker.moved = true;
  afterAction();
}

function useAbility() {
  const u = selected; if (!u || u.acted || u.cd > 0 || phase !== 'player') return;
  if (u.cls === 'knight') {
    u.shielded = true; u.cd = CLASSES.knight.ability.cd; u.acted = true; u.moved = true;
    log('Knight raises Shield Wall — half damage taken.');
    afterAction();
  } else if (u.cls === 'archer') {
    piercing = true; u.cd = CLASSES.archer.ability.cd;
    log('Archer nocks a Piercing Shot — pick a target.');
    render();
  } else if (u.cls === 'mage') { mode = mode === 'nova' ? 'move' : 'nova'; render(); }
  else if (u.cls === 'cleric') { mode = mode === 'mend' ? 'move' : 'mend'; render(); }
}

function castNova(cx, cy) {
  const u = selected;
  for (const t of blastTiles(cx, cy)) {
    const v = unitAt(t.x, t.y);
    if (v) { v.hp -= v.shielded ? 3 : 6; log(`Ember Nova burns ${CLASSES[v.cls].name} for ${v.shielded ? 3 : 6}.`); }
  }
  u.cd = CLASSES.mage.ability.cd; u.acted = true; u.moved = true; mode = 'move';
  afterAction();
}

function castMend(target) {
  const u = selected;
  target.hp = Math.min(target.maxhp, target.hp + 10);
  log(`Cleric mends ${CLASSES[target.cls].name} (+10 HP).`);
  u.cd = CLASSES.cleric.ability.cd; u.acted = true; u.moved = true; mode = 'move';
  afterAction();
}

function endTurn() {
  if (phase !== 'player' || over) return;
  phase = 'enemy'; selected = null; mode = 'move'; piercing = false;
  log(`— Enemy turn ${turn} —`);
  render();
  const foes = alive('enemy');
  let i = 0;
  const step = () => {
    if (i < foes.length && alive('player').length) {
      enemyAct(map, units, foes[i++], rng).forEach(log);
      render();
      setTimeout(step, params.get('shot') ? 0 : 550);
    } else if (!alive('player').length) endMission(false);
    else {
      turn++; phase = 'player';
      for (const u of units) {
        u.moved = u.acted = false; u.shielded = false;
        if (u.cd > 0) u.cd--;
      }
      selected = alive('player')[0] || null;
      log(`— Your turn ${turn} —`);
      render();
    }
  };
  setTimeout(step, params.get('shot') ? 0 : 450);
}

function endMission(won) {
  over = true; render();
  const last = missionIdx === MISSIONS.length - 1;
  $('banner').innerHTML = `<div><h2>${won ? (last ? '⚑ The Banner Rises Again' : 'Victory!') : 'The Banner Falls'}</h2>
    <p>${won ? (last ? 'All three missions won. The ford, the hill and the Warden are yours.' : MISSIONS[missionIdx].name + ' cleared in ' + turn + ' turns.')
             : 'Your squad is scattered. Regroup and try the mission again.'}</p>
    <button id="next">${won && !last ? 'Next Mission →' : 'Play Again'}</button></div>`;
  $('banner').hidden = false;
  $('next').onclick = () => startMission(won && !last ? missionIdx + 1 : won ? 0 : missionIdx);
}

function onTile(x, y) {
  if (phase !== 'player' || over) return;
  const clicked = unitAt(x, y);
  if (mode === 'nova' && selected) return castNova(x, y);
  if (mode === 'mend' && clicked && clicked.side === 'player' &&
      Math.abs(clicked.x - selected.x) + Math.abs(clicked.y - selected.y) <= 3) return castMend(clicked);
  if (clicked && clicked.side === 'player' && !clicked.acted) {
    selected = clicked; mode = 'move'; piercing = false; return render();
  }
  if (!selected || selected.acted) return;
  if (clicked && clicked.side === 'enemy' && canHit(map, selected, clicked)) return attack(selected, clicked);
  const dest = moveTiles().get(key(x, y));
  if (dest && !clicked) {
    selected.x = x; selected.y = y; selected.moved = true;
    log(`${CLASSES[selected.cls].name} moves to ${terrainAt(map, x, y).name.toLowerCase()}.`);
    render();
  }
}

function panelHTML() {
  const u = hover && unitAt(hover.x, hover.y) ? unitAt(hover.x, hover.y) : selected;
  if (!u) return '<h2>Enemy turn</h2><div class="stats">Watch the red intent tags — they show who each foe will strike.</div>';
  const c = CLASSES[u.cls];
  const [lo, hi] = rangeOf(map, u);
  let html = `<h2>${c.icon} ${c.name} <small>${u.side === 'player' ? '(yours)' : '(enemy)'}</small></h2>
    <div class="stats">HP <b>${Math.max(0, u.hp)}/${u.maxhp}</b> · Move ${c.move} · Damage ${c.dmg}<br>
    Range ${lo}–${hi} · Accuracy ${c.acc}% · Terrain: ${terrainAt(map, u.x, u.y).name}` +
    (u.shielded ? ' · 🛡 shielded' : '') + `<br><i>${c.blurb}</i>`;
  if (c.ability) html += `<br><b>${c.ability.name}</b>${u.cd ? ` (ready in ${u.cd})` : ''}: ${c.ability.desc}`;
  html += '</div>';
  if (selected && hover) {
    const t = unitAt(hover.x, hover.y);
    if (t && t.side === 'enemy' && canHit(map, selected, t) && !selected.acted) {
      const p = attackPreview(map, selected, t, piercing ? { ignoreCover: true, bonusDmg: 4 } : {});
      html += `<div class="preview">⚔ ${CLASSES[selected.cls].name} → ${CLASSES[t.cls].name}: ${p.acc}% to hit, ${p.dmg} dmg${p.notes.length ? ' (' + p.notes.join(', ') + ')' : ''}</div>`;
    }
    if (mode === 'nova') html += '<div class="preview">✦ Ember Nova: 6 dmg to every unit in the orange 3×3.</div>';
    if (mode === 'mend') html += '<div class="preview">✚ Mend: click a green ally to heal 10 HP.</div>';
  }
  return html;
}

function render() {
  const m = MISSIONS[missionIdx];
  $('mission').textContent = m.name;
  $('goal').textContent = '🎯 ' + m.goal;
  $('turnbar').textContent = over ? '' : phase === 'player' ? `Turn ${turn} · Your move` : `Turn ${turn} · Enemy move`;
  $('order').innerHTML = units.filter(u => u.hp > 0).map(u =>
    `<span class="chip ${u.side}${u.acted ? ' done' : ''}${u === selected ? ' sel' : ''}">${CLASSES[u.cls].icon} ${CLASSES[u.cls].name} ${Math.max(0, u.hp)}</span>`).join('');
  const moves = moveTiles();
  const tgts = new Set(targets().map(t => key(t.x, t.y)));
  const blast = mode === 'nova' && hover ? new Set(blastTiles(hover.x, hover.y).map(t => key(t.x, t.y))) : new Set();
  let html = '';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const ch = map[y][x], t = TERRAIN[ch];
    const cls = { '.': 'plain', F: 'forest', H: 'hill', '#': 'wall', '~': 'stream' }[ch];
    const u = unitAt(x, y);
    const mendable = mode === 'mend' && u && u.side === 'player' && selected &&
      Math.abs(u.x - selected.x) + Math.abs(u.y - selected.y) <= 3;
    html += `<div class="tile t-${cls}${(x + y) % 2 ? ' alt' : ''}${moves.has(key(x, y)) && !u ? ' move' : ''}${blast.has(key(x, y)) ? ' blast' : ''}${mendable ? ' healable' : ''}" data-x="${x}" data-y="${y}">
      <span class="glyph">${t.glyph}</span>`;
    if (u) {
      html += `<div class="unit ${u.side}${u.cls === 'warden' ? ' boss' : ''}${u === selected ? ' selected' : ''}${u.acted ? ' done' : ''}${tgts.has(key(x, y)) ? ' targetable' : ''}">${CLASSES[u.cls].icon}</div>
        <span class="hpnum">${Math.max(0, u.hp)}</span>
        ${u.side === 'enemy' ? `<span class="intent">${intentLabel(map, units, u)}</span>` : ''}
        <div class="hpbar"><div class="hpfill${u.hp / u.maxhp < .35 ? ' low' : ''}" style="width:${Math.max(0, u.hp / u.maxhp * 100)}%"></div></div>`;
    }
    html += '</div>';
  }
  $('board').innerHTML = html;
  for (const el of $('board').children) {
    const x = +el.dataset.x, y = +el.dataset.y;
    el.onclick = () => onTile(x, y);
    el.onmouseenter = () => { hover = { x, y }; if (mode === 'nova') render(); else $('panel').innerHTML = panelHTML(); };
  }
  $('panel').innerHTML = panelHTML();
  const u = selected;
  $('actions').innerHTML = u && phase === 'player' && !u.acted
    ? `<button id="ability" ${u.cd ? 'disabled' : ''}>✦ ${CLASSES[u.cls].ability.name}${u.cd ? ' (' + u.cd + ')' : ''} [A]</button>
       <button id="wait">Wait [W]</button>` : '';
  if ($('ability')) $('ability').onclick = useAbility;
  if ($('wait')) $('wait').onclick = () => { u.acted = u.moved = true; log(`${CLASSES[u.cls].name} waits.`); afterAction(); };
  $('endturn').disabled = phase !== 'player' || over;
  $('log').innerHTML = logLines.map(s => `<div>${s}</div>`).join('');
}

$('endturn').onclick = endTurn;
addEventListener('keydown', e => {
  if (e.key >= '1' && e.key <= '4') {
    const u = alive('player')[+e.key - 1];
    if (u && !u.acted) { selected = u; mode = 'move'; render(); }
  } else if (e.key === 'Enter') endTurn();
  else if (e.key.toLowerCase() === 'a') useAbility();
  else if (e.key.toLowerCase() === 'w' && selected && !selected.acted) {
    selected.acted = selected.moved = true; afterAction();
  } else if (e.key.toLowerCase() === 'r') startMission(missionIdx);
});

// Deterministic screenshot states: ?shot=play|nova|enemy|boss
function shotSetup() {
  const shot = params.get('shot');
  if (!shot) return;
  if (shot === 'boss') { startMission(2); selected = units[1]; hover = { x: 3, y: 1 }; }
  if (shot === 'play') {
    units[0].x = 4; units[0].y = 4; units[1].x = 3; units[1].y = 5;
    units[2].x = 5; units[2].y = 6; units[3].x = 2; units[3].y = 6;
    units[4].x = 6; units[4].y = 3; units[4].hp = 16;
    units[5].x = 6; units[5].y = 5; units[6].x = 8; units[6].y = 4; units[7].x = 7; units[7].y = 2;
    selected = units[1]; hover = { x: 6, y: 3 }; turn = 3;
    logLines = ['Archer takes the forest edge.', 'Skirmisher advances.', '— Your turn 3 —'];
  }
  if (shot === 'nova') {
    startMission(1);
    units[2].x = 5; units[2].y = 4; units[0].x = 4; units[0].y = 5;
    units[1].x = 3; units[1].y = 6; units[3].x = 6; units[3].y = 6;
    units[4].x = 5; units[4].y = 2; units[5].x = 4; units[5].y = 2; units[5].hp = 18;
    selected = units[2]; mode = 'nova'; hover = { x: 5, y: 2 }; turn = 2;
    logLines = ['Mage gathers embers…', '— Your turn 2 —'];
  }
  if (shot === 'enemy') {
    units[0].x = 5; units[0].y = 4; units[0].hp = 19; units[1].x = 3; units[1].y = 6;
    units[2].x = 6; units[2].y = 6; units[3].x = 4; units[3].y = 6;
    units[4].x = 6; units[4].y = 3; units[5].x = 7; units[5].y = 5; units[5].hp = 9;
    units[6].x = 8; units[6].y = 4; units[7].x = 7; units[7].y = 1;
    turn = 4; phase = 'enemy'; selected = null;
    logLines = ['Brute hits Knight for 8.', 'Hexer misses Mage — 48% (−30 forest cover).', '— Enemy turn 4 —'];
  }
  render();
}

startMission(0);
shotSetup();
