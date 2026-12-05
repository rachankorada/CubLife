// CubLife chapters and lesson cards (GDD section 8).
(function (root) {
  const lessons = {
    chapters: [
      { n: 1, name: 'Earn It', topic: 'Employment and income', months: [1, 2],
        goal: 'Understand your paycheck and make the most of what you earn.',
        workshop: 'Workshop 1: Your First Paycheck', unlocks: 'Paycheck stub, W-4' },
      { n: 2, name: 'Spend & Save', topic: 'Spending and saving', months: [3, 4],
        goal: 'Build a budget that works and start an emergency fund.',
        workshop: 'Workshop 2: Budgets That Work', unlocks: 'Savings slider spotlight, emergency fund' },
      { n: 3, name: 'Credit & Debt', topic: 'Credit and debt', months: [5, 6, 7],
        goal: 'Use credit without falling into the debt trap.',
        workshop: 'Workshop 3: Credit Without the Trap', unlocks: 'Credit card, credit score details' },
      { n: 4, name: 'Protect It', topic: 'Risk, insurance and scams', months: [8, 9],
        goal: 'Spot scams and protect what you have built.',
        workshop: 'Workshop 4: Protect Your Money', unlocks: 'Scam cards, insurance cards, investing slider (month 8)' },
      { n: 5, name: 'Grow It', topic: 'Investing and financial decisions', months: [10, 11, 12],
        goal: 'Put your money to work and stay calm when markets move.',
        workshop: 'Workshop 5: Make Money Grow', unlocks: '401(k), market dip in month 11' }
    ],
    cards: [
      { m: 1, text: 'Your salary is not your paycheck. Taxes come out first, so plan with take-home pay.',
        more: ['Your gross pay is what your job advertises. Before it reaches you, federal income tax, Social Security (6.2%) and Medicare (1.45%) come out. What lands in your account is your take-home, or net, pay.',
               'The W-4 form you fill out on your first day tells your employer how much tax to withhold. Withholding too little does not erase the tax. It just turns into a bill in April. Always budget with take-home pay, never the salary number.'] },
      { m: 2, text: 'Extra income is only extra if you don\'t spend it all. Decide where a raise goes before it arrives.',
        more: ['Overtime, side gigs and bonuses feel like free money, so they are easy to spend without noticing. A simple rule: give every extra dollar a job before you get it, like savings, debt or one planned treat.',
               'Side-gig income is taxable, and nobody withholds tax from it for you. Setting aside about 15% keeps a surprise tax bill from wiping out what you earned.'] },
      { m: 3, text: 'Pay yourself first: move money to savings before you spend.',
        more: ['Most people save whatever is left at the end of the month, and usually nothing is left. Paying yourself first flips the order: savings come out right after bills, then you spend what remains.',
               'Automatic transfers on payday make this effortless. A high-yield savings account also earns interest, around 4% a year, while your money waits.'] },
      { m: 4, text: 'An emergency fund of 3 to 6 months of bills turns a disaster into an inconvenience.',
        more: ['Cars break, jobs change and people get sick. Without savings, a $600 surprise goes on a credit card at 24% interest and can follow you for months.',
               'Start with a goal of one month of bills, then build toward three to six. Keep it in a separate savings account so it is easy to reach in an emergency and hard to spend on a whim.'] },
      { m: 5, text: 'A credit card is a loan. Paying the full balance every month costs you $0 in interest.',
        more: ['When you swipe a credit card, the bank pays the store and you owe the bank. If you pay the full statement balance by the due date, you pay no interest at all.',
               'If you carry a balance, interest (often 24% a year or more) is added every month. Paying only the minimum can stretch a small purchase into years of payments.'] },
      { m: 6, text: 'Keep card use under 30% of your limit to protect your credit score.',
        more: ['Your credit score looks at how much of your available credit you use. Using $1,200 of a $1,500 limit (80%) looks risky, even if you pay on time.',
               'Keeping balances under 30%, and ideally under 10%, helps your score climb. Payment history matters most of all, so never miss a minimum payment.'] },
      { m: 7, text: 'Buy now, pay later is still debt. Missed payments can hit your credit.',
        more: ['Buy now, pay later splits a purchase into installments. It feels painless, but each installment is a bill, and several plans at once can stack up fast.',
               'Late installments can bring fees and hurt your credit. If you cannot afford it today, ask whether you will really afford it in four smaller pieces.'] },
      { m: 8, text: 'Banks never ask for your password or a code by text. When in doubt, call the number on your card.',
        more: ['Scammers send texts and emails that look like your bank, with urgent warnings and a link. The link leads to a fake login page that steals your password.',
               'Never click links in unexpected messages about your money. Call the number on the back of your card or open the bank\'s app yourself to check.'] },
      { m: 9, text: 'Insurance trades a small, certain cost for protection from a big, uncertain one.',
        more: ['Renter\'s insurance costs about $15 a month and covers your belongings if they are stolen or damaged. Health insurance keeps a hospital visit from costing thousands.',
               'Not every warranty or policy is worth it. Insure what you cannot afford to lose, and skip coverage on cheap items you could replace yourself.'] },
      { m: 10, text: 'An employer 401(k) match is an instant 50% to 100% return. Always take the full match.',
        more: ['A 401(k) is a retirement account your employer offers. Many employers match what you put in, for example 100% of the first 4% of your pay.',
               'That match is part of your pay. Contributions come out before taxes, so your paycheck drops less than the amount you invest.'] },
      { m: 11, text: 'Markets fall sometimes. Selling in a dip locks in the loss.',
        more: ['Stock markets go up over long periods, but they drop along the way, sometimes 10% or more in a month. A drop is only a loss on paper until you sell.',
               'Investors who hold, or keep buying at lower prices, are there for the recovery. Investors who panic and sell often miss it.'] },
      { m: 12, text: 'Time is the secret ingredient: money invested early grows the most.',
        more: ['Compound growth means your investments earn returns, and then those returns earn returns. The longer money is invested, the bigger this snowball gets.',
               '$100 a month starting at 22 can grow to about twice as much by 65 as the same $100 a month starting at 35. Starting small and early beats starting big and late.'] }
    ]
  };
  if (typeof module !== 'undefined') module.exports = lessons;
  else (root.CubContent = root.CubContent || {}).lessons = lessons;
})(this);
