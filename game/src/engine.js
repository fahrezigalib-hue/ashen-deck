// ASHEN DECK rules engine: pure state transitions, no DOM. The browser UI
// (main.js) renders this state; the same module runs under Node for balance tests.
//
// A run is three wardens back to back. Each turn: 3 energy, draw 5, play cards,
// end turn, the warden performs the intent it telegraphed. Between wardens the
// player heals 14 and drafts 1 of 3 rare cards into the deck.
//
// Resonance: consecutive cards of the same element in one turn build a stack;
// each stack adds +2 to that card's damage and block. Switching element resets it.
// Statuses: Burn ticks for its stacks at the start of the bearer's turn (ignores
// Block, then decays by 1), Chill cuts the warden's attack damage per stack,
// Block absorbs attack damage, Freeze makes the warden skip its intent — and
// Vex freezes the player's energy instead.

import { CARDS, STARTER_DECK, RARE_POOL } from './cards.js';

export const WARDENS = [
  {
    id: 'pyra', name: 'PYRA', title: 'Warden of Cinders', el: 'fire', maxHp: 52,
    rule: 'Her blows set you burning: Burn ticks through Block every turn.',
    pattern: [
      { dmg: 8,  burn: 2 },
      { dmg: 12 },
      { dmg: 5,  burn: 3 },
      { dmg: 14 },
    ],
  },
  {
    id: 'vex', name: 'VEX', title: 'Warden of the Still Cold', el: 'frost', maxHp: 68,
    rule: 'She freezes your energy: frozen orbs give nothing next turn.',
    pattern: [
      { dmg: 6,  freezeEnergy: 1 },
      { dmg: 12 },
      { dmg: 8,  freezeEnergy: 1 },
      { dmg: 17 },
    ],
  },
  {
    id: 'ohm', name: 'OHM', title: 'Warden of the Deep Stone', el: 'stone', maxHp: 88,
    rule: 'He strikes twice — and below half health, enrage makes every blow heavier.',
    pattern: [
      { dmg: 6, hits: 2 },
      { dmg: 15 },
      { dmg: 7, hits: 2 },
      { dmg: 20 },
    ],
  },
];

const PLAYER_MAX_HP = 65;
const BASE_ENERGY = 3;
const HAND_SIZE = 5;
const DRAFT_HEAL = 14;

// Small deterministic PRNG so a seed always deals the same run.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame(seed = 1) {
  return {
    screen: 'title', // title | battle | draft | victory | defeat
    seed,
    rand: mulberry32(seed),
    player: { hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP, block: 0, energy: BASE_ENERGY,
              maxEnergy: BASE_ENERGY, frozenNext: 0, burn: 0 },
    deck: [], hand: [], discard: [],
    wardenIdx: 0, warden: null,
    resonance: { el: null, stack: 0 },
    turn: 1, score: 0, log: [], draftChoices: [],
    stats: { dmgDealt: 0, cardsPlayed: 0, wardensDown: 0 },
    lastEvent: '',
  };
}

function shuffle(g, pile) {
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(g.rand() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return pile;
}

function note(g, text) {
  g.log.push(text);
  if (g.log.length > 5) g.log.shift();
  g.lastEvent = text;
}

export function startRun(g) {
  g.player = { hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP, block: 0, energy: BASE_ENERGY,
               maxEnergy: BASE_ENERGY, frozenNext: 0, burn: 0 };
  g.deck = shuffle(g, [...STARTER_DECK]);
  g.hand = []; g.discard = []; g.log = [];
  g.score = 0; g.turn = 1;
  g.stats = { dmgDealt: 0, cardsPlayed: 0, wardensDown: 0 };
  beginWarden(g, 0);
  note(g, 'The ash gate closes behind you. PYRA rises.');
  return g;
}

function beginWarden(g, idx) {
  const spec = WARDENS[idx];
  g.wardenIdx = idx;
  g.warden = { ...spec, hp: spec.maxHp, burn: 0, chill: 0, frozen: 0, intentIdx: 0 };
  g.discard.push(...g.hand);
  g.hand = [];
  g.player.block = 0;
  g.player.burn = 0;
  g.player.frozenNext = 0;
  g.resonance = { el: null, stack: 0 };
  g.screen = 'battle';
  startPlayerTurn(g);
}

// The intent the warden will perform when the player ends the turn, with
// Chill and Ohm's enrage already folded into the numbers shown.
export function currentIntent(g) {
  const w = g.warden;
  if (!w) return null;
  if (w.frozen > 0) return { frozen: true, dmg: 0, hits: 0, label: 'FROZEN — skips its turn' };
  const base = w.pattern[w.intentIdx % w.pattern.length];
  const enraged = w.id === 'ohm' && w.hp <= w.maxHp / 2;
  const perHit = Math.max(0, base.dmg + (enraged ? 4 : 0) - w.chill);
  const hits = base.hits ?? 1;
  const parts = [`${perHit}${hits > 1 ? ` × ${hits}` : ''} damage`];
  if (base.burn) parts.push(`+ ${base.burn} Burn`);
  if (base.freezeEnergy) parts.push(`freeze ${base.freezeEnergy} energy`);
  if (enraged) parts.push('ENRAGED');
  return { ...base, dmg: perHit, hits, enraged, total: perHit * hits,
           label: parts.join(' · ') };
}

function drawCards(g, n) {
  for (let i = 0; i < n; i++) {
    if (g.deck.length === 0) {
      if (g.discard.length === 0) return;
      g.deck = shuffle(g, g.discard);
      g.discard = [];
    }
    g.hand.push(g.deck.pop());
  }
}

function startPlayerTurn(g) {
  const p = g.player;
  p.block = 0;
  p.energy = Math.max(0, p.maxEnergy - p.frozenNext);
  p.frozenNext = 0;
  g.resonance = { el: null, stack: 0 };
  drawCards(g, HAND_SIZE);
}

// What a card would do right now, Resonance bonus included — the UI prints
// these numbers on the card face so the bonus is never a surprise.
export function cardPreview(g, cardId) {
  const c = CARDS[cardId];
  const stack = g.resonance.el === c.el ? g.resonance.stack + 1 : 0;
  const bonus = stack * 2;
  return {
    ...c, id: cardId, resonanceStack: stack, bonus,
    dmg: c.dmg ? c.dmg + bonus : 0,
    block: c.block ? c.block + bonus : 0,
    playable: g.screen === 'battle' && c.cost <= g.player.energy,
  };
}

export function playCard(g, handIdx) {
  if (g.screen !== 'battle') return false;
  const cardId = g.hand[handIdx];
  if (!cardId) return false;
  const c = cardPreview(g, cardId);
  if (c.cost > g.player.energy) return false;

  g.hand.splice(handIdx, 1);
  g.discard.push(cardId);
  g.player.energy -= c.cost;
  g.resonance = { el: c.el, stack: c.resonanceStack };
  g.stats.cardsPlayed++;

  const w = g.warden;
  if (c.dmg) {
    const hits = c.hits ?? 1;
    for (let i = 0; i < hits && w.hp > 0; i++) {
      w.hp -= c.dmg;
      g.stats.dmgDealt += c.dmg;
      g.score += c.dmg * 2;
    }
    note(g, `${c.name} hits ${w.name} for ${c.dmg}${hits > 1 ? ` × ${hits}` : ''}` +
            (c.bonus ? ` (Resonance +${c.bonus})` : '') + '.');
  }
  if (c.block) { g.player.block += c.block; note(g, `${c.name}: +${c.block} Block.`); }
  if (c.heal) {
    const healed = Math.min(c.heal, g.player.maxHp - g.player.hp);
    g.player.hp += healed;
    note(g, `${c.name}: healed ${healed} HP.`);
  }
  if (c.burn) { w.burn += c.burn; note(g, `${w.name} burns (${w.burn} stacks).`); }
  if (c.chill) { w.chill += c.chill; note(g, `${w.name} chilled (${w.chill}): its blows weaken.`); }
  if (c.freeze) { w.frozen += c.freeze; note(g, `${w.name} is FROZEN solid.`); }
  if (c.energyGain) { g.player.energy += c.energyGain; note(g, `${c.name}: +${c.energyGain} energy.`); }
  if (c.draw) drawCards(g, c.draw);

  if (w.hp <= 0) wardenDown(g);
  return true;
}

function wardenDown(g) {
  const w = g.warden;
  w.hp = 0;
  g.stats.wardensDown++;
  g.score += 250;
  note(g, `${w.name} shatters into ash. +250`);
  if (g.wardenIdx >= WARDENS.length - 1) {
    g.score += g.player.hp * 5;
    g.screen = 'victory';
    return;
  }
  // Draft: heal, then offer 3 distinct rares.
  const healed = Math.min(DRAFT_HEAL, g.player.maxHp - g.player.hp);
  g.player.hp += healed;
  const pool = shuffle(g, [...RARE_POOL]);
  g.draftChoices = pool.slice(0, 3);
  g.draftHeal = healed;
  g.screen = 'draft';
}

export function pickDraft(g, choiceIdx) {
  if (g.screen !== 'draft') return false;
  const cardId = g.draftChoices[choiceIdx];
  if (!cardId) return false;
  g.discard.push(cardId); // joins the deck cycle for the next warden
  note(g, `${CARDS[cardId].name} joins your deck (${g.deck.length + g.discard.length + g.hand.length} cards).`);
  g.draftChoices = [];
  beginWarden(g, g.wardenIdx + 1);
  note(g, `${g.warden.name}, ${g.warden.title}, bars the way.`);
  return true;
}

export function endTurn(g) {
  if (g.screen !== 'battle') return false;
  const p = g.player;
  const w = g.warden;
  g.discard.push(...g.hand);
  g.hand = [];
  g.resonance = { el: null, stack: 0 };

  // Warden's Burn ticks before it can act — it can die to its own flames.
  if (w.burn > 0) {
    w.hp -= w.burn;
    g.score += w.burn * 2;
    note(g, `Burn sears ${w.name} for ${w.burn}.`);
    w.burn = Math.max(0, w.burn - 1);
    if (w.hp <= 0) { wardenDown(g); return true; }
  }

  const intent = currentIntent(g);
  if (w.frozen > 0) {
    w.frozen--;
    note(g, `${w.name} is frozen and cannot move.`);
  } else {
    for (let i = 0; i < intent.hits; i++) {
      const absorbed = Math.min(p.block, intent.dmg);
      p.block -= absorbed;
      p.hp -= intent.dmg - absorbed;
    }
    if (intent.total > 0) note(g, `${w.name} strikes for ${intent.dmg}${intent.hits > 1 ? ` × ${intent.hits}` : ''}.`);
    if (intent.burn) { p.burn += intent.burn; note(g, `You catch fire: ${p.burn} Burn.`); }
    if (intent.freezeEnergy) {
      p.frozenNext = Math.min(2, p.frozenNext + intent.freezeEnergy);
      note(g, `VEX freezes ${intent.freezeEnergy} of your energy.`);
    }
    w.intentIdx++;
  }
  if (p.hp <= 0) {
    p.hp = 0;
    g.screen = 'defeat';
    note(g, 'The ash takes another deck.');
    return true;
  }

  // New player turn: your Burn ticks through Block, then you draw fresh.
  g.turn++;
  if (p.burn > 0) {
    p.hp -= p.burn;
    note(g, `Burn sears you for ${p.burn}.`);
    p.burn = Math.max(0, p.burn - 1);
    if (p.hp <= 0) { p.hp = 0; g.screen = 'defeat'; return true; }
  }
  startPlayerTurn(g);
  return true;
}
