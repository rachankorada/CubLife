// CubLife website: the chapter lessons. Read by chapters.html and chapter.html through site.js.
// Each chapter matches one kind of life event card in the game (cat). Figures were checked in December 2026
// against the sources listed with each lesson; rates change, so the sources are shown on the page.
(function (root) {
  'use strict';

  const chapters = [
    {
      n: 1, name: 'Earn It', cat: 'earn', months: [1, 2],
      goal: 'Understand your paycheck and make the most of what you earn.',
      intro: 'Every money decision starts with the money coming in. This chapter is about the gap between what a job pays and what you actually get, the side money nobody withholds taxes from, and the two habits that raise your income fastest: asking for more and doing the math before you say yes.',
      lessons: [
        {
          title: 'Your salary is not your paycheck',
          takeaway: 'Plan with take-home pay. The number on the job offer is not the number that reaches your bank.',
          body: [
            'A job offer lists your gross pay: the full amount your employer agrees to pay you. Before any of it reaches you, two kinds of tax come out. The first is FICA, which funds Social Security and Medicare. In 2026 it takes 6.2% of your pay for Social Security and 1.45% for Medicare, so 7.65% in total, from the very first dollar you earn. The second is federal income tax, which depends on how much you make and what you put on your W-4, the form you fill out on your first day.',
            'Texas has no state income tax, which is why the Career cards in CubLife only take out federal taxes. In most other states, a state income tax would take a little more. Your employer can also take out money you agreed to, such as your share of health insurance or a 401(k) contribution. What is left after all of that is your take-home pay, also called net pay.',
            'Your pay stub lists every one of these lines, plus a year-to-date column that adds them up since January. Reading it takes two minutes and answers almost every "where did my money go?" question. It is also how you catch mistakes, which happen more often than people expect.'
          ],
          example: {
            title: 'The Teacher card, line by line',
            text: 'The Teacher earns $5,333 a month before taxes and takes home $4,467. That is $866 gone before payday. About $408 of it is FICA (7.65% of $5,333). The other $458 or so is federal income tax. A budget built on $5,333 would be off by almost $900 every single month.'
          },
          tryThis: 'Ask a parent or an older friend to show you one of their pay stubs, with the dollar amounts covered if they prefer. Find gross pay, FICA, federal income tax and net pay, and work out what percentage of the gross actually arrived.',
          sources: [
            { label: 'IRS: Social Security and Medicare withholding rates', url: 'https://www.irs.gov/taxtopics/tc751' },
            { label: 'Social Security Administration: 2026 tax rates and wage base', url: 'https://www.ssa.gov/oact/cola/cbb.html' }
          ]
        },
        {
          title: 'Side money comes with a tax bill attached',
          takeaway: 'If nobody takes taxes out of your pay, you have to set the money aside yourself.',
          body: [
            'When you drive for a delivery app, sell things online or do freelance work, you are usually treated as running your own small business. That means nobody withholds tax from what you earn. At an ordinary job your employer pays half of your Social Security and Medicare tax. When you work for yourself you pay both halves, which the IRS calls self-employment tax: 15.3% in total, made up of 12.4% for Social Security and 2.9% for Medicare.',
            'Self-employment tax applies once you earn $400 or more in a year from that kind of work, and regular income tax is due on top of it. If you expect to owe more than about $1,000, the IRS expects you to pay during the year in four estimated payments instead of all at once in April. Skipping those payments does not make the tax go away. It just adds a penalty.',
            'The simplest habit is to move a fixed share of every gig payment into savings the day it arrives. Around a quarter is a safe starting point for most young workers. If you end up owing less, that money is still yours.'
          ],
          example: {
            title: 'The Gig money card, with real math',
            text: 'You make $400 doing deliveries. Self-employment tax is figured on 92.35% of your earnings, so it comes to about $57 ($400 × 0.9235 × 0.153). Federal income tax at a 10% or 12% rate adds roughly another $40 to $48. Altogether that is close to $100, which is exactly why the card rewards saving $100 of the $400.'
          },
          tryThis: 'If you earn any side money this year, open a separate savings account or a separate "tax" bucket in your banking app, and move 25% of every payment into it the same day.',
          sources: [
            { label: 'IRS: Manage taxes for your gig work', url: 'https://www.irs.gov/businesses/small-businesses-self-employed/manage-taxes-for-your-gig-work' },
            { label: 'IRS: Self-employment tax (Social Security and Medicare taxes)', url: 'https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes' }
          ]
        },
        {
          title: 'Ask for more, and do the math before you say yes',
          takeaway: 'Most raises go to people who ask. Most "better" offers need a calculator before they are better.',
          body: [
            'Bosses are busy, and very few hand out raises unprompted. The people who get them usually ask, and they ask with evidence: a list of what they did, what it saved or earned the business, and what similar jobs pay nearby. A polite, specific request is a normal part of having a job, not a risk. The worst realistic answer is "not yet", which still tells you what you need to do next.',
            'The opposite mistake is jumping at any offer that pays more per hour. A raise is only a raise after you subtract what it costs you to collect it. Longer commutes cost gas, wear on your car and time. A new job might also have worse hours, no health plan, or a shift schedule that rules out your other work.',
            'Overtime is the easy case. For most hourly jobs, federal law requires time and a half for every hour past 40 in a week, so extra hours pay noticeably better than normal ones.'
          ],
          example: {
            title: 'The Far-away job card, worked out',
            text: 'One more dollar an hour at 40 hours a week is about $173 a month before taxes, closer to $150 after. A job 40 minutes further away might add 50 miles of driving a day, or about 1,085 miles a month. At 25 miles per gallon and $3 a gallon, the gas alone is about $130. Count the wear on your car too, and the "raise" costs more than it pays.'
          },
          tryThis: 'Look up what your dream first job pays in your area on the Bureau of Labor Statistics Occupational Outlook Handbook, then work out its take-home pay using the 7.65% FICA rate plus about 10% for federal income tax.',
          sources: [
            { label: 'U.S. Department of Labor: Overtime pay', url: 'https://www.dol.gov/agencies/whd/overtime' },
            { label: 'Bureau of Labor Statistics: Occupational Outlook Handbook', url: 'https://www.bls.gov/ooh/' }
          ]
        }
      ]
    },
    {
      n: 2, name: 'Spend & Save', cat: 'spend', months: [3, 4],
      goal: 'Build a budget that works and start an emergency fund.',
      intro: 'A budget is not a punishment. It is a plan for money you have not spent yet. This chapter covers the one habit that makes saving automatic, the fund that stops a bad week from becoming a bad year, and how stores and apps quietly talk you out of both.',
      lessons: [
        {
          title: 'Pay yourself first',
          takeaway: 'Save at the start of the month, not with whatever is left at the end. There is never anything left at the end.',
          body: [
            'Most people try to save whatever remains after a month of spending. It almost never works, because spending expands to fill the money available. Paying yourself first flips the order: on payday, before you buy anything, a set amount moves into savings. You then spend what is left without guilt, because the important part is already done.',
            'The trick is to make it automatic. Almost every bank lets you schedule a transfer from checking to savings on the same day your paycheck lands. Once it is set up you stop making the decision every month, which is exactly the point. Start with an amount small enough that you do not miss it, even $25, and raise it every time your pay goes up.',
            'This matters because a lot of adults have no cushion. In the Federal Reserve’s survey of 2025, only 63% of adults said they could cover a surprise $400 expense with cash or its equivalent. The other 37% would have to borrow, sell something or simply not pay.'
          ],
          example: {
            title: 'The Payday plan card',
            text: 'Save $100 first and you have $100 saved by the end of the month, guaranteed. Spend first and save what is left, and for most people that turns out to be nothing. Over a year the first habit builds $1,200. The second usually builds a story about why this month was different.'
          },
          tryThis: 'Write down the date of your next payday or allowance and decide, before it arrives, the exact dollar amount that goes to savings that day.',
          sources: [
            { label: 'Federal Reserve: Economic Well-Being of U.S. Households in 2025', url: 'https://www.federalreserve.gov/publications/2026-economic-well-being-of-us-households-in-2025-executive-summary.htm' }
          ]
        },
        {
          title: 'An emergency fund turns a disaster into an inconvenience',
          takeaway: 'Build a starter fund first, then grow it to three to six months of bills, and keep it where it earns interest.',
          body: [
            'Cars break down, phones crack and hours get cut. None of that is unusual, so none of it should be a crisis. An emergency fund is money set aside for exactly these moments, so that a $600 repair comes out of savings instead of going on a credit card at more than 20% interest.',
            'Start with a small goal you can hit quickly, around $500 to $1,000. That alone covers most common surprises. Then keep building toward three to six months of your essential bills: rent, utilities, food, transportation and minimum debt payments. Three months is enough for most young adults with steady work. Six makes sense if your income goes up and down.',
            'Keep the fund in a separate savings account so it does not blend in with spending money, and make sure it is FDIC insured, which protects up to $250,000 per depositor at each bank. Where you keep it matters more than people think. The national average savings rate was under 0.4% in 2026, while many online high-yield accounts paid around 4%.'
          ],
          example: {
            title: 'The Better bank card, in dollars',
            text: 'Keep $2,000 in an account paying 0.38% and you earn about $7.60 in a year. Keep the same $2,000 in an account paying 4% and you earn about $80. Same money, same safety, ten times the interest, for the cost of opening a new account.'
          },
          tryThis: 'Add up one month of your essential bills, or a family member’s with their permission, and multiply by three. That is your long-term emergency fund goal.',
          sources: [
            { label: 'FDIC: Deposit insurance', url: 'https://www.fdic.gov/resources/deposit-insurance' },
            { label: 'FDIC: National rates and rate caps', url: 'https://www.fdic.gov/national-rates-and-rate-caps' }
          ]
        },
        {
          title: 'It is not a deal if you did not need it',
          takeaway: 'Countdown timers, "buy two" offers and forgotten subscriptions are built to spend your money for you.',
          body: [
            'A flash sale with a ticking clock is designed to stop you from thinking. Stores know that once you have time to ask "do I actually need this?", a lot of people say no. A sale only saves you money if you were going to buy the thing anyway. Otherwise it is a smaller expense you did not have before.',
            'Subscriptions work the opposite way. Each one is small enough to ignore, and they renew without asking. Four streaming services at about $12 each cost close to $600 a year, often for one or two you actually watch. The same is true of gym memberships, app upgrades and delivery passes.',
            'Two habits beat almost all of it. Use a 24-hour rule for anything that is not on your list: if you still want it tomorrow, it is a real choice instead of an impulse. And go through your bank statement once a month looking only for recurring charges. Cancel anything you would not sign up for again today.'
          ],
          example: {
            title: 'The Grocery run card',
            text: 'Shopping hungry without a list, a typical trip runs $95. With a list, the same trip is about $60. That $35 difference, every week, is more than $1,800 a year.'
          },
          tryThis: 'Look at the last month of a bank or card statement and circle every charge that repeats. Total them up, then decide which ones you would pay for again if you had to sign up today.',
          sources: []
        }
      ]
    },
    {
      n: 3, name: 'Credit & Debt', cat: 'credit', months: [5, 6, 7],
      goal: 'Use credit without falling into the debt trap.',
      intro: 'Credit is borrowed money with a price tag. Used well, it builds a record that makes renting an apartment, buying a car and even getting insurance cheaper. Used carelessly, it turns small purchases into years of payments. This chapter shows how the price tag works.',
      lessons: [
        {
          title: 'A credit card is a loan, and the full balance is the only safe payment',
          takeaway: 'Pay the full statement balance every month and a credit card costs you nothing. Pay the minimum and it costs you a lot.',
          body: [
            'Every time you swipe a credit card, the bank pays the store and you owe the bank. At the end of each month you get a statement. If you pay the full statement balance by the due date, most cards charge no interest at all, because of what is called the grace period. You get to use the bank’s money for free for a few weeks.',
            'If you pay less than the full balance, interest is charged on what is left, and it is expensive. The Federal Reserve reported an average credit card rate of about 21% a year in 2026, and accounts that actually carried a balance paid over 22%. The minimum payment on your statement is set low on purpose. It keeps you paying for a long time.',
            'Paying late is worse still. It brings a late fee, can trigger a higher penalty rate, and once a payment is 30 days late it can be reported to the credit bureaus, where it stays for years.'
          ],
          example: {
            title: 'What the minimum payment really costs',
            text: 'Put $1,000 on a card charging 21% and pay $25 a month. The first month, $17.50 of your $25 goes to interest and only $7.50 pays down what you bought. It takes about 70 months, almost six years, to clear, and you pay roughly $735 in interest. Paying it in full the first month costs $0 extra.'
          },
          tryThis: 'Find the "minimum payment warning" box on a real credit card statement (every statement is required to have one). It shows how long the balance would take to pay off at the minimum.',
          sources: [
            { label: 'Federal Reserve: Consumer Credit G.19 (credit card interest rates)', url: 'https://www.federalreserve.gov/releases/g19/current/' },
            { label: 'CFPB: What is a grace period for a credit card?', url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-a-grace-period-for-a-credit-card-en-47/' }
          ]
        },
        {
          title: 'How your credit score is built',
          takeaway: 'Pay on time, use a small part of your limit, and give your accounts time to age. That is most of it.',
          body: [
            'A credit score is a three-digit number, usually between 300 and 850, that tells lenders how likely you are to pay back what you borrow. Landlords, car lenders and, in many states, insurance companies look at it too. A higher score means more yeses and lower prices.',
            'The most widely used score, FICO, is built from five parts. Payment history counts for 35%: whether you pay on time. Amounts owed counts for 30%, which mostly means how much of your credit limit you are using. Keeping balances under 30% of your limit helps, and under 10% helps more. Length of credit history counts for 15%, new credit for 10% and your mix of account types for the last 10%.',
            'You are allowed to see exactly what is in your file. Since 2023, the three credit bureaus have permanently offered free credit reports every week at AnnualCreditReport.com, which is the official site set up under federal law. Checking your own report never lowers your score. It is the fastest way to catch a mistake or someone using your name.'
          ],
          example: {
            title: 'The Card limit card',
            text: 'Your limit jumps to $3,000. Buying a $500 TV uses 17% of it, which is fine for your score but adds debt you may carry for months. Closing the card shrinks your available credit and makes every future balance look bigger. Keeping it open and using less than a third is the move that helps.'
          },
          tryThis: 'With a parent or guardian, pull a free report at AnnualCreditReport.com (adults only) and look for accounts you do not recognize. If you are under 18, you should normally have no file at all, and finding one is a warning sign.',
          sources: [
            { label: 'myFICO: What’s in my FICO Scores?', url: 'https://www.myfico.com/credit-education/whats-in-your-credit-score' },
            { label: 'FTC: Free weekly credit reports are now permanent', url: 'https://consumer.ftc.gov/consumer-alerts/2023/10/you-now-have-permanent-access-free-weekly-credit-reports' }
          ]
        },
        {
          title: 'The most expensive ways to borrow',
          takeaway: 'Payday loans, overdrafts and stacked "pay later" plans charge the most to the people with the least.',
          body: [
            'A payday loan gives you cash now in exchange for your next paycheck. The Consumer Financial Protection Bureau says a common fee is $15 for every $100 borrowed for two weeks. That sounds small until you turn it into a yearly rate: it works out to an APR of almost 400%. Many borrowers cannot repay in two weeks and pay the fee again to roll the loan over, which is how a short loan becomes a long one.',
            'Overdrafts work similarly. If your account does not have enough money, the bank may cover the purchase and charge a fee, often around $30, even when you were short by only a few dollars. Moving money from savings, or simply turning overdraft coverage off so the card is declined, avoids it.',
            '"Buy now, pay later" plans split a purchase into four payments. They usually charge no interest if you pay on time, but each plan is still a debt with due dates, and it is easy to have several running at once and lose track. Missed payments bring fees and can be reported to credit bureaus. Co-signing a loan for a friend is a different trap: you become fully responsible if they stop paying.'
          ],
          example: {
            title: 'The Payday loan card',
            text: 'On the card you borrow $300 and owe $375 when the loan comes due. That is a $75 fee, or $25 for every $100, which is even steeper than the typical $15. Roll it over once and you pay another $75 and still owe the full $300. Using $300 from an emergency fund costs nothing, which is the whole reason the fund exists.'
          },
          tryThis: 'Next time you see "4 easy payments" at checkout, add up all four payments and ask whether you would buy the item if you had to pay the total today.',
          sources: [
            { label: 'CFPB: What is a payday loan APR?', url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-a-payday-loan-annual-percentage-rate-apr-en-1625/' },
            { label: 'CFPB: What is overdraft coverage, and how does it work?', url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-overdraft-coverage-and-how-does-it-work-en-1037/' }
          ]
        }
      ]
    },
    {
      n: 4, name: 'Protect It', cat: 'protect', months: [8, 9],
      goal: 'Spot scams and protect what you have built.',
      intro: 'Building money is only half the job. The other half is keeping it. This chapter covers the scams that cost Americans billions every year, the insurance that keeps one bad day from wiping out years of saving, and the few account habits that stop most break-ins.',
      lessons: [
        {
          title: 'Every scam has the same three moves',
          takeaway: 'Urgency, a link or a call you did not ask for, and an unusual way to pay. Spot those and you can stop almost any scam.',
          body: [
            'People reported losing about $16 billion to fraud in 2025, the highest total the Federal Trade Commission has ever recorded, and the real number is higher because most victims never report. Text messages were the most common way scammers first made contact. The classics are fake bank alerts, fake package delivery problems and fake unpaid toll notices.',
            'The details change, but the script does not. First, urgency: your account is locked, a package will be returned, you will be fined today. Second, contact you did not start: a text, call or message with a link or a number to call back. Third, a strange way to pay or verify: gift cards, cryptocurrency, wire transfers, or typing your password or a one-time code.',
            'Real banks do not ask for your password or a security code by text, and real prizes never ask you to pay a fee first. When something worries you, do not use the link or the number in the message. Open your bank’s app yourself or call the number on the back of your card. If you do get scammed, report it at ReportFraud.ftc.gov and call your bank right away.'
          ],
          example: {
            title: 'The Scam text card',
            text: '"Your bank account is locked. Verify here." It has all three moves: urgency (locked), contact you did not start (a text with a link) and a request for your login. Clicking costs $500 in the game. In real life it can cost everything in the account.'
          },
          tryThis: 'Look through your own text messages or spam folder and find one scam attempt. Point out the urgency, the unrequested contact and the payment or login request.',
          sources: [
            { label: 'FTC: Imposter scams and fraud losses in 2025', url: 'https://www.ftc.gov/news-events/news/press-releases/2026/06/ftc-data-show-people-reported-losing-3-point-5-billion-imposter-scams-2025' },
            { label: 'FTC: Top text scams', url: 'https://www.ftc.gov/news-events/data-visualizations/data-spotlight/2025/04/top-text-scams-2024' }
          ]
        },
        {
          title: 'Insurance trades a small, certain cost for protection from a big one',
          takeaway: 'Insure what you could not afford to replace. Skip coverage on things you could.',
          body: [
            'Insurance is a deal: you pay a small amount every month, called a premium, and in return the insurer pays for large losses you could not cover yourself. Most policies also have a deductible, the amount you pay before insurance starts paying. A lower premium usually means a higher deductible, so the right choice depends on how big your emergency fund is.',
            'Some coverage is close to essential. Health insurance protects you from medical bills that can reach thousands of dollars after a single emergency room visit. Renter’s insurance usually costs somewhere around $15 to $25 a month and covers your belongings after a theft or fire, which your landlord’s policy does not. Car insurance is the law: in Texas, every driver must carry at least 30/60/25 liability coverage, meaning $30,000 for each injured person, $60,000 per accident and $25,000 for property damage.',
            'Notice what that minimum does not cover: your own car and your own injuries. Liability insurance pays for damage you do to other people. And not every policy is worth buying. Extended warranties on cheap electronics usually cost a large share of the item’s price and duplicate the manufacturer’s free warranty.'
          ],
          example: {
            title: 'The Sprained ankle card',
            text: 'Urgent care treats a sprain for a fraction of the emergency room price. In the game the ER costs $800 with a health plan and $2,000 without one, while urgent care costs $200 or $400. Same ankle, very different bill, and the health plan cuts both.'
          },
          tryThis: 'Find the nearest urgent care clinic and the nearest emergency room to your home, and write down which one you would go to for a sprain, a high fever and chest pain.',
          sources: [
            { label: 'Texas Department of Insurance: Auto insurance requirements', url: 'https://www.tdi.texas.gov/pubs/consumer/cb020.html' },
            { label: 'HealthCare.gov: How to pick a health plan (premiums and deductibles)', url: 'https://www.healthcare.gov/choose-a-plan/plans-categories/' }
          ]
        },
        {
          title: 'Lock your accounts before someone tries the door',
          takeaway: 'A different password for every account, two-factor login, and a credit freeze stop most account and identity theft.',
          body: [
            'When a website gets hacked, the stolen emails and passwords are sold and then tried on every other popular site, a trick called credential stuffing. If you use one password everywhere, one leak opens everything. A password manager solves this by creating and remembering a different long password for every account, so you only have to remember one.',
            'Turn on two-factor authentication wherever it is offered, especially for email, banking and social media. Then even a stolen password is not enough by itself. An authenticator app is safer than text-message codes, and you should never read a code out to anyone who calls you, no matter who they say they are.',
            'For your credit, the strongest tool is a credit freeze. It stops anyone, including you, from opening new credit in your name until you lift it. Federal law makes freezing and unfreezing free at all three bureaus, Equifax, Experian and TransUnion, and parents can freeze a child’s credit too.'
          ],
          example: {
            title: 'The Passwords card',
            text: 'One easy password for everything is the most common setup and the most dangerous one. A unique password for each account means a leak at one store stays a problem at one store.'
          },
          tryThis: 'Turn on two-factor authentication for your email account today. Your email is the key that resets every other password you have.',
          sources: [
            { label: 'FTC: Credit freezes and fraud alerts', url: 'https://consumer.ftc.gov/articles/what-know-about-credit-freezes-and-fraud-alerts' },
            { label: 'CISA: Use strong passwords', url: 'https://www.cisa.gov/secure-our-world/use-strong-passwords' }
          ]
        }
      ]
    },
    {
      n: 5, name: 'Grow It', cat: 'grow', months: [10, 11, 12],
      goal: 'Put your money to work and stay calm when markets move.',
      intro: 'Saving keeps money safe. Investing makes it grow. This chapter explains why starting early matters more than starting big, how to collect free money from an employer and keep fees from eating your returns, and what to do on the day the market drops.',
      lessons: [
        {
          title: 'Time does most of the work',
          takeaway: 'Money invested early grows on its own growth. Waiting ten years can cost you more than half the result.',
          body: [
            'When an investment earns a return, that return gets invested too and starts earning its own return. This is compound growth, and it rewards one thing above all: time. The longer money stays invested, the more of the final total comes from growth instead of from what you put in.',
            'A handy shortcut is the Rule of 72. Divide 72 by a yearly return to see roughly how many years it takes money to double. At 7% a year that is about ten years, so money invested at 22 can double four times by 62. Money invested at 32 has time to double only three times.',
            'Over long periods the U.S. stock market, measured by the S&P 500, has grown about 10% a year on average since 1928, or about 7% after inflation. Those are averages across decades, not promises for any year, and individual years swing wildly. That is exactly why time helps: it gives the bad years room to be outweighed by the good ones.'
          ],
          example: {
            title: 'The Start now card, over a working life',
            text: 'Invest $50 a month at an average 7% a year. Start at 25 and by 65 you have put in $24,000 and have about $131,000. Start at 35 instead and you put in $18,000 and end with about $61,000. Waiting ten years saved you $6,000 of contributions and cost you about $70,000.'
          },
          tryThis: 'Use the SEC’s free compound interest calculator at Investor.gov to compare starting at your age with starting ten years later.',
          sources: [
            { label: 'SEC Investor.gov: Compound interest calculator', url: 'https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator' },
            { label: 'The Motley Fool: S&P 500 annual returns', url: 'https://www.fool.com/research/sp-500-annual-returns/' }
          ]
        },
        {
          title: 'Take the match, spread the risk, watch the fees',
          takeaway: 'Never leave an employer match unclaimed, own many companies instead of one, and pick the cheaper fund when two are the same.',
          body: [
            'Many employers add money to your 401(k) retirement account when you contribute, up to a limit. Vanguard found the average promised match was about 4.7% of pay in 2025. If your employer matches dollar for dollar, every dollar you put in instantly becomes two. No investment anywhere reliably beats that, so contributing at least enough to get the full match is the first rule of investing at work.',
            'Putting all your money into one company, or one hyped coin, means one bad piece of news can wipe it out. An index fund solves that by owning hundreds of companies at once, so the failure of any single one barely moves the total. It is the reason most professionals tell beginners to start with a broad, low-cost index fund.',
            'Every fund charges a yearly fee called an expense ratio. The difference between 0.05% and 1% looks tiny, but it is taken from your whole balance every year and compounds just like your returns do.'
          ],
          example: {
            title: 'The Fund fees card, over 30 years',
            text: 'Invest $10,000 and let it grow at 7% a year for 30 years. With a 0.05% fee you end with about $75,000. With a 1% fee you end with about $57,000. The two funds held the same stocks. The fee took about $18,000.'
          },
          tryThis: 'Look up any well-known index fund and find its expense ratio on the fund’s page. Then find a fund with a ratio above 0.75% and compare.',
          sources: [
            { label: 'Vanguard: How America Saves', url: 'https://corporate.vanguard.com/content/corporatesite/us/en/corp/articles/sneak-peek-how-america-saves-2025.html' },
            { label: 'SEC Investor.gov: Mutual fund fees and expenses', url: 'https://www.investor.gov/introduction-investing/investing-basics/glossary/mutual-fund-fees-and-expenses' }
          ]
        },
        {
          title: 'Hold steady when the market drops',
          takeaway: 'A drop is only a loss when you sell. Keep an emergency fund so you never have to.',
          body: [
            'Markets fall regularly. Since 1928 the S&P 500 has had a drop of at least 10% at some point during the year in about six years out of ten, and the average dip within a year has been around 16%. Most of those years still ended higher than they started. A falling price is a loss on paper. Selling is what makes it real.',
            'Investors who panic and sell during a dip often miss the recovery, because the best days frequently come right after the worst ones. People who hold, or keep investing on schedule, buy more shares at lower prices and are still in the market when it climbs back.',
            'This only works if you never have to sell. That is why the emergency fund comes first: money you might need in the next year or two belongs in savings, not in stocks. It is also why "guaranteed" fast returns are a red flag. Investment scams were the single biggest category of reported fraud losses in 2025, at about $7.9 billion.'
          ],
          example: {
            title: 'The Market dip card',
            text: 'Your investments fall 12% in one month. Sell, and the 12% loss becomes permanent. Hold, and your shares are still yours when prices recover, along with the growth months that follow. The card is the last big test of the year for a reason.'
          },
          tryThis: 'Pick any year with a big market drop, such as 2008, 2020 or 2022, and look up where the S&P 500 stood two years later.',
          sources: [
            { label: 'RBC Wealth Management: S&P 500 intra-year declines', url: 'https://wmc.rbcwealthmanagement.com/weatherill-wealth/blog/s&p-500-stats...-a-lot-of-bull-8654124603442113187' },
            { label: 'AARP: FBI and FTC fraud losses in 2025', url: 'https://www.aarp.org/money/scams-fraud/fbi-ftc-report-2025-losses' }
          ]
        }
      ]
    }
  ];

  // Charts for the worked examples. Every number comes from the lesson text above it.
  const G = '#68c548', Y = '#f5c542', R = '#f0787c', B = '#7fb2ff', M = '#8ed692', S = '#5b6370';
  const charts = {
    '1-1': { type: 'stack', title: 'Where the Teacher’s $5,333 goes each month', parts: [
      { label: 'Take-home pay', value: 4467, color: G }, { label: 'FICA (7.65%)', value: 408, color: Y }, { label: 'Federal income tax', value: 458, color: R }] },
    '1-2': { type: 'stack', title: '$400 of delivery money, after tax', note: 'Income tax shown at about 11%, between the 10% and 12% brackets.', parts: [
      { label: 'Yours to keep', value: 300, color: G }, { label: 'Self-employment tax', value: 57, color: Y }, { label: 'Income tax', value: 43, color: R }] },
    '1-3': { type: 'bars', title: 'The farther job, per month', note: 'Before counting wear on the car.', bars: [
      { label: 'Raise, before tax', value: 173, color: M }, { label: 'Raise, after tax', value: 150, color: G }, { label: 'Extra gas', value: 130, color: R }] },
    '2-1': { type: 'stack', unit: '%', title: 'Could cover a surprise $400 with cash (Federal Reserve, 2025)', parts: [
      { label: 'Could', value: 63, color: G }, { label: 'Could not', value: 37, color: R }] },
    '2-2': { type: 'bars', title: 'Interest on $2,000 for one year', bars: [
      { label: 'Account at 0.38%', value: 7.6, color: S }, { label: 'Account at 4%', value: 80, color: G }] },
    '3-1': { type: 'stack', title: 'Paying off $1,000 at $25 a month, 21% APR', note: 'About 70 months, almost six years.', parts: [
      { label: 'What you bought', value: 1000, color: S }, { label: 'Interest', value: 735, color: R }] },
    '3-2': { type: 'stack', unit: '%', title: 'What a FICO score is built from', parts: [
      { label: 'Payment history', value: 35, color: G }, { label: 'Amounts owed', value: 30, color: Y }, { label: 'Length of history', value: 15, color: B },
      { label: 'New credit', value: 10, color: M }, { label: 'Credit mix', value: 10, color: R }] },
    '3-3': { type: 'bars', title: 'What the Payday loan card costs to cover $300', bars: [
      { label: 'Payday loan, rolled over once', value: 150, color: R }, { label: 'Payday loan', value: 75, color: Y }, { label: 'Emergency fund', value: 0, color: G }] },
    '4-2': { type: 'bars', title: 'The Sprained ankle card’s bill', bars: [
      { label: 'ER, no health plan', value: 2000, color: R }, { label: 'ER, with a plan', value: 800, color: Y },
      { label: 'Urgent care, no plan', value: 400, color: M }, { label: 'Urgent care, with a plan', value: 200, color: G }] },
    '5-1': { type: 'bars', title: '$50 a month at 7%, at age 65', note: 'Darker part: what you put in. The rest is growth.', bars: [
      { label: 'Start at 25', value: 131000, inner: 24000, color: G }, { label: 'Start at 35', value: 61000, inner: 18000, color: Y }] },
    '5-2': { type: 'bars', title: '$10,000 after 30 years at 7%', note: 'Same stocks. The fee took about $18,000.', bars: [
      { label: '0.05% fee', value: 75000, inner: 10000, color: G }, { label: '1% fee', value: 57000, inner: 10000, color: R }] },
    '5-3': { type: 'stack', unit: '%', title: 'Years since 1928 with an S&P 500 drop of 10% or more at some point', note: 'Most of those years still ended higher than they started.', parts: [
      { label: 'Had a 10% drop', value: 62, color: R }, { label: 'No 10% drop', value: 38, color: G }] }
  };
  // The printed card each worked example is about (answer half hidden where the card has one).
  const cards = { '1-1': 'CAR-6', '1-2': 'top/EV-E8', '1-3': 'top/EV-E5', '2-1': 'top/EV-S1', '2-2': 'top/EV-G5', '2-3': 'top/EV-S6',
    '3-1': 'top/EV-C4', '3-2': 'top/EV-C7', '3-3': 'top/EV-C3', '4-1': 'top/EV-P1', '4-2': 'top/EV-P6', '4-3': 'top/EV-P5',
    '5-1': 'top/EV-G2', '5-2': 'top/EV-G7', '5-3': 'EV-M11' };
  chapters.forEach((c) => c.lessons.forEach((l, i) => { const k = c.n + '-' + (i + 1); if (charts[k]) l.chart = charts[k]; if (cards[k]) l.card = cards[k]; }));
  const api = { chapters };
  if (typeof module !== 'undefined') module.exports = api;
  else root.CubLessons = api;
})(this);
