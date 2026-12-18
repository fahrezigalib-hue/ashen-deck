// ASHEN DECK card catalogue: 8 starter cards (the opening deck draws from these)
// and 8 rare cards offered in the draft between wardens. Four elements — Fire,
// Frost, Storm, Stone — drive the Resonance rule: play cards of one element in a
// row and each repeat hits harder and guards thicker.

export const ELEMENTS = {
  fire:  { label: 'Fire',  glyph: '▲', color: '#ff7a33', deep: '#7a2408' },
  frost: { label: 'Frost', glyph: '◆', color: '#59c2ff', deep: '#0d3d5c' },
  storm: { label: 'Storm', glyph: 'ϟ', color: '#ffd94d', deep: '#6b5205' },
  stone: { label: 'Stone', glyph: '⬟', color: '#b8a88a', deep: '#4a3f2a' },
};

// Fields: cost = energy, dmg/block/heal/draw/energyGain are flat values,
// burn/chill/freeze apply status stacks, hits repeats the damage.
export const CARDS = {
  emberJab:    { name: 'Ember Jab',    el: 'fire',  cost: 1, dmg: 7,
                 text: 'Deal 7 damage.' },
  cinderShield:{ name: 'Cinder Shield',el: 'fire',  cost: 1, block: 7,
                 text: 'Gain 7 Block.' },
  frostShard:  { name: 'Frost Shard',  el: 'frost', cost: 1, dmg: 6, chill: 1,
                 text: 'Deal 6 damage. Apply 1 Chill.' },
  glacierGuard:{ name: 'Glacier Guard',el: 'frost', cost: 1, block: 8,
                 text: 'Gain 8 Block.' },
  voltLash:    { name: 'Volt Lash',    el: 'storm', cost: 1, dmg: 5, draw: 1,
                 text: 'Deal 5 damage. Draw 1 card.' },
  staticWard:  { name: 'Static Ward',  el: 'storm', cost: 1, block: 6, draw: 1,
                 text: 'Gain 6 Block. Draw 1 card.' },
  stoneSlam:   { name: 'Stone Slam',   el: 'stone', cost: 2, dmg: 13,
                 text: 'Deal 13 damage.' },
  ashenMend:   { name: 'Ashen Mend',   el: 'stone', cost: 1, heal: 6,
                 text: 'Heal 6 HP.' },

  pyreNova:    { name: 'Pyre Nova',    el: 'fire',  cost: 3, dmg: 20, burn: 2, rare: true,
                 text: 'Deal 20 damage. Apply 2 Burn.' },
  phoenixHeart:{ name: 'Phoenix Heart',el: 'fire',  cost: 2, heal: 12, block: 8, rare: true,
                 text: 'Heal 12 HP. Gain 8 Block.' },
  absoluteZero:{ name: 'Absolute Zero',el: 'frost', cost: 3, dmg: 15, freeze: 1, rare: true,
                 text: 'Deal 15 damage. Freeze the warden.' },
  winterAegis: { name: 'Winter Aegis', el: 'frost', cost: 2, block: 16, draw: 1, rare: true,
                 text: 'Gain 16 Block. Draw 1 card.' },
  chainBolt:   { name: 'Chain Bolt',   el: 'storm', cost: 2, dmg: 9, hits: 2, rare: true,
                 text: 'Deal 9 damage twice.' },
  overcharge:  { name: 'Overcharge',   el: 'storm', cost: 0, energyGain: 2, draw: 1, rare: true,
                 text: 'Gain 2 Energy. Draw 1 card.' },
  mountainWrath:{ name: "Mountain's Wrath", el: 'stone', cost: 3, dmg: 26, rare: true,
                 text: 'Deal 26 damage.' },
  obsidianBastion:{ name: 'Obsidian Bastion', el: 'stone', cost: 2, block: 14, heal: 6, rare: true,
                 text: 'Gain 14 Block. Heal 6 HP.' },
};

// The 12-card opening deck; two drafts grow it to 14 by the final warden.
export const STARTER_DECK = [
  'emberJab', 'emberJab', 'emberJab', 'cinderShield',
  'frostShard', 'frostShard', 'glacierGuard',
  'voltLash', 'voltLash', 'staticWard',
  'stoneSlam', 'ashenMend',
];

export const RARE_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rare);
