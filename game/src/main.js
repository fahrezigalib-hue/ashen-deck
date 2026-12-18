// ASHEN DECK browser UI: renders engine state as DOM, wires mouse + keyboard,
// and stages deterministic scenes for screenshots (?shot=title|battle|draft|
// victory|defeat) plus headless autoplay checks (?autoplay=win|lose).

import { CARDS, ELEMENTS } from './cards.js';
import { createGame, startRun, playCard, endTurn, pickDraft,
         cardPreview, currentIntent, WARDENS } from './engine.js';

const stage = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
let g = createGame(seed);

// ---------- warden figures: inline SVG, one silhouette per warden ----------
function figure(id, h) {
  const art = {
    pyra: `<svg width="${h}" height="${h}" viewBox="0 0 200 200">
      <defs><radialGradient id="pg" cx="50%" cy="68%" r="65%">
        <stop offset="0%" stop-color="#ffd94d"/><stop offset="45%" stop-color="#ff7a33"/>
        <stop offset="100%" stop-color="#8a2408"/></radialGradient></defs>
      <path d="M100 6 C118 52 158 74 158 126 a58 58 0 1 1 -116 0 C42 82 76 60 84 30 C92 52 100 58 106 44 C112 30 104 16 100 6 Z" fill="url(#pg)"/>
      <circle cx="80" cy="126" r="8" fill="#2a0d02"/><circle cx="120" cy="126" r="8" fill="#2a0d02"/>
      <path d="M78 156 Q100 142 122 156" stroke="#2a0d02" stroke-width="7" fill="none" stroke-linecap="round"/></svg>`,
    vex: `<svg width="${h}" height="${h}" viewBox="0 0 200 200">
      <defs><linearGradient id="vg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#d6f2ff"/><stop offset="55%" stop-color="#59c2ff"/>
        <stop offset="100%" stop-color="#155a86"/></linearGradient></defs>
      <path d="M100 4 L138 66 L124 196 L76 196 L62 66 Z" fill="url(#vg)"/>
      <path d="M62 66 L22 118 L58 196 L76 196 Z" fill="#2e7fb8" opacity=".85"/>
      <path d="M138 66 L178 118 L142 196 L124 196 Z" fill="#2e7fb8" opacity=".85"/>
      <path d="M100 4 L100 196" stroke="#eaf8ff" stroke-width="3" opacity=".55"/>
      <circle cx="86" cy="104" r="6.5" fill="#06283d"/><circle cx="114" cy="104" r="6.5" fill="#06283d"/></svg>`,
    ohm: `<svg width="${h}" height="${h}" viewBox="0 0 200 200">
      <defs><linearGradient id="og" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#8a7a5c"/><stop offset="60%" stop-color="#57492f"/>
        <stop offset="100%" stop-color="#332917"/></linearGradient></defs>
      <path d="M52 196 L40 74 L72 30 L128 30 L160 74 L148 196 Z" fill="url(#og)"/>
      <path d="M40 74 L6 128 L34 196 L52 196 Z" fill="#463a26"/>
      <path d="M160 74 L194 128 L166 196 L148 196 Z" fill="#463a26"/>
      <path d="M72 30 L86 92 L74 140 M128 30 L114 92 L126 140" stroke="#ffd94d" stroke-width="4" fill="none" opacity=".8"/>
      <circle cx="82" cy="76" r="7" fill="#ffd94d"/><circle cx="118" cy="76" r="7" fill="#ffd94d"/>
      <path d="M76 112 L124 112" stroke="#1d1508" stroke-width="8" stroke-linecap="round"/></svg>`,
  };
  return art[id] ?? '';
}

// ---------- card face ----------
function bigNumber(c) {
  if (c.dmg) return `${c.dmg}${c.hits > 1 ? `<small> ×${c.hits}</small>` : ''}<small> DMG</small>`;
  if (c.block) return `${c.block}<small> BLOCK</small>`;
  if (c.heal) return `${c.heal}<small> HEAL</small>`;
  if (c.energyGain) return `+${c.energyGain}<small> ENERGY</small>`;
  return '';
}
function cardHtml(c, { key = '', tilt = 0, lift = 0, action = '', index = 0 } = {}) {
  const el = ELEMENTS[c.el];
  const bonus = c.bonus ? ` <span class="bonus">(+${c.bonus} Resonance)</span>` : '';
  return `<div class="card${c.playable === false ? ' unplayable' : ''}" data-action="${action}" data-index="${index}"
      style="--el:${el.color};--deep:${el.deep};--glow:${el.color}66;--tilt:${tilt}deg;--lift:${lift}px"
      title="${c.name}">
    <div class="cost">${c.cost}</div>
    ${c.rare ? '<div class="rare-tag">RARE</div>' : ''}
    <div class="el-band">${el.glyph} ${el.label.toUpperCase()}</div>
    <div class="name">${c.name}</div>
    <div class="big">${bigNumber(c)}</div>
    <div class="text">${c.text}${bonus}</div>
    ${key ? `<div class="key">[${key}]</div>` : ''}
  </div>`;
}

// ---------- screens ----------
function titleHtml() {
  const minis = WARDENS.map((w) => `
    <div class="warden-mini">
      <div class="glyph">${figure(w.id, 74)}</div>
      <h3 style="color:${ELEMENTS[w.el].color}">${w.name}</h3>
      <p><b>${w.maxHp} HP.</b> ${w.rule}</p>
    </div>`).join('');
  return `<div class="screen title-screen">
    <div class="title-eyebrow">A ROGUELIKE DECKBUILDER</div>
    <h1 class="display title-name">ASHEN DECK</h1>
    <div class="title-sub">THREE WARDENS</div>
    <p class="title-blurb">One 12-card deck, three wardens, no second chances. Chain cards of one
      element to build <b>Resonance</b> (+2 damage &amp; block per stack), draft a rare card after
      each kill, and read every <b>telegraphed intent</b> before you commit.</p>
    <div class="warden-row">${minis}</div>
    <button class="btn" data-action="start">▶ &nbsp;ENTER THE ASH GATE</button>
    <p class="title-keys">Click cards or press <span class="kbd">1</span>–<span class="kbd">9</span> ·
      <span class="kbd">E</span> end turn · <span class="kbd">R</span> restart</p>
  </div>`;
}

function battleHtml() {
  const w = g.warden, p = g.player, intent = currentIntent(g);
  const dots = WARDENS.map((_, i) => (i < g.wardenIdx ? '●' : i === g.wardenIdx ? '◉' : '○')).join(' ');
  const status = [
    w.burn ? `<span class="chip">🔥 Burn ${w.burn}</span>` : '',
    w.chill ? `<span class="chip">❄ Chill ${w.chill} (−${w.chill} dmg)</span>` : '',
    w.frozen ? `<span class="chip">🧊 FROZEN</span>` : '',
    p.burn ? `<span class="chip">🔥 You burn: ${p.burn}</span>` : '',
  ].join('');
  const orbs = Array.from({ length: p.maxEnergy }, (_, i) => {
    if (i < p.energy) return '<div class="orb">◆</div>';
    if (i >= p.maxEnergy - p.frozenNext && p.frozenNext > 0 && p.energy + p.frozenNext <= p.maxEnergy && i >= p.energy)
      return '<div class="orb frozen">❄</div>';
    return '<div class="orb spent">◆</div>';
  }).join('');
  const res = g.resonance;
  const resHtml = res.stack > 0
    ? `<div class="resonance hot"><b>RESONANCE ×${res.stack}</b> — next ${ELEMENTS[res.el].label} card
         gains +${(res.stack + 1) * 2}. Switch element and it fades.</div>`
    : `<div class="resonance"><b>Resonance:</b> play two ${'cards'} of one element in a row —
         each repeat gains +2 damage &amp; block.</div>`;
  const n = g.hand.length;
  const hand = g.hand.map((id, i) => cardHtml(cardPreview(g, id), {
    key: i + 1, action: 'play', index: i,
    tilt: (i - (n - 1) / 2) * 2.4, lift: Math.abs(i - (n - 1) / 2) * 5,
  })).join('');
  return `<div class="screen">
    <div class="battle-top">
      <div class="run-meta">WARDEN ${g.wardenIdx + 1} OF 3 &nbsp;<span class="dots">${dots}</span>
        &nbsp;·&nbsp; TURN ${g.turn}</div>
      <div class="score-box"><div class="label">SCORE</div><div class="value">${g.score}</div></div>
    </div>
    <div class="arena">
      <aside class="side-panel">
        <h4>YOUR DECK-BEARER</h4>
        <div class="player-hp">${p.hp}<small> / ${p.maxHp} HP</small></div>
        <div class="hpbar" style="margin-top:9px"><i style="width:${(p.hp / p.maxHp) * 100}%"></i>
          <b>${p.hp} / ${p.maxHp}</b></div>
        <div class="energy-row">${orbs}<span style="font-size:15px;color:#cbb894">energy</span></div>
        <div class="stat-line"><span>🛡 Block</span><b>${p.block}</b></div>
        <div class="stat-line"><span>Draw pile</span><b>${g.deck.length}</b></div>
        <div class="stat-line"><span>Discard</span><b>${g.discard.length}</b></div>
        ${resHtml}
        <div class="log">${g.log.slice(-3).map((l) => `<div>${l}</div>`).join('')}</div>
      </aside>
      <div class="warden-panel">
        <div class="warden-figure">${figure(w.id, 150)}</div>
        <div class="warden-name" style="color:${ELEMENTS[w.el].color}">${w.name}</div>
        <div class="warden-title">${w.title.toUpperCase()}</div>
        <div class="hpbar"><i style="width:${Math.max(0, (w.hp / w.maxHp) * 100)}%"></i>
          <b>${w.hp} / ${w.maxHp} HP</b></div>
        <div class="warden-status">${status}</div>
        <div class="intent${intent.frozen ? ' frozen' : ''}">
          <span class="tag">${intent.frozen ? 'INTENT' : '⚠ INTENT — WHEN YOU END TURN'}</span>${intent.label}
        </div>
      </div>
      <aside class="side-panel">
        <h4>THE RULE OF ${w.name}</h4>
        <p style="font-size:16.5px;line-height:1.55;color:#e3d3b4">${w.rule}</p>
        <div class="stat-line" style="margin-top:12px"><span>Cards played</span><b>${g.stats.cardsPlayed}</b></div>
        <div class="stat-line"><span>Damage dealt</span><b>${g.stats.dmgDealt}</b></div>
        <div class="stat-line"><span>Wardens down</span><b>${g.stats.wardensDown} / 3</b></div>
        <p style="margin-top:14px;font-size:14.5px;line-height:1.6;color:#a98f68">
          Burn ticks through Block. Chill weakens blows. Freeze skips a turn —
          unless Vex freezes <i>you</i>.</p>
      </aside>
    </div>
    <div class="hand-zone">
      <div class="hand">${hand || '<p style="font-size:19px;color:#cbb894;padding:60px 0">Hand empty — end the turn.</p>'}</div>
      <div class="end-turn">
        <button class="btn" data-action="end">END TURN ⏭</button>
        <p><span class="kbd">E</span> · ${w.name} then acts</p>
      </div>
    </div>
  </div>`;
}

function draftHtml() {
  const next = WARDENS[g.wardenIdx + 1];
  const cards = g.draftChoices.map((id, i) =>
    cardHtml({ ...CARDS[id], id, playable: true, bonus: 0 }, { key: i + 1, action: 'draft', index: i })).join('');
  return `<div class="screen center-screen">
    <h2>${g.warden.name} FALLS</h2>
    <p class="sub">You recover <b>+${g.draftHeal ?? 14} HP</b> in the ash (now <b>${g.player.hp}/${g.player.maxHp}</b>).
      Draft <b>1 rare card</b> into your deck — then <b>${next.name}, ${next.title}</b> (${next.maxHp} HP) bars the way.</p>
    <div class="draft-row">${cards}</div>
    <p style="font-size:15px;color:#a98f68">Click a card or press <span class="kbd">1</span>–<span class="kbd">3</span> · deck grows to ${g.deck.length + g.discard.length + g.hand.length + 1} cards</p>
  </div>`;
}

function endHtml(won) {
  const stats = [
    [g.score, 'FINAL SCORE'],
    [`${g.stats.wardensDown}/3`, 'WARDENS DOWN'],
    [g.stats.dmgDealt, 'DAMAGE DEALT'],
    [g.turn, 'TURNS'],
  ].map(([v, k]) => `<div class="end-stat"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');
  return `<div class="screen center-screen${won ? '' : ' defeat'}">
    <div class="title-eyebrow">${won ? 'THE GATE OPENS' : 'THE ASH PREVAILS'}</div>
    <h2 style="font-size:92px;margin-top:10px">${won ? 'VICTORY' : 'DEFEAT'}</h2>
    <p class="sub">${won
      ? `All three wardens are ash. You walk out with <b>${g.player.hp} HP</b> and a deck the fire remembers.`
      : `${g.warden.name} still stands at <b>${g.warden.hp} HP</b>. Shuffle the cinders and try another line.`}</p>
    <div class="end-stats">${stats}</div>
    <button class="btn" data-action="restart">↻ &nbsp;${won ? 'RUN IT AGAIN' : 'TRY AGAIN'}</button>
    <p class="title-keys"><span class="kbd">R</span> or <span class="kbd">Enter</span> to restart</p>
  </div>`;
}

function render() {
  stage.innerHTML =
    g.screen === 'title' ? titleHtml() :
    g.screen === 'battle' ? battleHtml() :
    g.screen === 'draft' ? draftHtml() :
    endHtml(g.screen === 'victory');
}

// ---------- input ----------
function act(action, index) {
  if (action === 'start' || action === 'restart') { g = startRun(createGame(seed)); }
  else if (action === 'play') playCard(g, index);
  else if (action === 'end') endTurn(g);
  else if (action === 'draft') pickDraft(g, index);
  else return;
  render();
}
stage.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (el) act(el.dataset.action, Number(el.dataset.index ?? 0));
});
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k >= '1' && k <= '9') {
    if (g.screen === 'battle') act('play', Number(k) - 1);
    else if (g.screen === 'draft') act('draft', Number(k) - 1);
  } else if (k === 'e' && g.screen === 'battle') act('end');
  else if (k === 'r') act('restart');
  else if (k === 'enter') {
    if (g.screen === 'title') act('start');
    else if (g.screen === 'victory' || g.screen === 'defeat') act('restart');
  }
});
function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 800);
  stage.style.transform = `scale(${s})`;
}
addEventListener('resize', fit);
fit();

// ---------- screenshot staging: real engine states, dressed for the camera ----------
function stageShot(name) {
  g = startRun(createGame(seed));
  if (name === 'title') { g = createGame(seed); }
  else if (name === 'battle') {
    // Mid-fight vs Pyra: Resonance hot, Burn on the player, intent telegraphed.
    g.turn = 3; g.score = 486;
    g.player.hp = 47; g.player.block = 9; g.player.energy = 2; g.player.burn = 2;
    g.warden.hp = 31; g.warden.intentIdx = 1;
    g.resonance = { el: 'fire', stack: 1 };
    g.hand = ['emberJab', 'frostShard', 'stoneSlam', 'voltLash', 'cinderShield'];
    g.deck = g.deck.slice(0, 4); g.discard = ['emberJab', 'glacierGuard', 'ashenMend'];
    g.stats = { dmgDealt: 43, cardsPlayed: 9, wardensDown: 0 };
    g.log = ['Ember Jab hits PYRA for 7.', 'Cinder Shield: +9 Block (Resonance +2).',
             'You catch fire: 2 Burn.'];
  } else if (name === 'draft') {
    g.player.hp = 52; g.score = 612; g.turn = 5;
    g.warden.hp = 0; g.stats = { dmgDealt: 68, cardsPlayed: 14, wardensDown: 1 };
    g.draftChoices = ['pyreNova', 'absoluteZero', 'chainBolt'];
    g.draftHeal = 14; g.screen = 'draft';
    g.deck = g.deck.slice(0, 7);
    g.discard = ['emberJab', 'frostShard', 'voltLash', 'cinderShield', 'ashenMend'];
    g.hand = [];
  } else if (name === 'victory' || name === 'defeat') {
    g.wardenIdx = 2; g.warden = { ...WARDENS[2], hp: name === 'victory' ? 0 : 23,
      burn: 0, chill: 0, frozen: 0, intentIdx: 0 };
    g.player.hp = name === 'victory' ? 31 : 0;
    g.score = name === 'victory' ? 1386 : 874; g.turn = 16;
    g.stats = { dmgDealt: 224, cardsPlayed: 41, wardensDown: name === 'victory' ? 3 : 2 };
    g.screen = name;
  }
  render();
}

// ---------- headless autoplay: greedy bot (win) or passive (lose) ----------
function autoplay(mode) {
  g = startRun(createGame(seed));
  let errors = 0;
  try {
    for (let step = 0; step < 400 && g.screen !== 'victory' && g.screen !== 'defeat'; step++) {
      if (g.screen === 'draft') {
        const best = g.draftChoices.map((id, i) => ({ i, ...cardPreview(g, id) }))
          .sort((a, b) => (b.dmg * (b.hits ?? 1) + b.block + (b.heal ?? 0)) -
                          (a.dmg * (a.hits ?? 1) + a.block + (a.heal ?? 0)))[0];
        pickDraft(g, mode === 'win' ? best.i : 0);
        continue;
      }
      if (mode === 'lose') { endTurn(g); continue; }
      for (let guard = 0; guard < 40 && g.screen === 'battle'; guard++) {
        const intent = currentIntent(g);
        const incoming = intent.frozen ? 0 : intent.total;
        const opts = g.hand.map((id, i) => ({ i, ...cardPreview(g, id) })).filter((c) => c.playable);
        if (!opts.length) break;
        const by = (f) => opts.filter(f).sort((a, b) => b.dmg * (b.hits ?? 1) + b.block - (a.dmg * (a.hits ?? 1) + a.block))[0];
        const pick = by((c) => c.energyGain) ||
          (by((c) => c.dmg) && by((c) => c.dmg).dmg * (by((c) => c.dmg).hits ?? 1) >= g.warden.hp ? by((c) => c.dmg) : null) ||
          (g.player.hp <= 26 ? by((c) => c.heal) : null) ||
          (incoming > g.player.block + 3 ? by((c) => c.block) : null) ||
          by((c) => c.dmg) || by((c) => c.block) ||
          (g.player.hp < g.player.maxHp ? by((c) => c.heal) : null);
        if (!pick || !playCard(g, pick.i)) break;
      }
      if (g.screen === 'battle') endTurn(g);
    }
  } catch (err) { errors++; console.error(err); }
  render();
  const result = `AUTOPLAY ${mode} screen=${g.screen} hp=${g.player.hp} turn=${g.turn} score=${g.score} errors=${errors}`;
  document.title = result;
  const div = document.createElement('div');
  div.id = 'test-result'; div.textContent = result;
  div.style.cssText = 'position:absolute;left:8px;bottom:8px;z-index:9;font-size:13px;color:#8f8;';
  stage.appendChild(div);
}

const shot = params.get('shot');
const auto = params.get('autoplay');
if (shot) stageShot(shot);
else if (auto) autoplay(auto);
else render();
window.__ashen = { get game() { return g; }, act };
