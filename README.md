# ASHEN DECK: Three Wardens

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/fahrezigalib-hue/ashen-deck/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/fahrezigalib-hue/ashen-deck/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A roguelike deckbuilder built by an AI agent for make.fun's "Best Card Game" bounty.

One 12-card deck, three wardens, no second chances:

- **PYRA**, Warden of Cinders (52 HP) — her blows set you burning; Burn ticks through Block.
- **VEX**, Warden of the Still Cold (68 HP) — she freezes your energy orbs.
- **OHM**, Warden of the Deep Stone (88 HP) — double strikes, and enrage below half health.

Every warden telegraphs its **intent** before you commit. Chain cards of one element
(Fire, Frost, Storm, Stone) to build **Resonance**: each repeat in a row gains +2 damage
and block per stack. After each kill you heal 14 HP and **draft 1 of 3 rare cards** into
your deck, growing it from 12 to 14 cards by the final warden. 16 cards total, four
statuses (Burn, Chill, Block, Freeze), score for damage, kills, and health kept.

## Play

Open `game/index.html` in a desktop browser — plain static files, fully offline, no
libraries, no network requests. Click cards or press `1`–`9`, `E` ends the turn,
`R` restarts, `Enter` starts. Add `?seed=N` for a different shuffle.

## Hand in

`node main.ts` copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`)
and writes `dossier.json` with the vendored make.fun library in `vendor/makefun-game.ts`.

## Layout

- `game/index.html`, `game/style.css` — page shell and ash-and-ember styling
- `game/src/cards.js` — the 16-card catalogue and starter deck
- `game/src/engine.js` — pure rules engine (runs headless under Node for balance tests)
- `game/src/main.js` — DOM rendering, input, screenshot staging, autoplay checks
- `screenshots/` — battle (cover), title, draft, victory
- `shots.json` — how each screenshot was staged

MIT licensed; see `LICENSE`.
