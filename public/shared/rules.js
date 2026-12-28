// All balance numbers live here.
export const SPEED = 4.4, MAX_LEVEL = 20, BAG = 20, POTION_PRICE = 12, SIGHT = 17;

export const STEP = { tiles: 2.5, cd: 6 }, REACT_LEVEL = 4;

export const CLASSES = {
  warrior: { name: 'Warrior', blurb: 'Tough and close-up', hp: 120, mp: 60, dmg: 12, range: 1.7, rate: .9,
    skills: [{ name: 'Cleave', mp: 15, cd: 5 }, { name: 'Second wind', mp: 25, cd: 14 }], react: { name: 'Brace', cd: 12 } },
  ranger: { name: 'Ranger', blurb: 'Fast bow from afar', hp: 92, mp: 70, dmg: 9.5, range: 6.5, rate: .75,
    skills: [{ name: 'Volley', mp: 18, cd: 5 }, { name: 'Swiftfoot', mp: 15, cd: 10 }], react: { name: 'Line shot', cd: 14 } },
  mage: { name: 'Mage', blurb: 'Fire, frost, thin robes', hp: 78, mp: 110, dmg: 14, range: 6, rate: 1.1,
    skills: [{ name: 'Fireball', mp: 22, cd: 4 }, { name: 'Frost ring', mp: 28, cd: 10 }], react: { name: 'Glass ward', cd: 16 } },
};

// Two points to place at every level. They can be moved for gold at Elder Maren, never for embers.
export const ATTR = {
  might:  { name: 'Might', blurb: 'Weapon damage', each: '+1.5% damage' },
  vigor:  { name: 'Vigour', blurb: 'Health', each: '+7 health' },
  guard:  { name: 'Guard', blurb: 'Defence', each: '+1.5 defence' },
  focus:  { name: 'Focus', blurb: 'Skills and mana', each: '+2% skill power, +3 mana' },
  grace:  { name: 'Grace', blurb: 'Critical hits', each: '+0.6% critical chance' },
};
export const POINTS = 2, ATTR_MAX = 25;
export const spent = p => Object.keys(ATTR).reduce((n, k) => n + (p.attr?.[k] || 0), 0);
export const unspent = p => POINTS * (p.lvl - 1) - spent(p);
export const respecCost = p => p.lvl * 10;

// How a hero looks: [number of choices, default]. Purely visual.
export const FORM = { build: [3, 1], skin: [8, 2], hair: [7, 1], tint: [8, 1], beard: [4, 0], dye: [8, 0], hat: [2, 1], real: [2, 0] };
export const cleanForm = f => Object.fromEntries(Object.entries(FORM).map(([k, [n, d]]) => [k, Number.isInteger(f?.[k]) && f[k] >= 0 && f[k] < n ? f[k] : d]));

export const MOBS = {
  slime:  { name: 'Mere slime', plural: 'mere slimes', lvl: 1, hp: 30, dmg: 4, speed: 1.7, range: 1.2, xp: 11, gold: 3, zone: 'meadow', count: 26, aggro: 0 },
  boar:   { name: 'Tusk boar', plural: 'tusk boars', lvl: 3, hp: 62, dmg: 8, speed: 2.8, range: 1.3, xp: 22, gold: 6, zone: 'woods', count: 20, aggro: 3, heavy: { shape: 'lane', warn: 1.4, len: 4.5, mult: 1.8 } },
  wolf:   { name: 'Moor wolf', plural: 'moor wolves', lvl: 5, hp: 105, dmg: 12, speed: 3.7, range: 1.3, xp: 38, gold: 9, zone: 'moor', count: 20, aggro: 5 },
  bones:  { name: 'Drowned guard', plural: 'drowned guards', lvl: 8, hp: 185, dmg: 19, speed: 2.7, range: 1.5, xp: 68, gold: 15, zone: 'ruins', count: 20, aggro: 5 },
  imp:    { name: 'Cinder imp', plural: 'cinder imps', lvl: 11, hp: 250, dmg: 25, speed: 3.1, range: 4.5, xp: 105, gold: 22, zone: 'ash', count: 18, aggro: 6 },
  crab:   { name: 'Tide crab', plural: 'tide crabs', lvl: 10, hp: 235, dmg: 23, speed: 2.4, range: 1.5, xp: 92, gold: 19, zone: 'quarter', count: 18, aggro: 4, heavy: { shape: 'lane', warn: 1.4, len: 3.4, mult: 1.7 } },
  spider: { name: 'Glass weaver', plural: 'glass weavers', lvl: 16, hp: 430, dmg: 36, speed: 3.3, range: 1.7, xp: 210, gold: 36, zone: 'strand', count: 20, aggro: 5 },
  hull:   { name: 'Hullbreaker', plural: 'Hullbreaker', lvl: 18, hp: 13000, dmg: 58, speed: 2, range: 3.6, xp: 3200, gold: 700, zone: 'wreck', count: 1, aggro: 7, boss: true, heavy: { shape: 'sweep', warn: 2, len: 5.5, mult: 1.7 } },
  dragon: { name: 'Vharox the Cinder', plural: 'dragon', lvl: 14, hp: 9000, dmg: 44, speed: 2.3, range: 3.4, xp: 1500, gold: 400, zone: 'lair', count: 1, aggro: 7, boss: true, heavy: { shape: 'cone', warn: 1.8, len: 6, mult: 1.8 } },
};

// One marked elite of each kind (except slimes) roams the island: tougher, and with better drops.
export const ELITE = { hp: 3, dmg: 1.35, xp: 3, gold: 12, name: { boar: 'Old Splitlip', wolf: 'Grey Mother', bones: 'The Sergeant', imp: 'Cinderking', crab: 'Lockjaw', spider: 'The Widow’s Eldest' } };
export const maxHp = (kind, elite) => MOBS[kind].hp * (elite ? ELITE.hp : 1);

export const QUESTS = [
  { mob: 'slime', n: 5, xp: 50, gold: 25, title: 'Something in the meadow', text: 'The slimes have crept up from the lake again. Clear a few before they reach the gardens.' },
  { mob: 'boar', n: 6, xp: 130, gold: 50, title: 'Trouble in Tuskwood', text: 'Follow the road west. The boars there have charged two of our woodcutters this week.' },
  { mob: 'wolf', n: 7, xp: 320, gold: 90, title: 'Howls on the moor', text: 'Wolves hunt the north road at all hours now. Something in the south has them frightened.' },
  { mob: 'bones', n: 8, xp: 800, gold: 160, title: 'The drowned watch', text: 'The dead guard the eastern ruins still. Lay them to rest, and keep your shield up.' },
  { mob: 'imp', n: 10, xp: 1700, gold: 260, title: 'Sparks from the south', text: 'Imps pour out of the Cinderfall. They throw fire, so do not stand still for long.' },
  { mob: 'dragon', n: 1, xp: 3500, gold: 800, title: 'Vharox', text: 'The dragon is awake at the end of the south road. Take friends. Take potions. Come back.' },
];
export const questAt = i => {
  if (i < QUESTS.length) return QUESTS[i];
  const mob = ['wolf', 'bones', 'imp', 'crab', 'spider', 'dragon', 'hull'][i % 7], m = MOBS[mob], n = m.boss ? 1 : 12;
  return { mob, n, xp: m.xp * n, gold: m.gold * n, title: 'Bounty: ' + m.name, text: 'The island never stays quiet. The usual rate, plus my thanks.' };
};

// Looks only: nothing here may change a stat. Items with a price are sold for embers (the paid currency);
// `earned` ones can only be given by the story.
export const COSMETICS = {
  ferry:   { slot: 'cloak', name: 'Plain ferry cloak', earned: 'Chapter 1 reward', color: '#8a4a34' },
  strand:  { slot: 'cloak', name: 'Storm sail cloak', earned: 'From Captain Roe', color: '#3d5a66' },
  heather: { slot: 'cloak', name: 'Heatherweave cloak', price: 150, color: '#c25b9b' },
  frost:   { slot: 'cloak', name: 'Frostfall cloak', price: 150, color: '#8fd3e8' },
  sun:     { slot: 'cloak', name: 'Sunthread cloak', price: 400, color: '#f2c230' },
  leaves:  { slot: 'aura', name: 'Falling leaves', price: 250, color: '#e8743b' },
  embers:  { slot: 'aura', name: 'Ember trail', price: 300, color: '#ff5a3c' },
  wisp:    { slot: 'pet', name: 'Marsh wisp', price: 350, color: '#a8f0d8' },
  fox:     { slot: 'pet', name: 'Mere fox', price: 500, color: '#e2683a' },
};

export const RARITY = [
  // w is the share of the 22 in 100 kills that drop gear: 13.64%, 5.72% and 2.64% of all kills.
  // Legendaries never drop in the field. They wait for the endgame claims in the design book.
  { name: 'Common', mult: 1, w: 62 }, { name: 'Fine', mult: 1.25, w: 26 },
  { name: 'Rare', mult: 1.6, w: 12 }, { name: 'Legendary', mult: 2.1, w: 0 },
];
export const GEAR = { weapon: { warrior: 'sword', ranger: 'bow', mage: 'staff' }, armor: 'coat', charm: 'charm' };
export const PREFIX = { slime: 'Damp', boar: 'Bristle', wolf: 'Moorfang', bones: 'Drowned', imp: 'Cinder', dragon: 'Vharox', crab: 'Tidal', spider: 'Glasswoven', hull: 'Hullbreaker' };

// What others can see of a hero's gear: 0 for an empty slot, 1 Common to 4 Legendary, for weapon, armor and charm.
export const gearOf = p => ['weapon', 'armor', 'charm'].map(s => p.eq?.[s] ? p.eq[s].rar + 1 : 0);
export const need = l => Math.round(50 * l ** 1.7);
export const sellPrice = it => Math.round(it.pow * (1 + it.rar) * .9) + 2;
export function stats(p) {
  const c = CLASSES[p.cls], pow = s => p.eq[s]?.pow || 0, a = k => p.attr?.[k] || 0;
  return {
    maxhp: Math.round(c.hp + 14 * (p.lvl - 1) + pow('charm') * 3 + a('vigor') * 7),
    maxmp: Math.round(c.mp + 5 * (p.lvl - 1) + a('focus') * 3),
    dmg: Math.round((c.dmg * (1 + .16 * (p.lvl - 1)) + pow('weapon')) * (1 + a('might') * .015)),
    def: Math.round(pow('armor') + a('guard') * 1.5),
    crit: .1 + a('grace') * .006,
    power: 1 + a('focus') * .02,
  };
}
