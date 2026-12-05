# Card game redesign plan (v2, after two critiques)

Goal: cleaner, the real printed cards carry the game, and the flow follows how the physical deck is played.
Engine rules and command/rev checks stay; small additive state for the Score Pad rows.

Critics: a physical-play fidelity critic and a design/accessibility critic reviewed v1. Their agreed cuts and
changes are folded in below; their disagreements are resolved as noted.

## Cards
1. **Real card files, trimmed like real cards.** A Node build script (`tools/build-card-art.js`, no dependencies)
   decodes each PNG, trims the 37 px print bleed (to 750 x 1050, poker size at 300 dpi) and writes
   `cardgame/cards/<id>.png`. Shown with rounded corners and a shadow.
2. **The reader's hand: a top-only crop.** For each life event, the script also writes `cardgame/cards/top/<id>.png`,
   cut just above the answer divider (measured per card: 829-917 px of 1125, stored in the catalog as
   `answerTop`). Before the reveal only the top crop is in the page; the full card loads at the reveal. Alt text
   before the reveal stops at the choices. (Physical critic: build-time crops; design critic: crop, don't cover.
   Build-time crops satisfy both and nothing leaks through long-press or devtools.)
3. **Housing pick on real cards.** The 8 printed Housing cards are laid face up in a grid with a one-line HTML
   caption (rent, move-in). Choosing lifts the card and shows the cost preview beside it (below on phones),
   with the confirm button right under the preview. Taken homes leave the table; unpicked homes stay face up.
4. **Career deal.** One quick deal animation of real fronts; the undealt careers stay as a face-down deck with a count.
5. **One sat-out pile.** Center of the table: the face-down event deck (real back, count) and one face-up
   sat-out pile, newest on top. After the reveal the card goes to the pile; it is never shown twice.
6. **Market dip** is set aside face down from setup and shown whole when read in month 11 (8 in Express),
   next to the Grow it guide (R1) for "Hold in a dip". One R1 (and R2 in Express) live in the table sheet,
   not six copies.

## Layout (card and its decision always adjacent)
- Desktop (~1200px, capped ~1040): eyebrow line (Month 3 of 12 · Live it · 38 in deck), heading, then two
  columns: card (~320px) left, decision panel right, top-aligned. Primary button inside the decision panel.
- Narrow panel (~600px): same two columns, card ~240px.
- Phone (375px): one column: eyebrow, heading, card min(300px, 80vw), decision 12px below.
- **Seats** are compact pills in one wrapping row: name, role/state text ("reader, sitting out", "picked",
  "waiting", "budget done"), and debt if any. Phone: one summary line ("1 of 2 picked · Cara next").
  No card thumbnails or chips on seats.
- Results: one list under the card (not on seats), with the payment order spelled out (cash, saved, debt).
- The status line merges into the heading's eyebrow (no duplicate title bar).
- **Table sheet**: one button opens a full-screen `<dialog>` with tabs Score Pads / Table / History / Rules.
  Focus is trapped and returns to the button.

## Score Pad copied from the paper
- Header boxes as printed: Name, Career, Home, Take-home, Goal (7 x take-home), Bills, Left to split, Health
  plan (P7), Auto-invest / mo, Start wellbeing, Renter's (P2), Car (P4), 4% savings (G5).
- Columns: Month, Cash, Saved, Invested, Debt, Credit, Wellbeing, Life Score. Rows: Start, 1-12; the month-9
  row is marked as the Express clock row and Express stops there. Life Score is filled at the end.
- Engine records a row per player at the end of each month (and the Start row after housing). The current
  month shows live values. Phone: one player's pad at a time (player tabs), compact numbers, no sideways scroll.
- Table tab: each player's real Career and Home cards, the unpicked homes, undealt careers count, R1/R2.

## Flow wording that follows the table
- Draw: "Ana, draw a card and read the top and the choices out loud."
- Picks: hand-off curtain as now; seats show who has picked.
- Reveal: "Ana, read the bottom out loud" with the full card flipping in.
- Budget: the 40% loss (if any) and the $0-spend rule are shown on the budget screen. Typed amounts stay the
  main control with "Put the rest in Save". No stepper buttons.

## Robustness
- Command buttons carry `data-rev`; the click sends that rev, so a stale second click fails the engine check.
  Keep the 400 ms guard; ignore key repeat.
- Each animation plays once per state rev (no replay on re-render). Flips 350 ms, reveal 250 ms, deal 300 ms
  with 80 ms stagger; reduced motion = instant.
- Preload the four backs; decode the drawn card's top crop before showing it.
- `loading="lazy"` for the housing grid and sheet images; `decoding="async"` everywhere.

## Cut (both critics)
Seat chips, seat thumbnails, $10/$100 steppers, flip-all pick tokens with check marks, six R1 copies, the
rotated duplicate sat-out card, "cards return" end animation, felt texture, a separate bank tray graphic
(the bank is named in result lines instead: "+$80 cash from the bank", "paid to the bank").
