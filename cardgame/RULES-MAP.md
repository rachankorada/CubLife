# CubLife Pocket Edition: rules map for the web version

Sources (the authority for gameplay):
- `card_list.csv` and `CubLife_all_73_cards_front_then_back.pdf` (the 73 cards; the PNG fronts and backs in `cardgame/art/`)
- `3_QUICK_GUIDE_12x18_4up_duplex.pdf`: the instruction card, a 5 x 7 in Quick-Start Guide, Side 1 and Side 2 ("Guide")
- `4_SCORE_PAD_12x18_4up_duplex.pdf`: Score Pad front (columns) and back, "How your Life Score works" + "Money rules, every month" ("Pad")
- `5_TUCK_BOX...pdf`: "Up to 6 players, ages 8 and up. About 35 minutes, or 9 months in Express."
- `2_MONEY_NOTES...pdf`: 120 play-money notes (+$10 cash notes; debt notes). Notes are a physical counting aid; the Score Pad keeps exact amounts, so the web version tracks exact dollars and shows no notes.

## 1. Inventory (73 cards)

| Group | Printed IDs | Count | Back | Where it enters and leaves play |
|---|---|---|---|---|
| Career | CAR-1 Barista, CAR-2 Daycare aide, CAR-3 Pharmacy tech, CAR-4 Electrician, CAR-5 Truck driver, CAR-6 Teacher, CAR-7 Nurse, CAR-8 App developer | 8, 1 each | Career | Shuffled; one dealt face up to each player at setup and kept all game. Undealt careers stay in the career deck. |
| Housing | HOME-1 Live at home ... HOME-8 Luxury living | 8, 1 each | Housing | Laid out face up; players pick one each in order of lowest take-home; kept all game. Unpicked homes stay on the table. |
| Life event | EV-E1..E9 (Earn it), EV-S1..S9 (Spend & save), EV-C1..C9 (Credit & debt), EV-P1..P9 (Protect it), EV-G1..G8 (Grow it) | 44, 1 each | Life event | Shuffled into the event deck. The reader draws one per month (11 months in a full game, 8 in Express); each drawn card "sits out" (out of play). The deck never runs out (44 cards, at most 11 draws), so there is no reshuffle. |
| Life event (special) | EV-M11 Market dip | 1 | Life event | Pulled out at setup. Read to everyone in month 11 (month 8 in Express) instead of drawing, then out of play. |
| Reference | REF-G1..G6 = R1 "Grow it guide"; REF-X1..X6 = R2 "Express round" | 12 (6 + 6) | Reference | Explicitly listed duplicates: the CSV lists 6 copies of each with their own IDs, and the printed fronts are byte-identical, so they are 2 definitions with 6 instances each. Each player keeps an R1 ("Keep this card all game"); in Express each player also gets an R2. The rest stay in the box. Reference cards have no game effect. |

Not cards: the Quick-Start Guide (instruction card), the Score Pad, 120 money notes, the tuck box.

The catalog is `cardgame/catalog.js` (exact printed text plus structured numbers and effects). `engine.validateCatalog` checks at load: 73 instances, 8/8/45/12, unique IDs, every answer is a printed choice, every effect operation and named handler exists, amounts are positive numbers.

## 2. Rules as printed

- **Objective.** "Win: highest Life Score after 12 months." (Guide 1). Express: "Play 9 months." (Guide 2, R2).
- **Players.** Up to 6 (tuck box). The reader sits each card out and "everyone else picks" (Guide 2), so at least 2. Solo play is not supported.
- **Setup** (Guide 2): 1 everyone draws a Career; 2 lowest take-home picks a Housing card first, pays the move-in cost from start cash, the rest goes on Debt; 3 fill in the Score Pad, the home card sets starting wellbeing; 4 pull out Market dip, shuffle the other life events; 5 the bank.
  - Score Pad header: Take-home, Goal (7 x take-home), Bills, Left to split, Start wellbeing; boxes Health plan (P7), Auto-invest / mo, Renter's (P2), Car (P4), 4% savings (G5). Columns per month: Cash, Saved, Invested, Debt, Credit, Wellbeing. Credit starts at 650 (Pad back).
- **Each month** (Guide 1): 1 Get paid (collect take-home); 2 Budget it (bills pay themselves; split the rest into save, spend, pay debt, invest; one player at a time; "$0 in the spend pile? Lose 1 wellbeing"); 3 Live it (reader draws one life event, reads the top and the choices; everyone else picks A, B or C; reader reads the bottom and sits that card out); 4 Grow it.
- **Reader** rotates every month, going left (Guide 2).
- **Picked wrong?** (Guide 2): the check mark shows who won. Everyone else loses 1 wellbeing. A wrong choice that spends money pays the price on the card; one that uses a card or loan, or says you owe, adds it to Debt; paying a bill late or skipping one is also -30 credit. Prices not on the card: the ER on Sprained ankle is $800 ($2,000 with no health plan); clicking the Scam text is $500.
- **Money rules** (Pad back): pay prices from Cash, then Saved, then the rest on Debt. Leftover cash joins next month's split. Rent + bills over 40% of take-home: -1 wellbeing (every month). Debt grows 2% (every month). In months 3, 6, 9, 12 investments grow 2%, and savings grow 1% if the 4% box (G5) is checked.
- **Market dip** (M11): "Every investment loses 12%. Sell now or hold?" "Selling in a dip locks in the loss."
- **Life Score** (Pad back, out of 1,000, counted once at the end): Savings 0-250 = (saved + invested) / goal x 250, invested counts 1.5x if saved >= 1 month of take-home; Credit 0-250 = 125 + (credit - 650) x 2.5; Debt 0-250 = 250 - 1 point per full $4 owed; Wellbeing 0-250 = wellbeing x 25.

## 3. Engine flow

`setup (deal careers) -> housing picks (lowest take-home first) -> month m: payday -> budget (each player, seat order) -> draw (reader) -> picks (everyone else, going left from the reader, private hand-off) -> reveal + resolve -> grow -> next month ... -> end (score)`. In the Market dip month: `draw -> dip (12% off everyone's investments immediately, then each player chooses hold or sell, reader included) -> result -> grow`.

Every move is a command with the state's revision number; the engine rejects the wrong phase, wrong player, a taken card, a bad amount or a stale revision and changes nothing. Draws come from the shuffled order saved in the match, so a reload never redraws.

## 4. Card effects

Winners apply the card's `win` operations. Wrong pickers get -1 wellbeing plus the `wrong` operations for their letter. The reader sits out (no effect). Prices come from numbers printed in the chosen option, or the amount the option clearly spends from the card's top (cited per card in `why`).

| Card | Winner (check mark) | Wrong-choice prices beyond -1 wellbeing |
|---|---|---|
| E1 First paycheck | C: wellbeing +1 | - |
| E2 Extra hours | A: +$160 cash | - |
| E3 Ask for a raise | A: take-home +$100 a month (from next month) | - |
| E4 Tax refund | A: saved +$300 | - |
| E5 Far-away job | B: wellbeing +1 | - |
| E6 Short check | C: +$80 cash | - |
| E7 Payday choice | C: no fees | A pay $20 |
| E8 Gig money | B: +$300 cash, saved +$100 | - |
| E9 Free class | A: take-home +$150 a month after | - |
| S1 Payday plan | A: saved +$100 | - |
| S2 Flash sale | C: keep $60 (no change) | A pay $60; B pay $120 |
| S3 Car repair | A: pay $600 from savings | B debt +$600; C pay $200 |
| S4 Weekend trip | B: pay $100, wellbeing +1 | A debt +$450 |
| S5 New phone | C: saved +$100 | A pay $1,100; B pay $700 |
| S6 Grocery run | A: wellbeing +1 | B pay $95 (the card prints "you spend $60, not $95") |
| S7 Too many apps | C: save $36 a month (from next month) | - |
| S8 Birthday cash | B: saved +$50, wellbeing +1 | - |
| S9 Little brother | B: wellbeing +1 | - |
| C1 Store card | C: no new debt | - |
| C2 Pay in four | B: no debt | A debt +$200; C debt +$200 |
| C3 Payday loan | C: pay $300 from savings | A debt +$375 |
| C4 First card bill | B: pay $200, credit +10 | A pay $25 and debt +$175; C pay $230 and -30 credit (late) |
| C5 Due dates | A: credit +10 | B -30 credit (late); C -30 credit (skipped) |
| C6 Co-sign ask | C: wellbeing +1 | - |
| C7 Card limit | C: credit +10 | A debt +$500 |
| C8 Low balance | B: move $20 (paid from savings), no fee | A pay $35; C -30 credit (late) |
| C9 Credit report | A: wellbeing +1 | B pay $20 |
| P1 Scam text (2 choices) | B: money safe | A pay $500 (Guide 2) |
| P2 Renter's plan | A: $15 a month (Renter's box), wellbeing +1 | - |
| P3 Warranty | B: keep $90 | A pay $90; C debt +$90 (store card) |
| P4 Car insurance | A: $90 a month (Car box), wellbeing +1 | - |
| P5 Passwords | C: wellbeing +1 | - |
| P6 Sprained ankle | B: pay $200 with a health plan, $400 without | A pay $800 with a health plan, $2,000 without (Guide 2) |
| P7 Health plan | C: $90 a month (Health plan box), wellbeing +1 | - |
| P8 Prize call | B: keep $50 | A pay $50 |
| P9 Cracked screen | A: pay $150 | B pay $900; C debt +$900 |
| G1 Job match | A: invest $80 (paid), job adds $80 (invested +$160 total) | - |
| G2 Start now | A: auto-invest $50 a month | - |
| G3 Hot stock | B: invest $100 (paid, into invested) | - |
| G4 Coin hype | C: keep $500 | A pay $500; B debt +$500 |
| G5 Better bank | A: check the 4% box | - |
| G6 Autopilot | A: auto-invest $50 a month | - |
| G7 Fund fees | C: invested +$10 | - |
| G8 Extra $500 | B: saved +$500 | - |
| M11 Market dip | everyone: invested -12%, then hold or sell | no right/wrong |

## 5. Hand walk-throughs (coded as tests in `tools/cardgame-test.js`)

**Opening.** P1 Barista (take-home $1,917, start cash $800), P2 Nurse ($5,543, $1,500), P3 Electrician ($3,245, $1,100). Housing order: P1, P3, P2. P1 Live at home: no move-in, cash $800, bills 300+0+120+0 = $420 (22%), wellbeing 4, month-1 split $1,497 + $800 = $2,297. P3 Rent a room: $900 move-in from $1,100, cash $200; bills $1,040 (32%); split $2,205 + $200 = $2,405. P2 Luxury living: $2,100 move-in, $600 on debt; bills 1,850+170+80+350 = $2,450 = 44% of take-home, so -1 wellbeing (5 -> 4); split $3,093. P1 reads C3 Payday loan: P2 picks C (wins, pays $300 from savings), P3 picks A (-1 wellbeing, debt +$375). Grow: P3's debt $375 x 1.02 = $382.50 -> $383.

**Endgame.** Nurse: goal 7 x $5,543 = $38,801. Saved $6,000 (at least one month of take-home) so invested $3,000 counts 1.5x: $10,500 / $38,801 x 250 = 67.6 -> 68. Credit 670 -> 125 + 20 x 2.5 = 175. Debt $400 -> 250 - 100 = 150. Wellbeing 6 -> 150. Life Score 543.

## 6. Rule decisions (confirmed by the game owner, 2026-12-05)

1. **Spend pile = Cash.** The four piles map to the Score Pad columns: save -> Saved, invest -> Invested, pay debt -> Debt, spend -> Cash. Cash pays event prices first; whatever is left "joins next month's split". Start cash left after move-in also joins month 1's split.
2. **Student loan** on a Career card is a monthly payment that is part of Bills (it matches the simulator's monthly loan payments; there is no student-loan balance on the Score Pad). It does not count as Debt.
3. **"Rent + bills over 40%"** uses the Score Pad Bills box: rent + power & water + car gas + student loan, against the current take-home (raises included). Monthly plan costs from P2/P4/P7 are paid with bills but not counted in the 40% test.
4. **"A month" effects** (E3, E9, S7, P2, P4, P7, G2, G6) start next month, because this month's pay has already happened. Auto-invest and the $36 auto-save come out of pay after bills and plans, only from money that is there.
5. **Goal and the 1-month test** use the take-home printed on the Career card (written on the Score Pad at setup); raises don't move the goal.
6. **Gains with "+" are from the bank** ("saved +$300", "+$80 cash", "invested +$10"). "Invest $X" / "pay $X" are paid by the player (Cash, Saved, Debt). "From savings" (S3, C3) pays Saved first, then Cash, then Debt. C8 "move $20" is treated as paying the $20 bill from savings.
7. **Wrong-choice prices** only where the option names an amount or clearly spends the card's stated amount (listed in section 4). Options with no amount (e.g. "Borrow money to start", "Give your bank number", "A prepaid card with fees") cost only the -1 wellbeing. Choices that spend a windfall only the winner receives (E4-B "Blow it this weekend", S8-A "Spend it all today", G8-C "Spend it on a trip") also cost only -1 wellbeing. Choices that borrow or use a card with no printed amount (C1-A, C6-A/B, S9-C, G3-C) add no debt.
8. **Market dip** applies -12% to everyone immediately; then each player picks hold or sell. Selling moves the remaining investments to Saved (no further 2% growth, no 1.5x). There is no right/wrong pick, so no wellbeing loss.
9. **Picks are private.** Players pick one at a time behind a hand-off screen, so nobody copies. Budgets are public, like the Score Pad.
10. **Ties** share the win (no printed tie-breaker).
11. **Rounding.** Whole dollars; growth and the dip round to the nearest dollar; Savings and Credit parts round to the nearest point; the Debt part takes 1 point per full $4 owed ($7 owed = 249); the total is the sum of the parts. Wellbeing has no printed cap or floor; only the score part is clamped to 0-250.
12. **Month 1 reader** is seat 1 (the printed rules don't say who reads first).
13. **Housing pick order** after the first player: everyone picks in rising take-home order (the Guide only says the lowest picks first; "going left" would be the other reading).
14. **The spend pile costs nothing by itself** (assumption 1), so $1 there avoids the /usr/bin/bash-spend wellbeing loss. When bills use all the pay, the split is forced to $0 and that player also loses 1 wellbeing for an empty spend pile, on top of the 40% loss. Both follow the print literally.
