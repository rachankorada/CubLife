// CubLife Pocket Edition: the canonical card catalog.
// Source: the 73-card print pack (card_list.csv + CubLife_all_73_cards_front_then_back.pdf), the Quick-Start Guide
// (2 sides) and the Score Pad (front and back). Printed wording is kept verbatim in the display fields.
// Structured fields (numbers, `win`, `wrong`) are what the engine reads; the UI never parses the sentences.
//
// Effect operations (see engine.js `applyOp`):
//   gain {to: cash|saved|invested, amt}   money from the bank ("+$160 cash", "saved +$300", "invested +$10")
//   pay {amt, first?}                     a price: Cash, then Saved, then Debt (Score Pad money rule).
//                                         first: 'saved' when the card says "from savings".
//   debt {amt}                            "uses a card or loan, or says you owe": add to Debt (Guide side 2)
//   wb {amt} / credit {amt}               wellbeing or credit change
//   late {}                               "Paid a bill late or skipped one? Lose 30 credit too." (Guide side 2)
//   raise {amt}                           take-home goes up from next month
//   monthly {box, amt}                    a Score Pad box: a monthly cost paid with bills from next month
//   autoInvest {amt} / autoSave {amt}     moved from pay into Invested / Saved every month from next month
//   box {box: 'g5'}                       the 4% savings box (G5)
//   handler {name, ...}                   a named rule for a unique card (listed in engine.js HANDLERS)
(function (root) {
  'use strict';

  const CAREER_NOTE = 'Scored against your own start, so any career can win.';
  const careers = [
    { id: 'CAR-1', title: 'Barista', band: 'PAY L', gross: 2165, takeHome: 1917, studentLoan: 0, startCash: 800 },
    { id: 'CAR-2', title: 'Daycare aide', band: 'PAY L', gross: 2470, takeHome: 2166, studentLoan: 0, startCash: 600 },
    { id: 'CAR-3', title: 'Pharmacy tech', band: 'PAY M', gross: 3380, takeHome: 2897, studentLoan: 60, startCash: 900 },
    { id: 'CAR-4', title: 'Electrician', band: 'PAY M', gross: 3813, takeHome: 3245, studentLoan: 0, startCash: 1100 },
    { id: 'CAR-5', title: 'Truck driver', band: 'PAY M', gross: 4333, takeHome: 3663, studentLoan: 70, startCash: 1200 },
    { id: 'CAR-6', title: 'Teacher', band: 'PAY H', gross: 5333, takeHome: 4467, studentLoan: 300, startCash: 1000 },
    { id: 'CAR-7', title: 'Nurse', band: 'PAY H', gross: 6833, takeHome: 5543, studentLoan: 350, startCash: 1500 },
    { id: 'CAR-8', title: 'App developer', band: 'PAY H', gross: 8167, takeHome: 6481, studentLoan: 250, startCash: 2000 }
  ].map((c) => Object.assign({ type: 'career', note: CAREER_NOTE, art: 'art/' + c.id + '.png', back: 'art/BACK_career.png' }, c));

  const housing = [
    { id: 'HOME-1', title: 'Live at home', band: 'RENT L', rent: 300, power: 0, gas: 120, moveIn: 0, wellbeing: 4,
      note: "Cheapest rent around, but it's Mom's rules. Start at wellbeing 4." },
    { id: 'HOME-2', title: 'Rent a room', band: 'RENT L', rent: 900, power: 40, gas: 100, moveIn: 900, wellbeing: 4,
      note: 'Cheap, but you share a kitchen with strangers. Start at wellbeing 4.' },
    { id: 'HOME-3', title: 'Shared house', band: 'RENT M', rent: 920, power: 80, gas: 150, moveIn: 920, wellbeing: 4,
      note: 'Low rent, lots of roommates, lots of dishes. Start at wellbeing 4.' },
    { id: 'HOME-4', title: 'With a friend', band: 'RENT M', rent: 1030, power: 90, gas: 100, moveIn: 1030, wellbeing: 5,
      note: 'Split a 2-bed with a friend. Start at wellbeing 5.' },
    { id: 'HOME-5', title: 'Studio', band: 'RENT M', rent: 1350, power: 140, gas: 80, moveIn: 1350, wellbeing: 5,
      note: "Small, but it's all yours. Start at wellbeing 5." },
    { id: 'HOME-6', title: 'Cheap but far', band: 'RENT M', rent: 1250, power: 150, gas: 260, moveIn: 1250, wellbeing: 4,
      note: 'Lower rent, but that drive gets old. Start at wellbeing 4.' },
    { id: 'HOME-7', title: 'One-bedroom', band: 'RENT H', rent: 1490, power: 160, gas: 80, moveIn: 1490, wellbeing: 5,
      note: 'Room to breathe. Start at wellbeing 5.' },
    { id: 'HOME-8', title: 'Luxury living', band: 'RENT H', rent: 1850, power: 170, gas: 80, moveIn: 2100, wellbeing: 5,
      note: 'Pool and gym! But rent eats your savings. Start at wellbeing 5.' }
  ].map((h) => Object.assign({ type: 'housing', art: 'art/' + h.id + '.png', back: 'art/BACK_housing.png' }, h));

  const CATEGORIES = {
    earn: 'EARN IT', spend: 'SPEND & SAVE', credit: 'CREDIT & DEBT', protect: 'PROTECT IT', grow: 'GROW IT'
  };

  // Life events. `answer` is the check-marked choice; `bottom` is the text after "X wins:".
  // `wrong` lists only the consequences beyond the standard "-1 wellbeing" for a wrong pick (Guide side 2,
  // "Picked wrong?"); each entry cites the words on the card that set the price.
  const g = (to, amt) => ({ op: 'gain', to, amt });
  const pay = (amt, first) => (first ? { op: 'pay', amt, first } : { op: 'pay', amt });
  const debt = (amt) => ({ op: 'debt', amt });
  const wb = (amt) => ({ op: 'wb', amt });
  const credit = (amt) => ({ op: 'credit', amt });
  const late = () => ({ op: 'late' });
  // Pixel row (of 1125, print file with bleed) where each event's answer divider starts. Measured by scanning
  // the printed images; the build script cuts the reader's top-only view just above it.
  const ANSWER_TOP = {E1:829, E2:829, E3:887, E4:887, E5:887, E6:829, E7:829, E8:829, E9:887, S1:829, S2:887, S3:829, S4:829, S5:829, S6:887, S7:887, S8:829, S9:887, C1:829, C2:829, C3:829, C4:829, C5:829, C6:893, C7:829, C8:893, C9:829, P1:829, P2:829, P3:829, P4:829, P5:829, P6:829, P7:829, P8:893, P9:917, G1:887, G2:836, G3:887, G4:836, G5:836, G6:836, G7:887, G8:887};
  const events = [
    // EARN IT
    { code: 'E1', cat: 'earn', title: 'First paycheck', prompt: 'Your first paycheck is way smaller than you thought.',
      choices: { A: 'Ask your boss where it went', B: 'Quit and find a new job', C: 'Read your pay stub' },
      answer: 'C', bottom: 'wellbeing +1. Taxes come out first. Welcome to adulting.', win: [wb(1)], wrong: {} },
    { code: 'E2', cat: 'earn', title: 'Extra hours', prompt: 'Your boss offers overtime at time and a half.',
      choices: { A: 'Take the hours', B: 'Skip it to binge a show', C: 'Say yes, then no-show' },
      answer: 'A', bottom: '+$160 cash. Overtime pays time and a half. Easy money.', win: [g('cash', 160)], wrong: {} },
    { code: 'E3', cat: 'earn', title: 'Ask for a raise', prompt: 'You crushed it at work all year.',
      choices: { A: 'Ask for a raise', B: 'Wait for your boss to notice', C: 'Quietly job hunt' },
      answer: 'A', bottom: "+$100 a month. Your boss can't read minds. Just ask!", win: [{ op: 'raise', amt: 100 }], wrong: {} },
    { code: 'E4', cat: 'earn', title: 'Tax refund', prompt: 'Your $300 tax refund just hit.',
      choices: { A: 'Save it', B: 'Blow it this weekend', C: 'Lend it to your cousin' },
      answer: 'A', bottom: 'saved +$300. It was your money the whole time.', win: [g('saved', 300)], wrong: {} },
    { code: 'E5', cat: 'earn', title: 'Far-away job', prompt: 'New job: $1 more an hour, but 40 minutes away.',
      choices: { A: 'Take it, duh', B: 'Do the math on gas first', C: 'Say no without thinking' },
      answer: 'B', bottom: 'wellbeing +1. That drive can eat the whole raise.', win: [wb(1)], wrong: {} },
    { code: 'E6', cat: 'earn', title: 'Short check', prompt: 'Your paycheck is $80 short.',
      choices: { A: 'Rant about it online', B: 'Let it slide', C: 'Tell your boss' },
      answer: 'C', bottom: '+$80 cash. Always check your pay stub. Mistakes happen.', win: [g('cash', 80)], wrong: {} },
    { code: 'E7', cat: 'earn', title: 'Payday choice', prompt: 'Your new job asks how you want to get paid.',
      choices: { A: 'Pay $20 to cash checks', B: 'A prepaid card with fees', C: 'Direct deposit' },
      answer: 'C', bottom: 'no fees. Check cashing places take a cut every time.', win: [],
      wrong: { A: [pay(20)] }, why: { A: 'You picked A, "pay $20", so that cost is yours.' } },
    { code: 'E8', cat: 'earn', title: 'Gig money', prompt: 'You made $400 doing food delivery.',
      choices: { A: 'Spend all of it', B: 'Save $100 for taxes', C: "Just don't report it" },
      answer: 'B', bottom: "+$300 cash, saved +$100. Apps don't save for taxes. You do.", win: [g('cash', 300), g('saved', 100)], wrong: {} },
    { code: 'E9', cat: 'earn', title: 'Free class', prompt: 'Your job offers a free night class.',
      choices: { A: 'Sign up', B: 'Skip it', C: 'Pay for a different class' },
      answer: 'A', bottom: '+$150 a month after. New skills, bigger paychecks.', win: [{ op: 'raise', amt: 150 }], wrong: {} },
    // SPEND & SAVE
    { code: 'S1', cat: 'spend', title: 'Payday plan', prompt: "Payday! What's your first move?",
      choices: { A: 'Save $100 first', B: "Spend, then save what's left", C: 'Skip saving this month' },
      answer: 'A', bottom: 'saved +$100. Pay yourself first. The rest is fun money.', win: [g('saved', 100)], wrong: {} },
    { code: 'S2', cat: 'spend', title: 'Flash sale', prompt: 'Shoes are half off, but only for one hour!',
      choices: { A: 'Buy them now for $60', B: 'Grab two pairs for $120', C: 'Sleep on it' },
      answer: 'C', bottom: "keep $60. It's not a deal if you didn't need it.", win: [],
      wrong: { A: [pay(60)], B: [pay(120)] }, why: { A: 'You picked A, "for $60", so that cost is yours.', B: 'You picked B, "for $120", so that cost is yours.' } },
    { code: 'S3', cat: 'spend', title: 'Car repair', prompt: 'Your car needs a $600 repair.',
      choices: { A: 'Use your emergency fund', B: 'Put the $600 on a card', C: 'Patch it for $200 now' },
      answer: 'A', bottom: 'pay $600 from savings. This is literally what the fund is for.', win: [pay(600, 'saved')],
      wrong: { B: [debt(600)], C: [pay(200)] }, why: { B: 'Uses a card for $600.', C: 'You picked C, "for $200", so that cost is yours.' } },
    { code: 'S4', cat: 'spend', title: 'Weekend trip', prompt: 'Your friends plan a $450 trip.',
      choices: { A: 'Go and put it on your card', B: 'Suggest a cheap day trip', C: 'Stay home' },
      answer: 'B', bottom: 'pay $100, wellbeing +1. Fun belongs in the budget, not on a credit card.', win: [pay(100), wb(1)],
      wrong: { A: [debt(450)] }, why: { A: 'Puts the $450 trip on a card.' } },
    { code: 'S5', cat: 'spend', title: 'New phone', prompt: 'Your phone works fine, but the new one just dropped.',
      choices: { A: 'Buy it today for $1,100', B: 'Trade yours in and pay $700', C: 'Keep your phone' },
      answer: 'C', bottom: "saved +$100. Wanting it isn't the same as needing it.", win: [g('saved', 100)],
      wrong: { A: [pay(1100)], B: [pay(700)] }, why: { A: 'You picked A, "for $1,100", so that cost is yours.', B: 'You picked B, "pay $700", so that cost is yours.' } },
    { code: 'S6', cat: 'spend', title: 'Grocery run', prompt: 'You walk into the store starving.',
      choices: { A: 'Stick to your list', B: 'Grab whatever looks good', C: 'Get takeout instead' },
      answer: 'A', bottom: 'wellbeing +1. With a list you spend $60, not $95.', win: [wb(1)],
      wrong: { B: [pay(95)] }, why: { B: 'The card prints the $95 you spend without a list.' } },
    { code: 'S7', cat: 'spend', title: 'Too many apps', prompt: "You're paying for four streaming apps.",
      choices: { A: 'Keep all four', B: 'Add one more', C: 'Keep one, cancel three' },
      answer: 'C', bottom: 'save $36 a month. Little bills add up fast.', win: [{ op: 'autoSave', amt: 36 }], wrong: {} },
    { code: 'S8', cat: 'spend', title: 'Birthday cash', prompt: 'Grandma slips you $100 for your birthday.',
      choices: { A: 'Spend it all today', B: 'Save half, spend half', C: 'Lend it to a friend' },
      answer: 'B', bottom: 'saved +$50, wellbeing +1. Save some, enjoy some.', win: [g('saved', 50), wb(1)], wrong: {} },
    { code: 'S9', cat: 'spend', title: 'Little brother', prompt: '"How do I start saving if I don\'t have a job?"',
      choices: { A: 'Tell him to wait', B: 'Save part of every gift', C: 'Borrow money to start' },
      answer: 'B', bottom: 'wellbeing +1. Start small. Every dollar counts.', win: [wb(1)], wrong: {} },
    // CREDIT & DEBT
    { code: 'C1', cat: 'credit', title: 'Store card', prompt: 'Sign up for our card and save 20% today!',
      choices: { A: 'Sign up and buy', B: 'Sign up, never use it', C: 'Just pay cash' },
      answer: 'C', bottom: 'no new debt. Store cards charge around 30% interest. Yikes.', win: [], wrong: {} },
    { code: 'C2', cat: 'credit', title: 'Pay in four', prompt: 'Get these $200 shoes in four easy payments!',
      choices: { A: 'Split it into four payments', B: 'Save up and buy later', C: 'Put it on a credit card' },
      answer: 'B', bottom: 'no debt. Small payments pile up, and late fees hurt.', win: [],
      wrong: { A: [debt(200)], C: [debt(200)] }, why: { A: 'A pay-later plan for the $200 shoes.', C: 'Puts the $200 shoes on a card.' } },
    { code: 'C3', cat: 'credit', title: 'Payday loan', prompt: 'You need $300 now. A store will lend it.',
      choices: { A: 'Borrow $300, owe $375', B: 'Ask a friend for cash', C: 'Use your emergency fund' },
      answer: 'C', bottom: 'pay $300 from savings. That loan would cost you $75 extra.', win: [pay(300, 'saved')],
      wrong: { A: [debt(375)] }, why: { A: 'You picked A, "owe $375", so that cost is yours.' } },
    { code: 'C4', cat: 'credit', title: 'First card bill', prompt: 'Your first credit card bill is $200.',
      choices: { A: 'Pay $25 and owe $175', B: 'Pay all $200', C: 'Pay $230 a week late' },
      answer: 'B', bottom: 'pay $200, credit +10. Pay it all and you never pay interest.', win: [pay(200), credit(10)],
      wrong: { A: [pay(25), debt(175)], C: [pay(230), late()] },
      why: { A: 'You picked A, "pay $25 and owe $175", so that cost is yours.', C: 'You picked C, "pay $230 a week late", so that cost is yours.' } },
    { code: 'C5', cat: 'credit', title: 'Due dates', prompt: 'Your bills are all due on different days.',
      choices: { A: 'Set up autopay', B: 'Pay late when you forget', C: 'Skip one this month' },
      answer: 'A', bottom: 'credit +10. Paying on time matters most for your score.', win: [credit(10)],
      wrong: { B: [late()], C: [late()] }, why: { B: 'Pays a bill late.', C: 'Skips a bill.' } },
    { code: 'C6', cat: 'credit', title: 'Co-sign ask', prompt: 'Your friend wants you to co-sign their car loan.',
      choices: { A: 'Sign to help out', B: 'Sign and hope they pay', C: 'Say no, nicely' },
      answer: 'C', bottom: "wellbeing +1. If they don't pay, you're stuck paying.", win: [wb(1)], wrong: {} },
    { code: 'C7', cat: 'credit', title: 'Card limit', prompt: 'Your card limit just jumped to $3,000.',
      choices: { A: 'Buy a $500 TV with it', B: 'Close the card', C: 'Use less than a third' },
      answer: 'C', bottom: 'credit +10. Using a little of your limit helps your score.', win: [credit(10)],
      wrong: { A: [debt(500)] }, why: { A: 'Puts a $500 TV on the card.' } },
    { code: 'C8', cat: 'credit', title: 'Low balance', prompt: "You're $20 short for a bill.",
      choices: { A: 'Bank covers it for $35', B: 'Move money from savings', C: 'Pay the bill late' },
      answer: 'B', bottom: 'move $20, no fee. A $35 fee for $20? No thanks.', win: [pay(20, 'saved')],
      wrong: { A: [pay(35)], C: [late()] }, why: { A: 'You picked A, "for $35", so that cost is yours.', C: 'Pays a bill late.' } },
    { code: 'C9', cat: 'credit', title: 'Credit report', prompt: 'You can check your credit report for free.',
      choices: { A: 'Check it once a year', B: 'Pay a site $20 to check', C: 'Never look at it' },
      answer: 'A', bottom: 'wellbeing +1. Checking it yourself never hurts your score.', win: [wb(1)],
      wrong: { B: [pay(20)] }, why: { B: 'You picked B, "pay a site $20", so that cost is yours.' } },
    // PROTECT IT
    { code: 'P1', cat: 'protect', title: 'Scam text', prompt: 'Text: "Your bank account is locked. Verify here."',
      choices: { A: 'Click and log in', B: 'Ignore it and call the bank' },
      answer: 'B', bottom: 'your money is safe. Real banks never ask you to log in by text.', win: [],
      wrong: { A: [pay(500)] }, why: { A: 'Guide side 2: "clicking the Scam text costs $500."' } },
    { code: 'P2', cat: 'protect', title: "Renter's plan", prompt: "Renter's insurance costs $15 a month.",
      choices: { A: 'Get it', B: 'Skip it and keep $15', C: 'Get it next year' },
      answer: 'A', bottom: 'pay $15 a month, wellbeing +1. A fire could cost you $3,000.',
      win: [{ op: 'monthly', box: 'renters', amt: 15 }, wb(1)], wrong: {} },
    { code: 'P3', cat: 'protect', title: 'Warranty', prompt: 'The store wants $90 to cover your $250 TV.',
      choices: { A: 'Buy the warranty', B: 'Skip it, keep $90', C: 'Use a store card' },
      answer: 'B', bottom: 'keep $90. Most new stuff already has a free warranty.', win: [],
      wrong: { A: [pay(90)], C: [debt(90)] }, why: { A: 'The warranty costs $90.', C: 'Puts the $90 warranty on a store card.' } },
    { code: 'P4', cat: 'protect', title: 'Car insurance', prompt: 'In Texas, every driver needs car insurance.',
      choices: { A: 'Buy basic coverage', B: 'Drive without it', C: "Borrow a friend's car" },
      answer: 'A', bottom: 'pay $90 a month, wellbeing +1. Crashes cost thousands.',
      win: [{ op: 'monthly', box: 'car', amt: 90 }, wb(1)], wrong: {} },
    { code: 'P5', cat: 'protect', title: 'Passwords', prompt: 'You use one password for everything.',
      choices: { A: 'Keep one easy password', B: 'Write it on your phone', C: 'Use a new one for each' },
      answer: 'C', bottom: 'wellbeing +1. One leak could open all your accounts.', win: [wb(1)], wrong: {} },
    { code: 'P6', cat: 'protect', title: 'Sprained ankle', prompt: 'You hurt your ankle playing basketball.',
      choices: { A: 'Go to the emergency room', B: 'Go to urgent care', C: 'Skip the doctor' },
      answer: 'B', bottom: '$200 insured, $400 without. Urgent care costs far less than the ER.',
      win: [{ op: 'handler', name: 'healthPlanPrice', insured: 200, uninsured: 400 }],
      wrong: { A: [{ op: 'handler', name: 'healthPlanPrice', insured: 800, uninsured: 2000 }] },
      why: { A: 'Guide side 2: "The ER on Sprained ankle costs $800 ($2,000 with no health plan)."' } },
    { code: 'P7', cat: 'protect', title: 'Health plan', prompt: 'Your job offers health insurance for $90 a month.',
      choices: { A: 'Sign up next year', B: 'Skip it, you feel fine', C: 'Sign up' },
      answer: 'C', bottom: 'pay $90 a month, wellbeing +1. One ER trip can cost $2,000.',
      win: [{ op: 'monthly', box: 'health', amt: 90 }, wb(1)], wrong: {} },
    { code: 'P8', cat: 'protect', title: 'Prize call', prompt: 'A caller says you won $1,000! Just pay a $50 fee.',
      choices: { A: 'Pay the fee', B: 'Hang up', C: 'Give your bank number' },
      answer: 'B', bottom: 'keep your $50. Real prizes never make you pay first.', win: [],
      wrong: { A: [pay(50)] }, why: { A: 'The fee is $50.' } },
    { code: 'P9', cat: 'protect', title: 'Cracked screen', prompt: 'You drop your phone and the screen cracks.',
      choices: { A: 'Fix the screen for $150', B: 'Buy a new phone for $900', C: 'Put a $900 phone on credit' },
      answer: 'A', bottom: 'pay $150. Fixing it usually beats buying new.', win: [pay(150)],
      wrong: { B: [pay(900)], C: [debt(900)] }, why: { B: 'You picked B, "for $900", so that cost is yours.', C: 'Puts a $900 phone on credit.' } },
    // GROW IT
    { code: 'G1', cat: 'grow', title: 'Job match', prompt: 'Your job will match what you save, up to $80.',
      choices: { A: 'Save $80 to get it all', B: 'Save nothing for now', C: 'Save $20' },
      answer: 'A', bottom: 'invest $80, your job adds $80. Free money!', win: [pay(80), g('invested', 80), g('invested', 80)], wrong: {} },
    { code: 'G2', cat: 'grow', title: 'Start now', prompt: 'You could start investing $50 a month now or later.',
      choices: { A: 'Start now', B: 'Wait ten years', C: 'Never start' },
      answer: 'A', bottom: 'invest $50 a month. Start early and it grows way more.', win: [{ op: 'autoInvest', amt: 50 }], wrong: {} },
    { code: 'G3', cat: 'grow', title: 'Hot stock', prompt: 'Your friend swears a stock will blow up.',
      choices: { A: 'Put all your money in it', B: 'Buy a fund of many companies', C: 'Borrow money to buy more' },
      answer: 'B', bottom: "invest $100. Don't put all your eggs in one basket.", win: [pay(100), g('invested', 100)], wrong: {} },
    { code: 'G4', cat: 'grow', title: 'Coin hype', prompt: 'A video swears a new coin will triple.',
      choices: { A: 'Buy $500 now', B: 'Borrow $500 to buy more', C: 'Skip it' },
      answer: 'C', bottom: 'keep $500. If it sounds too good to be true, it is.', win: [],
      wrong: { A: [pay(500)], B: [debt(500)] }, why: { A: 'You picked A, "buy $500", so that cost is yours.', B: 'You picked B, "borrow $500", so that cost is yours.' } },
    { code: 'G5', cat: 'grow', title: 'Better bank', prompt: 'Another bank pays 4% a year on savings. Yours pays 0%.',
      choices: { A: 'Move your savings', B: 'Leave it where it is', C: 'Keep cash at home' },
      answer: 'A', bottom: 'check the 4% box on your Score Pad. Make your money work.', win: [{ op: 'box', box: 'g5' }], wrong: {} },
    { code: 'G6', cat: 'grow', title: 'Autopilot', prompt: 'Your bank can move money into investing for you.',
      choices: { A: 'Set it to $50 a month', B: 'Do it when you remember', C: 'Skip investing this year' },
      answer: 'A', bottom: 'invest $50 a month. Set it and forget it. Future you says thanks.', win: [{ op: 'autoInvest', amt: 50 }], wrong: {} },
    { code: 'G7', cat: 'grow', title: 'Fund fees', prompt: 'Two funds are the same. One costs more.',
      choices: { A: 'Pick the one with ads', B: 'Copy your friend', C: 'Pick the low-fee fund' },
      answer: 'C', bottom: 'invested +$10. Fees quietly eat your money.', win: [g('invested', 10)], wrong: {} },
    { code: 'G8', cat: 'grow', title: 'Extra $500', prompt: 'You have $500 extra this month.',
      choices: { A: 'Invest all of it', B: 'Fill your emergency fund first', C: 'Spend it on a trip' },
      answer: 'B', bottom: 'saved +$500. Build your safety net, then invest.', win: [g('saved', 500)], wrong: {} }
  ].map((e) => Object.assign({ type: 'event', id: 'EV-' + e.code, art: 'art/EV-' + e.code + '.png', back: 'art/BACK_event.png', why: {}, answerTop: ANSWER_TOP[e.code] }, e));

  // Market dip: pulled out at setup, read to everyone in month 11 (month 8 in Express) instead of drawing.
  const marketDip = {
    type: 'dip', id: 'EV-M11', code: 'M11', cat: 'grow', title: 'Market dip', big: '−12%',
    prompt: 'The market drops this month. Every investment loses 12%. Sell now or hold?',
    bottom: 'Selling in a dip locks in the loss.', loss: 0.12,
    art: 'art/EV-M11.png', back: 'art/BACK_event.png'
  };

  // Reference cards: the print pack lists 6 copies of each (REF-G1..G6, REF-X1..X6); the printed fronts are
  // identical (R1, R2), so they are 2 definitions with 6 physical instances each.
  const reference = [
    { type: 'reference', id: 'R1', code: 'R1', title: 'Grow it guide', copies: ['REF-G1', 'REF-G2', 'REF-G3', 'REF-G4', 'REF-G5', 'REF-G6'],
      items: [['Hold in a dip.', 'Selling locks in the loss.'], ['Start early.', 'Your money grows on itself.'], ['Take the match.', "It's free money."]],
      note: 'Keep this card all game.', art: 'art/R1.png', back: 'art/BACK_reference.png' },
    { type: 'reference', id: 'R2', code: 'R2', title: 'Express round', copies: ['REF-X1', 'REF-X2', 'REF-X3', 'REF-X4', 'REF-X5', 'REF-X6'],
      items: [['1', 'Get paid'], ['2', 'Budget it'], ['3', 'Live it'], ['4', 'Grow it']],
      note: 'Play 9 months. Read Market dip in month 8.', art: 'art/R2.png', back: 'art/BACK_reference.png' }
  ];

  // The instruction card: the 5 x 7 in Quick-Start Guide, both sides, in printed order.
  const guide = {
    side1: {
      heading: 'How to play a month',
      steps: [
        ['Get paid.', 'Collect your take-home pay.'],
        ['Budget it.', 'Bills pay themselves. Split the rest: save, spend, pay debt, invest.'],
        ['Live it.', 'Draw a life event. Choose A, B or C.'],
        ['Grow it.', 'Update interest, markets and credit.']
      ],
      win: 'Win: highest Life Score after 12 months.',
      notesHeading: 'Using the money notes',
      notes: "One player at a time: take what's left after bills in cash notes and split it into four piles. Write it on your Score Pad, then put the cash back. Debt notes stay with you (round up to the next $100; the Score Pad has the exact amount). Put $0 in the spend pile? Lose 1 wellbeing.",
      flip: 'Flip it over for setup, the reader rule and the Express round.'
    },
    side2: {
      setup: [
        'Everyone draws a Career card.',
        'Lowest take-home picks a Housing card first. Pay the move-in cost from start cash. Not enough? Put the rest on your Debt.',
        'Fill in your Score Pad. Your home card sets your starting wellbeing.',
        'Pull out Market dip (M11). Shuffle the other life events.',
        "Cash and debt notes go in the middle. That's the bank."
      ],
      eachMonth: 'Take turns being the reader, going left. The reader draws one card and reads the top and the choices out loud. Everyone else picks A, B or C. Then the reader reads the bottom and sits that card out.',
      dip: 'Market dip: in month 11 (month 8 in Express), read it to everyone instead of drawing.',
      wrong: 'The check mark shows who won. Everyone else loses 1 wellbeing. If your choice spends money, pay the price on the card. If it uses a card or loan, or says you owe, add it to your debt. Paid a bill late or skipped one? Lose 30 credit too. No price shown? The ER on Sprained ankle costs $800 ($2,000 with no health plan), and clicking the Scam text costs $500.',
      express: 'Short on time, or playing with kids 10 to 12? Play 9 months.',
      online: ['Keep playing online', 'radicubsfinance.site/cublife', 'Same game, no account. Just pick a nickname.']
    }
  };

  // Score Pad back: how the Life Score works (out of 1,000) and the monthly money rules.
  const scorePad = {
    intro: "Add it up once, at the end (month 9 in Express). You're scored against your own start, so any career can win.",
    quick: 'Quick guide: 20% of goal = 50, 40% = 100, 60% = 150, 80% = 200, 100% = 250.',
    parts: [
      ['Savings (0 to 250)', '(saved + invested) ÷ your goal × 250. Goal = 7 × take-home. Saved at least 1 month of take-home? Then count invested money 1.5 times.'],
      ['Credit (0 to 250)', 'Everyone starts at 650, worth 125. Each credit point up adds 2.5. Each point down takes 2.5 away.'],
      ['Debt (0 to 250)', 'Start with 250. Take away 1 point for every $4 you owe on cards, loans or pay-later plans.'],
      ['Wellbeing (0 to 250)', 'Your wellbeing × 25. Your home card sets where you start.']
    ],
    money: "Pay prices from Cash, then Saved, then put the rest on Debt. Leftover cash joins next month's split. Rent + bills over 40% of take-home? Lose 1 wellbeing. Debt grows 2%. In months 3, 6, 9 and 12, investments grow 2%, and savings grow 1% if you checked the 4% box (G5)."
  };

  // Rule constants with their printed source.
  const rules = {
    minPlayers: 2,          // the reader sits each card out and "everyone else picks" (Guide side 2), so 2+ players
    maxPlayers: 6,          // tuck box: "Up to 6 players"
    startCredit: 650,       // Score Pad back
    goalMultiple: 7,        // "Goal = 7 x take-home"
    wrongWellbeing: -1,     // "Everyone else loses 1 wellbeing"
    lateCredit: -30,        // "Lose 30 credit too"
    zeroSpendWellbeing: -1, // "Put $0 in the spend pile? Lose 1 wellbeing."
    billsShare: 0.4,        // "Rent + bills over 40% of take-home? Lose 1 wellbeing." (Pad back)
    overBillsWellbeing: -1,
    debtGrowth: 0.02,       // "Debt grows 2%."
    growMonths: [3, 6, 9, 12],
    investGrowth: 0.02,
    savingsGrowth: 0.01,    // only with the 4% box (G5)
    modes: {
      full: { months: 12, dipMonth: 11, label: 'Full year (12 months)' },
      express: { months: 9, dipMonth: 8, label: 'Express round (9 months)' }
    }
  };

  const catalog = { version: 'pocket-73-v1', careers, housing, events, marketDip, reference, guide, scorePad, rules, CATEGORIES };
  if (typeof module !== 'undefined') module.exports = catalog;
  else root.CubCards = catalog;
})(this);
