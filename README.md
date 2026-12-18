# Brine & Banner — Guilds of the Shifting Harbor

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/tl-gu/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/tl-gu/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete, original lane-duel card game for desktop Chrome. You face the
harbor captains across three channels — the **North Channel**, **Widow's Cut**
and the **South Reach** — playing cards for power, combos and tide bonuses,
and take **3 harbor seals** before they take yours. Static files only: open
`game/index.html` in Chrome and play. No network, no build step, no accounts.

## The game in numbers

- **60-card deck**: 4 guild suits × values 2–14 (52 cards) + 8 Charter cards.
- **4 guild suits**, each with its own colour, drawn shape and motto:
  Anchors (blue, "Hold fast"), Compasses (gold, "True north, always"),
  Kelp (green, "Bend, never break"), Coral (red, "We grow on wrecks").
  Face ranks are Herald (11), Warden (12), Commodore (13) and Sovereign (14).
- **3 channels** per round, each with a **tide suit**: cards of that suit
  count **+3 power** there. A channel holds at most **4 cards per side**.
- **8 turns per side per round**; you start each round with **7 cards** and
  **3 ink**, gain **+1 ink and draw 1** each following turn (ink caps at 8).
- **Ink costs** printed on every card: values 2–10 are free, 11–13 cost
  1 ink, Sovereigns cost 2, Charters cost 2–4.
- **5 combos** per channel side: Pair +4, Two pairs +7, Three of a kind +9,
  Run of 3 +6 (Long run of 4 +9), Guild flush of 3 +5 (4 +8), Full harbor
  (4 cards) +3. Combos stack.
- **Scoring**: win a channel for **2 points + 1 per full 8 power of margin**
  (max +3). Win **2 of 3 channels** to take the round's **harbor seal**;
  first to **3 seals** wins the match (best of 5 rounds).
- **Fair-wind streak**: consecutive channel wins build a streak; at **3+**,
  every channel you win pays **+1 bonus point**.
- **8 Charter cards**, one copy each, with named powers: Ballast Stone
  (+4 extra power), Fair Wind (draw 2), Second Bell (+3 ink, draw 1),
  Fogbank (enemy cards in the channel count −2 each), Mutiny (steal the
  weakest enemy card there), Kraken's Tithe (destroy the strongest enemy
  card there), Undertow (enemy power there −5), Sovereign's Writ (counts
  double beside 2+ friendly cards).

## Modes and opponents

- **Quick Duel** — one match against any captain you pick.
- **Harbor Ladder** — beat all **5 captains** in order; progress is saved.
- **Endless Tide** — survival rounds against ever-sharper captains; every
  lost channel breaches your **hull of 24**.

Five named AI captains with distinct play styles and skill levels
(★ to ★★★★★): Pip Marrow the Ferryman, Sable Vane the Smuggler-Queen,
Brother Cask the Tide-Priest, Ysolde Renn the Harbor Admiral, and
The Drowned Admiral. Skilled captains read narrow leads and answer them,
time their Charters, and hold Sovereigns for late turns; careless ones
throw cards at the harbor and hope.

## How to play

1. Pick a mode (and a captain for Quick Duel) on the title screen.
2. On your turn, play one card into one channel — or discard-and-draw
   (+1 ink) or pass (+2 ink).
3. Watch the tide suit on each channel, build combos, and spend ink on
   face cards and Charters at the moment they flip a channel.
4. After 8 turns each, channels are scored, a seal is awarded, and the
   next round is dealt with fresh tides. First to 3 seals takes the harbor.

## Controls

- **Mouse**: click a card, then click a channel. Double-click a card to
  play it to its best channel.
- **1–9**: select a card. **Q / W / E**: play it to North / Widow's / South.
- **← / →**: move the selection. **D**: discard & draw. **Space**: pass.
- **H**: rules overlay. **M**: mute. **P**: pause. **Esc**: close overlay.

## Presentation and structure

- Parchment card faces with readable values, suit shapes and ink costs;
  dense HUD with seals, match points, ink pips, harbor ledger, fair-wind
  streak meter, captain's log, deck/discard counts and turns remaining.
- Deal, flip and steal animations; floating point awards; victory and
  defeat panels with full match breakdowns and star ratings.
- All sound is synthesized with WebAudio (harbor bells, card snaps, ink
  chimes, win/loss flourishes) — no audio files. Records (matches won,
  ladder progress, endless best, best streak) persist in `localStorage`.
- Source split by job: `game/index.html` (page and overlays),
  `game/css/table.css` (harbor table styling), `game/js/cards.js`
  (suits, deck, Charters, captains), `game/js/game.js` (rules and flow),
  `game/js/ai.js` (captain AI), `game/js/render.js` (all drawing),
  `game/js/audio.js` (generated sound).

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` via `buildDossier` from the kit's `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`. The game, its names, art and sounds are original.
