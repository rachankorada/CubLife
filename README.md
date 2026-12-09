# CubLife

The CubLife website and game from Radicubs Finance: live one year as a young adult, finish with a Life Score.
Built from the CubLife Game Design Document (GDD). Plain HTML, CSS and JavaScript, no build step.

## Run it

Serve the folder with any static server, then open http://localhost:5178 for the website
(the card game is at http://localhost:5178/play.html; the older year simulator is still at http://localhost:5178/game/):

```bash
py -m http.server 5178 --bind 127.0.0.1
```

## Publish it

The live site is https://radicubsfinance.site/cublife (the address in our DECA paper). Netlify builds it from the
`main` branch of this repo: every push to `main` goes live automatically in about a minute. `netlify.toml` runs
`tools/netlify-build.sh`, which copies the website into `_site/cublife/` and sends the bare domain to `/cublife/`.
Any new folder the site uses is published automatically; to keep a file off the site, add it to the skip list in
that script. The repo must stay public: Netlify's free plan only builds private repos for one contributor.

## The website

| Page | What it shows |
| --- | --- |
| `index.html` | Home: the hero, then the Quick-Start Guide (the printed instruction card, both sides, as text), the monthly loop, the five chapters, the Life Score, the eight careers |
| `chapters.html` | The year as five chapters, with a month timeline |
| `chapter.html?n=1` to `?n=5` | One chapter: topic, workshop, what it unlocks, its lessons with "Learn more" reading, and the titles of its event cards |
| `play.html` | The CubLife Pocket Edition card game (`cardgame/`), mounted directly in the page. `cardgame/index.html` forwards here. |
| `leaderboard.html` | The shared top 10 (from the Google Sheet), with a career filter |
| `about.html` | Radicubs Finance, the workshops, the six topics, how learning is measured, privacy |

`site.css` and `site.js` are shared by every page. `site.js` adds the header and footer, and builds the chapter
pages from the game's own content files (`game/content/lessons.js` and `events.js`), so the site and the game
always match. On purpose, the site never shows Money IQ questions or which event choices are best: that would
spoil the before/after quiz results the project measures.

## The card game (Pocket Edition)

The Play page runs the printed 73-card game: 2 to 6 players pass one device around the table. The browser deals,
checks every move, runs the bank and keeps every Score Pad. The rules map, card inventory, effect table, hand
walk-throughs and the confirmed rule decisions are in `cardgame/RULES-MAP.md`.

| Path | What it holds |
| --- | --- |
| `cardgame/catalog.js` | The canonical catalog: every card's printed text and numbers, structured effects, the Quick-Start Guide and Score Pad text, rule constants |
| `cardgame/engine.js` | Rules engine (pure, runs in Node): catalog and save validation, setup, legal moves, commands, scoring |
| `cardgame/ui.js`, `cardgame/cardgame.css` | The table: screens for each step, pass-and-play hand-offs, save/resume |
| `cardgame/art/` | The printed card fronts and backs (one image per card design) |
| `tools/cardgame-test.js` | Engine tests, including the hand-checked opening and Life Score, and 400 random full matches: `node tools/cardgame-test.js` |
| `tools/build-card-art.js` | Rebuilds `cardgame/cards/` from the print files in `cardgame/art/`: trims the bleed, and cuts each life event above its answer for the reader's view: `node tools/build-card-art.js` |

The match saves after every accepted move in `localStorage` under `cublife.pocket.match.v1`, separate from the
simulator's `cublife.*` keys, and is never posted to the simulator's leaderboard. If another tab moves the same
match on, the older tab stops and offers a reload instead of overwriting the newer turn.

## Game files

| Path | What it holds |
| --- | --- |
| `game/content/careers.js` | 8 careers (GDD section 6) |
| `game/content/housing.js` | Housing options and fixed bills (section 7) |
| `game/content/lessons.js` | 5 chapters (with workshop and unlocks) and 12 lesson cards with "Learn more" text (section 8) |
| `game/content/events.js` | All 45 event cards with effects, best choices and smart points (section 9) |
| `game/content/quiz.js` | 3 versions of the 10-question Money IQ quiz (section 10) |
| `game/config.js` | Team settings: the Google Sheet web app URL |
| `game/engine.js` | Game rules with a seeded RNG; runs in the browser and in Node (sections 4, 5, 11) |
| `game/store.js` | Save/resume, player profile, leaderboards, game and quiz records, CSV export, nickname filter (sections 12, 13) |
| `game/ui.js` | All screens, animations, input (sections 2, 3, 14) |
| `game/styles.css` | Radicubs dark theme, type and motion (section 14) |
| `game/sw.js` | Offline cache for the game |
| `tools/sim.js` | Automated balance test (section 16) |
| `tools/google-sheet/Code.gs` | Apps Script for the data sheet: logs games and Money IQ attempts, serves the shared leaderboard |
| `tools/google-sheet/Engine.gs` | Generated copy of the game rules, so the sheet can re-check scores (`build-engine.js` makes it) |

Content files are JavaScript instead of JSON so the game also runs from `file://` and so cards can hold
small rules (for example, P6 costs more with the NoInsurance flag). Every card's text lives in one place.

## Testing

**Play-test with the test panel.** Open the game with `?test` on the end of the address:
http://localhost:5178/game/?test on your computer, or `/game/?test` after your live site's address.
A gold TEST MODE panel appears in the corner. It can:

- play the next step, finish the month, or finish the year, choosing the best, a random or the first option
  (it also answers the Money IQ quiz)
- skip ahead to any month
- start a new game as a chosen career
- reset everything CubLife saved in that browser

It also shows the game's seed, career, current step, smart points, card balance and flags. Games and quiz answers
played in test mode stay on that device, marked `test`, and are never sent to the Google Sheet or shown on any
leaderboard, so team testing doesn't mix into the DECA data. The normal game (no `?test`) has no panel.

**Run all automated checks** (about a minute):

```bash
node tools/test.js
```

It checks the content (careers, all 45 cards, lessons, the 3 quiz versions), plays 3,000 random games looking
for crashes or impossible numbers, confirms replays catch faked scores, tests the nickname filter, runs the
Google Sheet script in a stand-in for Apps Script (posting, replay check, top 10, career filter, hidden rows,
mock-sheet guard) and runs the balance targets. It prints PASS or FAIL for each and ends with
"All checks passed." It also rebuilds `tools/google-sheet/Engine.gs`.

## Balance test

```bash
node tools/sim.js 1000
```

Plays 1,000 games per career with the five GDD bots, checks the pass conditions, and confirms that a
replay from the seed and action log reproduces each score exactly (the score check `submit_score` needs).

Latest results (1,000 games per career per bot), all five pass conditions met:

| Bot | Barista | Retail | Electrician | Medical | Teacher | Hygienist | Nurse | Developer | Avg |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Saver | 814 | 829 | 843 | 842 | 843 | 842 | 844 | 842 | 837 |
| Spender | 201 | 246 | 374 | 328 | 430 | 443 | 446 | 457 | 366 |
| Random | 342 | 474 | 617 | 582 | 697 | 716 | 724 | 737 | 611 |
| Balanced | 755 | 758 | 804 | 785 | 786 | 835 | 829 | 852 | 801 |
| Panic | 704 | 715 | 768 | 749 | 818 | 837 | 842 | 853 | 786 |

### Balance changes from the GDD

The first build used the GDD numbers as written and failed three pass conditions (Barista 131 points under
the average, Saver 54 over Balanced). These changes fixed it. The tuning values live in `R` at the top of
`engine.js`:

| Setting | GDD | Now | Why |
| --- | --- | --- | --- |
| Wellbeing measures fun money as a share of | Take-home pay | Money left to budget after bills (plus want bills), at least 10% of take-home | A barista could never reach the bands, so Wellbeing fell every month |
| Wellbeing bands (-8 / -3 / +3 / +5 / +6) | under 5 / 10 / 20 / 30% / over | under 12 / 25 / 35 / 50% / over | With the new base, a Saver spending 10% on fun scored as well as a balanced player |
| Barista hours | 30 a week ($1,755 gross, $1,579 take-home) | 37 a week ($2,165 gross, $1,917 take-home, par $3,550) | Lifts the lowest career into the 750-900 band |
| Investing slider unlocks | Month 10 | Month 8 | Team choice (Option A); gives investing more of the year |

Margins to watch: Barista (755) and Retail (758) sit just above the 750 floor. Selling in the month-11 dip
still costs little (Panic is 15 points under Balanced) because a few months of investing is small next to
each career's net-worth target. Raising G3's smart points to 30 for "buy more" and 20 for "hold" brings
Panic 17 points lower in testing and keeps every other condition passing.

## Choices made where the GDD was silent

- **Car value counts in net worth.** The GDD's net worth formula subtracts a car loan but has no car asset, which
  would cost a player who picks the starred D3 option up to the full 400 net-worth points. The car counts at its price and loses
  1% a month (new car: 1.5%).
- **The month-11 market dip happens at the start of the month**, before card G3, so "buy more" really buys low.
- **Month 1 order:** the W-4 card (E1) comes before the first paycheck so the stub can show its effect.
- **Paying when broke:** after cash, savings and the card, any unpaid amount goes onto the card with the $35
  late fee and the -60 credit hit, so the debt is never forgiven.
- **Career extras** not written up as cards (retail discount, teacher summer pay, hygienist licensing fee,
  nurse night shift, developer layoff rumor) are not built. E9 covers tips (barista, retail) and the signing
  bonus (nurse, developer); barista tips and the electrician's month-7 raise run automatically.
- **Signing bonus** is $2,300 after tax withholding on the $3,000.
- **Match Maker** is also earned by hourly players who take the Roth IRA version of G1 (they have no match).
- **The logo is a placeholder** circle mark drawn in SVG. Swap in the official Radicubs Finance artwork in
  `ui.js` (`mark()` and `fullLogo()`) and the favicon in `index.html`.
- **Nickname blocklist** is a starter list; extend it before the launch-checklist test (50 blocked, 50 allowed).

## Money IQ versions

`content/quiz.js` holds three versions (A, B, C) of 10 questions each. Question n tests the same skill in
every version (1-2 income, 3-4 saving, 5-6 credit, 7-8 risk, 9 investing, 10 decisions), so results can be
compared question by question across versions. Each player gets the three in a random order: one for the
before-quiz, another for the after-quiz, the third for every retake. Nobody sees the same questions twice,
and the random order evens out any version being a little easier. Every attempt records its version.

## Leaderboards

The Leaderboard screen has two tabs:

- **Everyone** is the shared leaderboard: the top 10 players by their best Life Score, from the Google
  Sheet below, with a career filter, the number of games played, and the player's own rank pinned under
  the list when they are outside the top 10. It shows "x5 games" beside players with several games.
  Until the sheet is connected, it shows games played on that device.
- **My games** is the personal leaderboard: every game this player finished on this device, best first,
  with their best, average, number of games, change from first to latest game, a chart of scores in the
  order played, and their rank on the shared board.

## Google Sheet: data log and shared leaderboard

The real data lives in the Google Sheet **CubLife data** (tabs: Games, Money IQ). It is a separate file from
**CubLife Money IQ data (mock)**, which holds simulated quiz data only. The script refuses to run in any
spreadsheet with "mock" in its name, so test data can't reach the real leaderboard.

What gets sent:

- **Money IQ:** one row per attempt: attempt ID, time, player ID, nickname, before/after/retake, version,
  score, q1 to q10 (1 = correct), and the raw answers.
- **Games:** one row per finished game: the GDD section 13 game record (career, housing, choices, final
  stats, score parts, Life Score, grade, badges) plus the replay data. The script replays every game with
  `Engine.gs` and fills in `verified` and `check_note`. Only verified games count on the leaderboard. A
  faked score, a game finished in under 3 minutes, or more than 20 games an hour from one player is
  stored but marked not verified.

Rows wait in the browser and retry until sent, so weak Wi-Fi doesn't lose data, and the sheet skips
duplicates.

### Setup (once, about 5 minutes)

1. Open the **CubLife data** sheet in Google Drive (the team's Google account owns it).
2. Open **Extensions > Apps Script**. Delete the starter code in `Code.gs` and paste in all of
   `tools/google-sheet/Code.gs`. Then click **+ > Script**, name it `Engine`, and paste in all of
   `tools/google-sheet/Engine.gs`. Save.
3. Click **Deploy > New deployment**, choose type **Web app**, set **Execute as: Me** and
   **Who has access: Anyone**, then **Deploy**. Approve the permissions prompt (it asks to edit this sheet).
4. Copy the web app URL (it ends in `/exec`) into `game/config.js` as `sheetUrl`. The game and the website's leaderboard page both read it.
5. Check it: open the URL in a browser. You should see `{"ok":true,"app":"CubLife data log","engine":true}`.
   `"engine":false` means Engine.gs is missing, and no game will be verified.

### After changing the game

`Engine.gs` is a copy of the game rules. After any change to `game/engine.js` or `game/content/`, rebuild it, paste
it into Apps Script again, and deploy a new version (**Deploy > Manage deployments > Edit > New version**,
which keeps the same URL):

```bash
node tools/google-sheet/build-engine.js
```

If you skip this, new games fail the replay check with the note "score mismatch (is Engine.gs up to date?)"
and stop appearing on the leaderboard.

### Moderation

To take a game off the leaderboard, type `TRUE` in its `hidden` cell in the Games tab. The row stays in the
sheet for the paper. The leaderboard refreshes within about 20 seconds.

### Things to know

- The web app URL is visible in the page source, so anyone who finds it could post rows. Games still have
  to pass the replay check to reach the leaderboard; quiz rows only need valid IDs, so treat odd quiz rows
  with suspicion.
- The game can't confirm Google accepted a row (browsers hide the reply to these posts), so every game and
  quiz attempt is also kept in the browser and in the CSV exports under "Team: data export".
- Apps Script has usage limits on free Google accounts (daily quotas and a cap on how many requests run at
  the same time). Workshop-sized use fits; check Google's current Apps Script quotas before a big public
  launch. If the team outgrows the sheet, the GDD's Supabase plan (Stage 2) can replace it, and its
  `submit_score` function can reuse `engine.js` the same way `Engine.gs` does.
