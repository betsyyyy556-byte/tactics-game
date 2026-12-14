// Grid maths: terrain costs, Dijkstra movement, ranges, hit chances.
import { COLS, ROWS, TERRAIN, CLASSES } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (map, x, y) => TERRAIN[map[y][x]];

// Tiles a unit can reach this turn, with the cheapest path to each.
export function reachable(map, units, unit) {
  const occupied = new Set(units.filter(u => u.hp > 0 && u !== unit).map(u => key(u.x, u.y)));
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] }]]);
  const queue = [best.get(key(unit.x, unit.y))];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inGrid(x, y) || occupied.has(key(x, y))) continue;
      const t = terrainAt(map, x, y);
      if (t.blocked) continue;
      const cost = cur.cost + t.cost;
      if (cost > CLASSES[unit.cls].move) continue;
      const prev = best.get(key(x, y));
      if (!prev || cost < prev.cost) {
        const node = { x, y, cost, path: [...cur.path, { x, y }] };
        best.set(key(x, y), node);
        queue.push(node);
      }
    }
  }
  return best;
}

// Weapon range from a tile; hills give archers +1 reach.
export function rangeOf(map, unit, at = unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = unit.cls === 'archer' && terrainAt(map, at.x, at.y).high ? 1 : 0;
  return [lo, hi + bonus];
}

export function canHit(map, unit, target, at = unit) {
  const [lo, hi] = rangeOf(map, unit, at);
  const d = Math.abs(at.x - target.x) + Math.abs(at.y - target.y);
  return d >= lo && d <= hi;
}

// Hit chance % and damage for an attack, with the reason spelled out.
export function attackPreview(map, attacker, defender, opts = {}) {
  const cls = CLASSES[attacker.cls];
  let acc = cls.acc;
  const notes = [];
  if (terrainAt(map, attacker.x, attacker.y).high) { acc += 10; notes.push('+10 hill'); }
  const cover = opts.ignoreCover ? 0 : terrainAt(map, defender.x, defender.y).cover;
  if (cover) { acc -= cover; notes.push(`−${cover} ${terrainAt(map, defender.x, defender.y).name.toLowerCase()} cover`); }
  if (opts.ignoreCover) notes.push('cover ignored');
  let dmg = cls.dmg + (opts.bonusDmg || 0);
  if (defender.shielded) { dmg = Math.ceil(dmg / 2); notes.push('shielded: half damage'); }
  return { acc: Math.max(5, Math.min(98, acc)), dmg, notes };
}

// Every tile in a 3×3 blast centred on (cx, cy).
export function blastTiles(cx, cy) {
  const out = [];
  for (let y = cy - 1; y <= cy + 1; y++)
    for (let x = cx - 1; x <= cx + 1; x++)
      if (inGrid(x, y)) out.push({ x, y });
  return out;
}
