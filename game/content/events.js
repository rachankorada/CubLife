// CubLife event deck (GDD section 9): 45 cards, 9 per chapter.
//
// Each card: id, ch (chapter), title, choices [{k, t, fx}], best(g) -> {choiceKey: smartPoints}, why.
// Optional: when(g) eligibility, fixed (never drawn at random), choices may be a function of the game state.
// `fx` is a list of effect ops interpreted by engine.js (see applyFx there):
//   ['cash', n] ['pay', n] ['savings', n] ['toSavings', n] ['card', n] ['other', n] ['payDebt', n]
//   ['wb', n] ['cs', n] ['invest', n] ['buyInvest', n]
//   ['bill', id, label, amount, months|null, tag, opts] ['income', id, label, amount, months]
//   ['gross', pct, months] ['wbm', amount, months] ['recAdd', id, amount] ['flag', name, value]
//   ['chance', p, fxYes, fxNo] ['later', monthsAhead, fx] ['note', text] ['wantsCap', pct, months]
//   ['special', name, ...args]
(function (root) {
  const HOURLY = (g) => g.careerHourly;
  const events = [
    // ---------------- Chapter 1: Earn It ----------------
    {
      id: 'E1', ch: 1, fixed: true,
      title: 'Your first day: HR hands you a W-4 form.',
      choices: [
        { k: 'A', t: 'Fill it out normally (standard withholding).', fx: [['note', 'Standard withholding: the right amount of tax comes out of each paycheck.']] },
        { k: 'B', t: 'Claim "exempt" for bigger paychecks.', fx: [['special', 'w4exempt']] },
        { k: 'C', t: 'Ask HR to walk you through it.', fx: [['wb', 2], ['note', 'HR explains each line. Standard withholding, and you feel more confident.']] }
      ],
      best: () => ({ A: 10, C: 10 }),
      why: 'Skipping withholding doesn\'t erase the tax; it delays it into one painful bill.'
    },
    {
      id: 'E2', ch: 1,
      title: 'Your manager offers overtime for the next 2 months.',
      choices: [
        { k: 'A', t: 'Take it: +15% gross pay for 2 months, but you\'ll be tired.', fx: [['gross', 0.15, 2], ['wb', -10], ['flag', 'sideGig', true]] },
        { k: 'B', t: 'Decline and keep your free time.', fx: [['wb', 3]] }
      ],
      best: () => ({}),
      why: 'No wrong answer. Overtime is time-and-a-half for hourly workers, and taxes still apply.'
    },
    {
      id: 'E3', ch: 1,
      title: 'A neighbor offers you tutoring work: $250 a month for 3 months.',
      choices: [
        { k: 'A', t: 'Take it and set aside 15% for taxes.', fx: [['income', 'tutor', 'Tutoring (after setting aside tax)', 212, 3], ['wbm', -4, 3], ['flag', 'sideGig', true]] },
        { k: 'B', t: 'Take it and spend it all.', fx: [['income', 'tutor', 'Tutoring', 250, 3], ['wbm', -4, 3], ['bill', 'tutortax', 'Tax bill on tutoring income', 110, 1, 'need', { at: 12 }], ['flag', 'sideGig', true]] },
        { k: 'C', t: 'Pass.', fx: [] }
      ],
      best: () => ({ A: 10 }),
      why: 'Side-gig income is taxable and nobody withholds it for you.'
    },
    {
      id: 'E4', ch: 1,
      title: 'Review season: you could ask for a raise.',
      choices: [
        { k: 'A', t: 'Research local pay and ask with numbers.', fx: [['chance', 0.6, [['special', 'raisePct', 0.04], ['note', 'Your research paid off: +4% pay.']], [['note', 'Not this time, but your boss noticed the effort.']]]] },
        { k: 'B', t: 'Threaten to quit.', fx: [['chance', 0.5, [['special', 'raisePct', 0.04], ['note', 'It worked: +4% pay.']], [['wb', -10], ['note', 'No raise, and things are awkward at work now.']]]] },
        { k: 'C', t: 'Don\'t ask.', fx: [] }
      ],
      best: () => ({ A: 10 }),
      why: 'Prepared asks win more often and cost nothing.'
    },
    {
      id: 'E5', ch: 1,
      title: 'A rival employer offers you more pay, but no health insurance.',
      choices: (g) => [
        { k: 'A', t: HOURLY(g) ? 'Take it: +$2/hr, no health insurance.' : 'Take it: +8% pay, no health insurance.',
          fx: [HOURLY(g) ? ['special', 'raiseHourly', 2] : ['special', 'raisePct', 0.08], ['flag', 'NoInsurance', true]] },
        { k: 'B', t: 'Stay where you are.', fx: [] },
        { k: 'C', t: 'Negotiate with your current boss.',
          fx: [['chance', 0.4, [HOURLY(g) ? ['special', 'raiseHourly', 1] : ['special', 'raisePct', 0.04], ['note', 'Your boss matched part of it.']], [['note', 'Your boss can\'t budge right now.']]]] }
      ],
      best: () => ({ B: 5, C: 5 }),
      why: 'Higher pay without insurance can cost more after one medical bill.'
    },
    {
      id: 'E6', ch: 1,
      title: 'Your paycheck looks $150 short.',
      choices: [
        { k: 'A', t: 'Compare it to your timesheet and report the error.', fx: [['cash', 150], ['note', 'Payroll fixed it: +$150 back.']] },
        { k: 'B', t: 'Ignore it.', fx: [['pay', 150], ['note', 'That $150 is gone.']] }
      ],
      best: () => ({ A: 5 }),
      why: 'Always read your pay stub.'
    },
    {
      id: 'E7', ch: 1,
      title: 'Surprise: a $500 holiday bonus.',
      choices: [
        { k: 'A', t: 'Save it all.', fx: [['savings', 500]] },
        { k: 'B', t: 'Spend it.', fx: [['wb', 8]] },
        { k: 'C', t: 'Half and half.', fx: [['savings', 250], ['wb', 4]] }
      ],
      best: () => ({ A: 10, C: 10 }),
      why: 'Windfalls are the easiest money to save.'
    },
    {
      id: 'E8', ch: 1,
      title: 'You can cash paychecks at a check-cashing store or open a free bank account.',
      choices: [
        { k: 'A', t: 'Check-cashing store (2% fee on every paycheck).', fx: [['flag', 'checkCash', true]] },
        { k: 'B', t: 'Open a free checking account with direct deposit.', fx: [['note', 'Free account, paychecks deposit automatically.']] }
      ],
      best: () => ({ B: 10 }),
      why: 'Fees on your own money add up to hundreds a year.'
    },
    {
      id: 'E9', ch: 1,
      when: (g) => !!g.career.extraCard,
      title: (g) => g.career.extraCard === 'bonus'
        ? 'Signing bonus: $3,000 (you repay it if you leave within a year).'
        : 'Career extra: a huge week of tips and commission, $200.',
      choices: (g) => {
        const amt = g.career.extraCard === 'bonus' ? 2300 : 200; // bonus after tax withholding
        return [
          { k: 'A', t: 'Save it.', fx: [['savings', amt], ['note', g.career.extraCard === 'bonus' ? '$3,000 bonus, $2,300 after tax withholding, into Savings.' : '+$200 to Savings.']] },
          { k: 'B', t: 'Spend it on wants.', fx: [['wb', 8]] }
        ];
      },
      best: () => ({ A: 5 }),
      why: 'Treat one-time money as one-time.'
    },

    // ---------------- Chapter 2: Spend & Save ----------------
    {
      id: 'S1', ch: 2,
      title: 'Your car breaks down: a $600 repair.',
      choices: [
        { k: 'A', t: 'Pay from savings.', fx: [['savings', -600]] },
        { k: 'B', t: 'Put it on the credit card.', fx: [['card', 600]] },
        { k: 'C', t: 'Skip it and ride the bus for a month.', fx: [['wb', -10], ['chance', 0.4, [['later', 1, [['pay', 900], ['note', 'The car got worse: a $900 repair.']]], ['note', 'The problem is getting worse...']], [['note', 'You got lucky this time.']]]] }
      ],
      best: (g) => (g.savings >= 600 ? { A: 15 } : {}),
      why: 'An emergency fund exists for exactly this.'
    },
    {
      id: 'S2', ch: 2,
      title: 'You have 4 streaming and app subscriptions totaling $38 a month.',
      choices: [
        { k: 'A', t: 'Keep them all ($38 a month).', fx: [['bill', 'subs', 'Subscriptions', 38, null, 'want']] },
        { k: 'B', t: 'Audit and keep the one you use most ($10 a month).', fx: [['bill', 'subs', 'Subscriptions', 10, null, 'want'], ['wb', -2]] },
        { k: 'C', t: 'Cancel them all.', fx: [['wb', -5]] }
      ],
      best: () => ({ B: 5 }),
      why: 'Small monthly charges hide in plain sight.'
    },
    {
      id: 'S3', ch: 2,
      title: 'Flash sale: $180 headphones, "today only".',
      choices: [
        { k: 'A', t: 'Buy on the card.', fx: [['card', 180], ['wb', 5]] },
        { k: 'B', t: 'Buy with cash.', fx: [['pay', 180], ['wb', 5]] },
        { k: 'C', t: 'Wait 48 hours.', fx: [['wb', 2], ['note', 'The same sale came back the next week. You decided you didn\'t need them.']] }
      ],
      best: () => ({ C: 5 }),
      why: '"Today only" is a pressure tactic; most deals come back.'
    },
    {
      id: 'S4', ch: 2,
      title: 'Friends plan a $450 weekend trip.',
      choices: [
        { k: 'A', t: 'Go and charge it.', fx: [['card', 450], ['wb', 10]] },
        { k: 'B', t: 'Go and pay cash, cutting wants for 2 months.', fx: [['pay', 450], ['wb', 10], ['wantsCap', 10, 2]] },
        { k: 'C', t: 'Suggest a cheaper day trip ($80).', fx: [['pay', 80], ['wb', 6]] },
        { k: 'D', t: 'Stay home.', fx: [['wb', -6]] }
      ],
      best: () => ({ B: 5, C: 5 }),
      why: 'Fun is part of a budget; debt-funded fun costs extra.'
    },
    {
      id: 'S5', ch: 2,
      title: 'Food plan for the rest of the year.',
      choices: [
        { k: 'A', t: 'Meal prep (-$80 a month on food).', fx: [['recAdd', 'food', -80], ['wbm', -2, null]] },
        { k: 'B', t: 'Eat out more (+$150 a month).', fx: [['recAdd', 'food', 150], ['wbm', 4, null]] },
        { k: 'C', t: 'Keep things as they are.', fx: [] }
      ],
      best: () => ({ A: 5 }),
      why: 'Food is the easiest big bill to trim.'
    },
    {
      id: 'S6', ch: 2,
      title: 'A new phone comes out: $1,100.',
      choices: [
        { k: 'A', t: '24-month plan at 0% ($46 a month).', fx: [['other', 1100], ['bill', 'phoneplan', 'Phone payment plan', 46, null, 'debt', { debtRef: 'other' }], ['wb', 6]] },
        { k: 'B', t: 'Trade in and buy last year\'s model ($300).', fx: [['pay', 300], ['wb', 3]] },
        { k: 'C', t: 'Keep your phone.', fx: [] }
      ],
      best: () => ({ B: 5, C: 5 }),
      why: 'A monthly payment still adds up to the full price.'
    },
    {
      id: 'S7', ch: 2,
      title: 'Lease renewal: your rent goes up $75 a month.',
      choices: [
        { k: 'A', t: 'Accept.', fx: [['recAdd', 'rent', 75]] },
        { k: 'B', t: 'Negotiate with a 12-month renewal.', fx: [['chance', 0.5, [['recAdd', 'rent', 25], ['note', 'Your landlord agreed: only +$25.']], [['recAdd', 'rent', 75], ['note', 'No luck: the full +$75.']]]] },
        { k: 'C', t: 'Move to a cheaper unit ($300 moving cost).', fx: [['pay', 300], ['recAdd', 'rent', -100]] }
      ],
      best: () => ({ B: 5 }),
      why: 'Landlords often accept a smaller increase to keep a good tenant.'
    },
    {
      id: 'S8', ch: 2,
      title: 'You need a laptop for work.',
      choices: [
        { k: 'A', t: 'New ($1,200).', fx: [['pay', 1200]] },
        { k: 'B', t: 'Certified refurbished with warranty ($650).', fx: [['pay', 650]] },
        { k: 'C', t: 'A stranger\'s online listing ($400).', fx: [['pay', 400], ['chance', 0.3, [['pay', 400], ['note', 'It was broken. You had to buy another one.']], [['note', 'It works. Lucky.']]]] }
      ],
      best: () => ({ B: 5 }),
      why: 'Value plus protection beats both extremes.'
    },
    {
      id: 'S9', ch: 2,
      title: 'Gym time.',
      choices: [
        { k: 'A', t: 'Premium gym ($60 a month).', fx: [['bill', 'gym', 'Gym', 60, null, 'want'], ['wbm', 4, null]] },
        { k: 'B', t: 'Budget gym ($10 a month).', fx: [['bill', 'gym', 'Gym', 10, null, 'want'], ['wbm', 3, null]] },
        { k: 'C', t: 'Free park workouts.', fx: [['wbm', 2, null]] }
      ],
      best: () => ({ B: 5, C: 5 }),
      why: 'Same benefit, a fraction of the cost.'
    },

    // ---------------- Chapter 3: Credit & Debt ----------------
    {
      id: 'D1', ch: 3,
      title: 'At checkout: "Save 20% today if you open our store card" (29.99% APR).',
      choices: [
        { k: 'A', t: 'Open it and save $30 on your $150 purchase.', fx: [['pay', 120], ['cs', -10], ['note', 'New account: a hard inquiry hits your score.']] },
        { k: 'B', t: 'Decline and pay normally.', fx: [['pay', 150]] }
      ],
      best: () => ({ B: 5 }),
      why: 'A new account dings your score, and store cards carry high rates.'
    },
    {
      id: 'D2', ch: 3,
      title: '$400 sneakers with "buy now, pay later": 4 payments of $100.',
      choices: [
        { k: 'A', t: 'Use buy now, pay later.', fx: [['other', 400], ['bill', 'bnpl', 'Buy now, pay later', 100, 4, 'debt', { debtRef: 'other', bnpl: true }], ['wb', 5]] },
        { k: 'B', t: 'Pay cash.', fx: [['pay', 400], ['wb', 5]] },
        { k: 'C', t: 'Skip them.', fx: [] }
      ],
      best: (g) => (g.cash >= 400 ? { B: 5, C: 5 } : { C: 5 }),
      why: 'BNPL is a loan with its own late fees.'
    },
    {
      id: 'D3', ch: 3,
      title: 'Your used car is on its last legs.',
      choices: [
        { k: 'A', t: 'New car: $32,000 loan, $678 a month.', fx: [['special', 'carLoan', 32000, 678, 0.015], ['wb', 8], ['cs', -10]] },
        { k: 'B', t: 'Reliable used car: $12,000 loan, $254 a month.', fx: [['special', 'carLoan', 12000, 254, 0.01], ['recAdd', 'transport', -50], ['cs', -10]] },
        { k: 'C', t: 'Keep repairing it.', fx: [['special', 'repairRisk']] }
      ],
      best: () => ({ B: 10 }),
      why: 'Reliable and affordable beats new and expensive.'
    },
    {
      id: 'D4', ch: 3,
      when: (g) => g.card > 500 && !g.flags.balanceTransfer,
      title: 'Balance transfer offer: 0% interest for 12 months, 3% fee.',
      choices: [
        { k: 'A', t: 'Transfer your card balance (3% fee once).', fx: [['special', 'balanceTransfer']] },
        { k: 'B', t: 'Keep paying 24% APR.', fx: [] }
      ],
      best: () => ({ A: 10 }),
      why: 'The fee is far less than a year of 24% interest, as long as you keep paying it down.'
    },
    {
      id: 'D5', ch: 3,
      title: 'You forgot a card payment.',
      choices: [
        { k: 'A', t: 'Pay now and set up autopay.', fx: [['pay', 35], ['flag', 'autopay', true], ['note', '$35 fee, but no credit score damage.']] },
        { k: 'B', t: 'Call and ask the issuer to waive the fee.', fx: [['chance', 0.6, [['note', 'They waived it. No fee, no damage.']], [['pay', 35], ['note', 'They wouldn\'t waive it: $35 fee.']]]] },
        { k: 'C', t: 'Ignore it.', fx: [['pay', 35], ['cs', -60], ['note', 'Missed payment reported to the credit bureaus.']] }
      ],
      best: () => ({ A: 10 }),
      why: 'Autopay for at least the minimum prevents the biggest credit-score hit there is.'
    },
    {
      id: 'D6', ch: 3,
      title: 'Your free credit report shows a $300 account you never opened.',
      choices: [
        { k: 'A', t: 'Dispute it.', fx: [['later', 1, [['cs', 30], ['note', 'Your dispute worked: the fake account was removed.']]]] },
        { k: 'B', t: 'Ignore it.', fx: [['cs', -25], ['card', 300]] }
      ],
      best: () => ({ A: 10 }),
      why: 'Check your reports at least once a year (free at AnnualCreditReport.com).'
    },
    {
      id: 'D7', ch: 3,
      title: 'A friend asks you to co-sign a $15,000 car loan.',
      choices: [
        { k: 'A', t: 'Co-sign.', fx: [['chance', 0.5, [['later', 2, [['cs', -80], ['other', 2000], ['note', 'Your friend stopped paying. The lender came to you: -80 credit score and $2,000 of debt.']]]], [['note', 'So far your friend is paying on time.']]]] },
        { k: 'B', t: 'Politely decline.', fx: [] }
      ],
      best: () => ({ B: 10 }),
      why: 'Co-signing makes the whole debt legally yours.'
    },
    {
      id: 'D8', ch: 3,
      title: 'Cash is tight. An ad: "$500 today, just $75 fee!" (a payday loan, about 391% APR).',
      choices: [
        { k: 'A', t: 'Take it.', fx: [['cash', 500], ['other', 575], ['bill', 'payday', 'Payday loan repayment', 575, 1, 'debt', { debtRef: 'other' }]] },
        { k: 'B', t: 'Decline and trim wants this month.', fx: [['wb', -2]] },
        { k: 'C', t: 'Use savings.', fx: [] }
      ],
      best: () => ({ B: 15, C: 15 }),
      why: 'Payday loans trap borrowers in repeat fees.'
    },
    {
      id: 'D9', ch: 3,
      when: (g) => g.cardLimit < 3000,
      title: 'Your card company offers a higher limit: $3,000.',
      choices: [
        { k: 'A', t: 'Accept and keep spending the same.', fx: [['special', 'limit', 3000], ['cs', 10]] },
        { k: 'B', t: 'Accept and celebrate with $500 of shopping.', fx: [['special', 'limit', 3000], ['card', 500], ['wb', 6]] },
        { k: 'C', t: 'Decline.', fx: [] }
      ],
      best: () => ({ A: 5 }),
      why: 'A higher limit helps only if the balance stays low.'
    },

    // ---------------- Chapter 4: Protect It ----------------
    {
      id: 'P1', ch: 4, scam: true,
      title: 'Text: "Your bank account is locked. Verify here: bit.ly/acct-verify"',
      choices: [
        { k: 'A', t: 'Click and log in.', fx: [['pay', 400], ['cs', -40], ['note', 'It was a fake site. Scammers drained $400 and opened an account in your name.']] },
        { k: 'B', t: 'Ignore it.', fx: [['note', 'Nothing happened. It was a scam.']] },
        { k: 'C', t: 'Call the number on the back of your card.', fx: [['wb', 5], ['note', 'Your bank confirmed it was a scam and thanked you for checking.']] }
      ],
      best: () => ({ C: 15, B: 10 }),
      why: 'Banks never ask you to verify through a text link.'
    },
    {
      id: 'P2', ch: 4, scam: true,
      title: 'Remote job, $40/hr! They mail you a $2,000 check. Deposit it and send $1,500 back for "equipment".',
      choices: [
        { k: 'A', t: 'Do it.', fx: [['pay', 1535], ['note', 'The check bounced. You lost the $1,500 you sent plus a $35 bank fee.']] },
        { k: 'B', t: 'Refuse and report it.', fx: [['note', 'You reported a fake-check scam.']] }
      ],
      best: () => ({ B: 15 }),
      why: 'A real employer never asks you to send money back.'
    },
    {
      id: 'P3', ch: 4, scam: true,
      title: 'Concert tickets from a stranger online: $250 by Zelle.',
      choices: [
        { k: 'A', t: 'Pay by Zelle.', fx: [['pay', 250], ['note', 'The tickets never arrived. Zelle can\'t get your money back.']] },
        { k: 'B', t: 'Buy on a verified resale site with buyer protection ($280).', fx: [['pay', 280], ['wb', 8]] },
        { k: 'C', t: 'Skip the concert.', fx: [] }
      ],
      best: () => ({ B: 10 }),
      why: 'Payment apps like Zelle work like cash; there\'s no buyer protection.'
    },
    {
      id: 'P4', ch: 4,
      when: (g) => !g.flags.Insured,
      title: 'Your landlord recommends renter\'s insurance: $15 a month.',
      choices: [
        { k: 'A', t: 'Buy it.', fx: [['bill', 'renters', 'Renter\'s insurance', 15, null, 'need'], ['flag', 'Insured', true]] },
        { k: 'B', t: 'Skip it.', fx: [] }
      ],
      best: () => ({ A: 10 }),
      why: 'Cheap protection for everything you own.'
    },
    {
      id: 'P5', ch: 4,
      title: 'Someone breaks into your apartment: $1,600 of your things are stolen.',
      choices: (g) => g.flags.Insured
        ? [{ k: 'A', t: 'File a claim and pay the $500 deductible.', fx: [['pay', 500], ['note', 'Insurance covered the other $1,100.']] }]
        : [
          { k: 'A', t: 'Replace everything on the card.', fx: [['card', 1600]] },
          { k: 'B', t: 'Replace things slowly.', fx: [['wb', -12]] }
        ],
      best: (g) => (g.flags.Insured ? { A: 10 } : (g.used.includes('P4') ? { Z: 10 } : {})),
      why: 'Insurance turns a big loss into a small one.'
    },
    {
      id: 'P6', ch: 4,
      title: 'You sprain your ankle.',
      choices: (g) => {
        const no = !!g.flags.NoInsurance;
        return [
          { k: 'A', t: `Emergency room (${no ? '$1,800, no insurance' : '$250 with insurance'}).`, fx: [['pay', no ? 1800 : 250]] },
          { k: 'B', t: `Urgent care (${no ? '$400, no insurance' : '$150 with insurance'}).`, fx: [['pay', no ? 400 : 150]] },
          { k: 'C', t: 'Skip care and limp through it.', fx: [['wb', -15]] }
        ];
      },
      best: () => ({ B: 5 }),
      why: 'Urgent care costs far less for non-emergencies.'
    },
    {
      id: 'P7', ch: 4,
      title: 'Email: your data was in a company\'s breach.',
      choices: [
        { k: 'A', t: 'Freeze your credit at all 3 bureaus (free).', fx: [['note', 'Credit frozen. No one can open accounts in your name.']] },
        { k: 'B', t: 'Ignore it.', fx: [['chance', 0.5, [['later', 1, [['cs', -40], ['pay', 200], ['note', 'Identity theft: someone used your data. -40 credit score and $200 lost.']]]], [['note', 'Nothing has happened yet.']]]] }
      ],
      best: () => ({ A: 10 }),
      why: 'A credit freeze stops new accounts in your name.'
    },
    {
      id: 'P8', ch: 4, scam: true,
      title: 'DM from a "celebrity giveaway": send $200 in crypto, get $400 back!',
      choices: [
        { k: 'A', t: 'Send it.', fx: [['pay', 200], ['note', 'Nothing came back. The account vanished.']] },
        { k: 'B', t: 'Ignore and report the account.', fx: [] }
      ],
      best: () => ({ B: 10 }),
      why: 'Anyone promising to double your money is stealing it.'
    },
    {
      id: 'P9', ch: 4,
      title: 'Checkout pitch: a $129 extended warranty on a $300 item.',
      choices: [
        { k: 'A', t: 'Buy it.', fx: [['pay', 129]] },
        { k: 'B', t: 'Decline.', fx: [] }
      ],
      best: () => ({ B: 5 }),
      why: 'Warranties on cheap items usually cost more than they pay out.'
    },

    // ---------------- Chapter 5: Grow It ----------------
    {
      id: 'G1', ch: 5,
      title: (g) => HOURLY(g)
        ? 'Your employer offers a Roth IRA program (no match).'
        : 'Your employer matches 100% of the first 4% you put in a 401(k).',
      choices: (g) => HOURLY(g)
        ? [
          { k: 'A', t: 'Invest $50 a month in a Roth IRA.', fx: [['bill', 'roth', 'Roth IRA', 50, null, 'save', { invest: true }]] },
          { k: 'B', t: 'Invest $100 a month in a Roth IRA.', fx: [['bill', 'roth', 'Roth IRA', 100, null, 'save', { invest: true }]] },
          { k: 'C', t: 'Skip it.', fx: [] }
        ]
        : [
          { k: 'A', t: 'Contribute 4% (plus the 4% match).', fx: [['special', 'k401', 0.04]] },
          { k: 'B', t: 'Contribute 10% (plus the 4% match).', fx: [['special', 'k401', 0.10]] },
          { k: 'C', t: 'Skip it.', fx: [] }
        ],
      best: () => ({ A: 15, B: 15 }),
      why: 'A match is free money, and investing early lets it grow longest.'
    },
    {
      id: 'G2', ch: 5,
      title: 'A coworker says a new crypto coin will "10x by spring".',
      choices: [
        { k: 'A', t: 'Put in $500.', fx: [['special', 'crypto', 500]] },
        { k: 'B', t: 'Put $500 in the index fund instead.', fx: [['buyInvest', 500]] },
        { k: 'C', t: 'Skip it.', fx: [] }
      ],
      best: () => ({ B: 10 }),
      why: 'Diversified, low-cost funds beat hot tips over time.'
    },
    {
      id: 'G3', ch: 5, fixed: true,
      title: 'The market dropped 12% this month. Your investments are down.',
      choices: [
        { k: 'A', t: 'Sell everything.', fx: [['special', 'sellAll']] },
        { k: 'B', t: 'Hold.', fx: [['note', 'You held steady.']] },
        { k: 'C', t: 'Buy more at the lower price.', fx: [['special', 'buyDip']] }
      ],
      best: () => ({ C: 15, B: 10 }),
      why: 'Selling in a dip locks in the loss. The recovery rewards investors who stay in.'
    },
    {
      id: 'G4', ch: 5,
      title: 'Compound interest calculator: $100 a month from age 22 vs. from age 35, at 7% a year.',
      choices: [
        { k: 'A', t: 'Set up $100 a month auto-invest.', fx: [['bill', 'autoinvest', 'Auto-invest', 100, null, 'save', { invest: true }]] },
        { k: 'B', t: 'Not yet.', fx: [] }
      ],
      best: () => ({ A: 10 }),
      why: 'Starting at 22 instead of 35 roughly doubles the money by 65.'
    },
    {
      id: 'G5', ch: 5,
      when: (g) => g.savings >= 1000 && !g.cd,
      title: 'Your bank offers a 12-month CD at 5% if you lock up $1,000.',
      choices: [
        { k: 'A', t: 'Lock $1,000 from Savings.', fx: [['special', 'cd', 1000]] },
        { k: 'B', t: 'Keep it liquid.', fx: [] }
      ],
      best: (g) => {
        const ok = g.savings - 1000 >= 3 * g.needBills;
        return ok ? { A: 5, B: 5 } : { B: 5 };
      },
      why: 'Locked money earns more but can\'t cover emergencies. Keep 3 months of bills liquid first.'
    },
    {
      id: 'G6', ch: 5,
      title: 'A salesperson pitches a whole-life insurance "investment" with a 2% yearly fee.',
      choices: [
        { k: 'A', t: 'Sign up ($150 a month).', fx: [['bill', 'wholelife', 'Whole-life policy', 150, null, 'save']] },
        { k: 'B', t: 'Decline and stick with index funds.', fx: [] }
      ],
      best: () => ({ B: 10 }),
      why: 'High fees eat returns; buy insurance and investing separately.'
    },
    {
      id: 'G7', ch: 5,
      title: 'Year-end bonus: $1,000.',
      choices: [
        { k: 'A', t: 'Invest it.', fx: [['invest', 1000]] },
        { k: 'B', t: 'Pay down your debt.', fx: [['payDebt', 1000]] },
        { k: 'C', t: 'Spend it.', fx: [['wb', 10]] }
      ],
      best: (g) => (g.card > 0 ? { B: 10 } : { A: 10 }),
      why: 'Paying 24% card debt is a guaranteed 24% return. With no card debt, investing wins.'
    },
    {
      id: 'G8', ch: 5,
      title: 'You start thinking about buying a home someday.',
      choices: [
        { k: 'A', t: 'Open a "home fund" savings goal ($100 a month).', fx: [['bill', 'homefund', 'Home fund', 100, null, 'save', { save: true }]] },
        { k: 'B', t: 'Not now.', fx: [] }
      ],
      best: () => ({ A: 5 }),
      why: 'Big goals need their own account and a plan.'
    },
    {
      id: 'G9', ch: 5,
      title: 'You got a 5% raise. A nicer apartment costs $300 more a month.',
      choices: [
        { k: 'A', t: 'Upgrade your apartment.', fx: [['special', 'raisePct', 0.05], ['recAdd', 'rent', 300], ['wbm', 3, null]] },
        { k: 'B', t: 'Keep your place and invest the raise.', fx: [['special', 'raisePct', 0.05], ['special', 'investRaise', 0.05]] }
      ],
      best: () => ({ B: 10 }),
      why: 'Avoiding lifestyle creep is how raises become wealth.'
    }
  ];
  if (typeof module !== 'undefined') module.exports = events;
  else (root.CubContent = root.CubContent || {}).events = events;
})(this);
