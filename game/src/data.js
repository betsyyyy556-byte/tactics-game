// Bannerfall Tactics — unit classes, terrain and the three missions.
export const COLS = 10, ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, cover: 0, glyph: '' },
  'F': { name: 'Forest', cost: 2, cover: 30, glyph: '♣' },
  'H': { name: 'Hill', cost: 2, cover: 10, glyph: '▲', high: true },
  '#': { name: 'Ruined wall', cost: 99, cover: 0, glyph: '▦', blocked: true },
  '~': { name: 'Stream', cost: 3, cover: 0, glyph: '≈' },
};

export const CLASSES = {
  knight: { name: 'Knight', icon: '♞', hp: 26, move: 4, dmg: 9, range: [1, 1], acc: 90,
    ability: { name: 'Shield Wall', desc: 'Take half damage until your next turn.', cd: 3 },
    blurb: 'Front line. Holds the banner where the fighting is thickest.' },
  archer: { name: 'Archer', icon: '➶', hp: 17, move: 4, dmg: 7, range: [2, 3], acc: 85,
    ability: { name: 'Piercing Shot', desc: 'Next shot ignores cover and deals +4.', cd: 3 },
    blurb: 'Shoots over the line. Hills extend her reach.' },
  mage: { name: 'Mage', icon: '✦', hp: 15, move: 3, dmg: 8, range: [1, 2], acc: 80,
    ability: { name: 'Ember Nova', desc: 'Blast a 3×3 area for 6, friend or foe.', cd: 4 },
    blurb: 'Fragile, and the reason enemies do not bunch up.' },
  cleric: { name: 'Cleric', icon: '✚', hp: 19, move: 4, dmg: 5, range: [1, 2], acc: 85,
    ability: { name: 'Mend', desc: 'Heal an ally in range 3 for 10 HP.', cd: 2 },
    blurb: 'Keeps the squad standing. Mace included.' },
  brute: { name: 'Brute', icon: '♜', hp: 24, move: 3, dmg: 8, range: [1, 1], acc: 80, blurb: 'Slow, heavy, honest.' },
  skirm: { name: 'Skirmisher', icon: '♟', hp: 15, move: 5, dmg: 6, range: [1, 1], acc: 88, blurb: 'Fast. Hunts your back line.' },
  hexer: { name: 'Hexer', icon: '♝', hp: 14, move: 3, dmg: 7, range: [1, 3], acc: 78, blurb: 'Curses from the treeline.' },
  warden: { name: 'Ash Warden', icon: '♛', hp: 42, move: 3, dmg: 11, range: [1, 2], acc: 85, blurb: 'The banner it guards was yours once.' },
};

export const MISSIONS = [
  {
    name: 'Mission 1 · The Broken Ford',
    goal: 'Defeat all 4 raiders. Forests give cover (−30% to be hit).',
    map: [
      '....FF....',
      '.F......F.',
      '...~~..#..',
      '..F~~.....',
      '....~~.F..',
      '.#...~~...',
      '....F..~~.',
      '..F....F..',
    ],
    squad: [['knight', 1, 6], ['archer', 0, 7], ['mage', 2, 7], ['cleric', 1, 7]],
    foes: [['brute', 8, 1], ['skirm', 9, 3], ['hexer', 8, 5], ['skirm', 7, 0]],
  },
  {
    name: 'Mission 2 · Hill of Banners',
    goal: 'Defeat all 6 foes. Hills extend archer range and accuracy.',
    map: [
      '.F..HH..F.',
      '....HH....',
      '..#....#..',
      '.F..FF..F.',
      '....FF....',
      '..#....#..',
      '.F......F.',
      '....HH....',
    ],
    squad: [['knight', 4, 7], ['archer', 3, 7], ['mage', 6, 7], ['cleric', 5, 7]],
    foes: [['brute', 4, 1], ['brute', 5, 1], ['hexer', 2, 0], ['hexer', 7, 0], ['skirm', 1, 3], ['skirm', 8, 3]],
  },
  {
    name: 'Mission 3 · The Ash Warden',
    goal: 'Bring down the Ash Warden and its guard. Nova breaks formations.',
    map: [
      'F...##...F',
      '....##....',
      '.F......F.',
      '...F..F...',
      '..H....H..',
      '....FF....',
      '.#......#.',
      '....FF....',
    ],
    squad: [['knight', 4, 7], ['archer', 2, 7], ['mage', 7, 7], ['cleric', 5, 7]],
    foes: [['warden', 3, 1], ['hexer', 2, 1], ['hexer', 7, 1], ['brute', 4, 3], ['skirm', 1, 4], ['skirm', 8, 4]],
  },
];
