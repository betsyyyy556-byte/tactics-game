// Enemy AI: pick a target, walk toward it, strike if in range.
// Intent is computed before the player commits, so threats are readable.
import { CLASSES } from './data.js';
import { reachable, canHit, attackPreview, dist, terrainAt } from './board.js';

// The squad member this enemy wants: weakest reachable, else nearest.
export function intentTarget(map, units, foe) {
  const squad = units.filter(u => u.side === 'player' && u.hp > 0);
  if (!squad.length) return null;
  const reach = reachable(map, units, foe);
  const strikable = squad.filter(s =>
    [...reach.values()].some(t => canHit(map, foe, s, t)));
  const pool = strikable.length ? strikable : squad;
  return pool.sort((a, b) => (a.hp - b.hp) || (dist(foe, a) - dist(foe, b)))[0];
}

export function intentLabel(map, units, foe) {
  const t = intentTarget(map, units, foe);
  if (!t) return '—';
  const reach = reachable(map, units, foe);
  const canStrike = [...reach.values()].some(tile => canHit(map, foe, t, tile));
  return canStrike ? `⚔ ${CLASSES[t.cls].name}` : `➜ ${CLASSES[t.cls].name}`;
}

// One enemy activation. Returns log lines; mutates unit positions/HP.
export function enemyAct(map, units, foe, rng) {
  const log = [];
  const target = intentTarget(map, units, foe);
  if (!target) return log;
  const reach = reachable(map, units, foe);
  // Best tile: can hit the target, prefers cover, then closest.
  const tiles = [...reach.values()].sort((a, b) => {
    const ah = canHit(map, foe, target, a) ? 0 : 1;
    const bh = canHit(map, foe, target, b) ? 0 : 1;
    if (ah !== bh) return ah - bh;
    const cover = terrainAt(map, b.x, b.y).cover - terrainAt(map, a.x, a.y).cover;
    if (cover) return cover;
    return (Math.abs(a.x - target.x) + Math.abs(a.y - target.y)) -
           (Math.abs(b.x - target.x) + Math.abs(b.y - target.y));
  });
  const dest = tiles[0];
  if (dest && (dest.x !== foe.x || dest.y !== foe.y)) {
    foe.x = dest.x; foe.y = dest.y;
    log.push(`${CLASSES[foe.cls].name} advances.`);
  }
  if (canHit(map, foe, target)) {
    const { acc, dmg, notes } = attackPreview(map, foe, target);
    if (rng() * 100 < acc) {
      target.hp -= dmg;
      log.push(`${CLASSES[foe.cls].name} hits ${CLASSES[target.cls].name} for ${dmg}` +
        (notes.length ? ` (${notes.join(', ')})` : '') + '.');
      if (target.hp <= 0) log.push(`${CLASSES[target.cls].name} falls!`);
    } else {
      log.push(`${CLASSES[foe.cls].name} misses ${CLASSES[target.cls].name} (${acc}% — ${notes.join(', ') || 'plain bad luck'}).`);
    }
  }
  foe.acted = true;
  return log;
}
