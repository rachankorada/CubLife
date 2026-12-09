// CubLife Pocket Edition: plain-language explanations for the online table.
// The printed cards keep their short wording (catalog.js stays verbatim). This file adds the longer,
// full-sentence explanations the screen has room for: what each home and career is really like, what each
// kind of card is about, and why the winning answer on every life event is the smart move.
// Loaded only by play.html. Dollar figures that depend on a player are filled in by ui.js, not written here.
(function (root) {
  'use strict';

  // What living there is like, and the money trade-off in words. The numbers are shown next to this.
  const homes = {
    'HOME-1': {
      life: 'You stay in your family’s home and pay them a small amount of rent each month. There is no power or water bill to worry about because that is already covered, and you do not have to pay anything to move in.',
      trade: 'This is by far the cheapest way to live, which leaves a lot of your paycheck free for saving and paying off debt. The catch is that you are living by someone else’s rules and have less privacy, so you start the game a little less happy, at wellbeing 4. Your car gas is a bit higher than in town because you still drive to work and everywhere else.'
    },
    'HOME-2': {
      life: 'You rent one bedroom inside someone else’s home or apartment. You have your own room, but you share the kitchen, the bathroom and the living space with people you probably did not know before you moved in.',
      trade: 'Rent is low and the bills are small, so this keeps most of your paycheck free. Sharing a kitchen with strangers is not always comfortable, though, so you start at wellbeing 4. Like most rentals, you pay a move-in cost up front equal to one month of rent, which covers the security deposit.'
    },
    'HOME-3': {
      life: 'You rent a room in a big house with several roommates. Everyone splits the rent and the bills, so each person’s share stays small, but the house is busy and there is always someone using the kitchen.',
      trade: 'Your rent is close to the price of renting a single room, but with more people the power and water bill and your gas to get around are a little higher. Living with a crowd means more noise and more dishes, so you start at wellbeing 4. Moving in costs one month of rent.'
    },
    'HOME-4': {
      life: 'You and a friend rent a two-bedroom apartment together and split everything down the middle. You each get your own bedroom, and you share the kitchen and living room with someone you actually like.',
      trade: 'This costs a little more than renting a room, but living with a friend makes home feel like home, so you start at wellbeing 5. It is a good middle ground: you still pay much less than living alone, and your commute is short. Moving in costs one month of rent.'
    },
    'HOME-5': {
      life: 'You rent a small studio apartment all to yourself. Your bed, kitchen and living space are all in one room, but nobody else lives there and you make all the rules.',
      trade: 'Having your own place feels great, so you start at wellbeing 5. Because you are not splitting anything, you pay the full rent and the full power and water bill yourself, which takes a much bigger bite out of every paycheck. Moving in costs one month of rent, so make sure you can cover it.'
    },
    'HOME-6': {
      life: 'You rent a place far outside of town where rent is lower. The apartment itself is fine, but you have a long drive to work, to the store and to see your friends every single day.',
      trade: 'The rent looks cheaper than a studio, but this home hides an expensive surprise: you spend about three times as much on car gas as people who live in town, and the power bill is high too. Once you add it all up, it can cost as much as living closer. All that driving wears you down, so you start at wellbeing 4.'
    },
    'HOME-7': {
      life: 'You rent a one-bedroom apartment by yourself, with a separate bedroom, a real kitchen and space to have friends over. It is comfortable and close to everything.',
      trade: 'This is a big step up in comfort, so you start at wellbeing 5, but it is also one of the most expensive homes on the table. Rent and power together take a large share of your pay, so on a lower-paying career it can push your bills over 40% of your take-home and cost you wellbeing every month. Moving in costs one month of rent.'
    },
    'HOME-8': {
      life: 'You rent an apartment in a fancy building with a pool, a gym and a doorman. Everything is new, and it is the nicest place you could live.',
      trade: 'It feels amazing, so you start at wellbeing 5, but it costs the most of any home, and the move-in cost is even higher than one month of rent. For most careers the rent alone will eat the money you could have saved or invested. Only pick this if your take-home pay is high enough that the bills still stay under 40% of it.'
    }
  };

  // One sentence or two about each job, on top of the numbers ui.js fills in.
  const careers = {
    'CAR-1': 'You make coffee and serve customers at a café. It is one of the lowest-paying jobs in the game, but you have no student loan and you start with a little cash saved up.',
    'CAR-2': 'You help take care of young children at a daycare center. The pay is on the lower side, but you have no student loan to pay back.',
    'CAR-3': 'You help pharmacists fill prescriptions and answer customers’ questions. You went through a short training program, so you have a small student loan payment every month.',
    'CAR-4': 'You install and repair electrical wiring in homes and businesses. You learned on the job as an apprentice, so you earn a solid paycheck and owe nothing for school.',
    'CAR-5': 'You drive a truck to deliver goods across the state. The pay is good, and you have a small loan left over from paying for trucking school.',
    'CAR-6': 'You teach a class of students at a public school. You earn a good salary, but you went to college for it, so a big student loan payment comes out every month.',
    'CAR-7': 'You care for patients at a hospital. Nurses are paid well, but nursing school was expensive, so you have the largest student loan payment in the game.',
    'CAR-8': 'You build apps and websites for a tech company. It is the highest-paying job in the game, and you still have a student loan from your computer science degree.'
  };

  // What each kind of life event is teaching, shown while players pick.
  const cats = {
    earn: 'Earn It cards are about the money coming in: your paycheck, raises, side jobs and taxes.',
    spend: 'Spend & Save cards are about everyday choices with your money, like shopping, saving first and handling surprise costs.',
    credit: 'Credit & Debt cards are about borrowing money, paying bills on time and keeping your credit score healthy.',
    protect: 'Protect It cards are about keeping your money safe from scams, accidents and big unexpected bills.',
    grow: 'Grow It cards are about making your money grow over time by investing and saving in the right places.'
  };

  // Why the winning answer is the smart move, and what the other choices would really cost. Shown after the reveal.
  const events = {
    E1: 'A paycheck is always smaller than your hourly pay times your hours, because taxes and other deductions come out before you ever see the money. Your pay stub lists every one of those deductions, so reading it answers the question in a minute. Quitting or confronting your boss would not change anything, because the money went to taxes, not to your boss.',
    E2: 'Overtime means any hours past 40 in a week, and the law says you get paid one and a half times your normal rate for them. Taking the extra hours is one of the fastest ways to earn more without changing jobs. Skipping it costs you nothing today but leaves money on the table, and saying yes and then not showing up could cost you the job.',
    E3: 'Most raises happen because someone asked for one, not because a boss noticed on their own. If you have done great work all year, asking politely and pointing to what you achieved is completely normal. Waiting quietly usually means nothing changes, and job hunting in secret skips the easiest option first.',
    E4: 'A tax refund is not free money from the government. It is your own money that was taken out of your paychecks during the year and given back because too much was withheld. Saving it builds your safety net. Blowing it on one weekend leaves you with nothing, and lending it to family can make it hard to get back.',
    E5: 'A raise of one dollar an hour sounds good, but a long commute costs real money in gas, car wear and time. Forty minutes each way can easily cost more than the extra dollar an hour earns you. Doing the math before you decide is the only way to know whether the new job actually pays more.',
    E6: 'Payroll mistakes happen more often than people think, and the fix is simple: tell your boss or the payroll office and show them your pay stub. Employers are required to pay you what you earned. Ranting online does not get your money back, and letting it slide means you just lose $80.',
    E7: 'Direct deposit sends your paycheck straight into your bank account for free, and the money is usually there on payday morning. Check-cashing stores take a fee every single time, and prepaid cards often charge fees to load, use or check your balance. Those small fees add up to hundreds of dollars a year.',
    E8: 'When you work for a delivery app, you are treated as your own business, which means nobody takes taxes out of your pay for you. You have to set money aside yourself so you can pay those taxes later. Spending all of it leaves you with a surprise tax bill, and not reporting it is illegal and can lead to penalties.',
    E9: 'A free class from your employer is a chance to learn a new skill without paying anything, and new skills are the most reliable way to earn a bigger paycheck later. Skipping it costs you that future raise. Paying for a different class means spending money on something you could have gotten for free.',
    S1: '“Pay yourself first” means moving money into savings the moment you get paid, before you spend anything else. If you wait to save whatever is left at the end of the month, there is almost never anything left. Skipping saving entirely means you have no cushion when something goes wrong.',
    S2: 'A countdown timer is designed to rush you into buying before you think. A sale only saves you money if you were already planning to buy that thing. Sleeping on it lets you decide calmly, and if you still want the shoes tomorrow, at least it is a real choice and not panic shopping.',
    S3: 'An emergency fund is money set aside for exactly this kind of surprise, so using it is the right call. Putting the repair on a credit card turns a one-time cost into debt that grows with interest. A cheap patch might break again soon, so you end up paying twice.',
    S4: 'Fun with friends matters, and it belongs in your budget. Suggesting a cheaper day trip lets you spend time together without going into debt. Putting the whole trip on a credit card means paying for it, plus interest, for months after the trip is over, and staying home alone costs you wellbeing.',
    S5: 'Companies release new phones every year, and they are designed to make your current phone feel old even when it works perfectly. Keeping a phone that works saves you hundreds of dollars. Wanting something is not the same as needing it, and that difference is where a lot of money is saved.',
    S6: 'Stores put tempting snacks and deals everywhere, and shopping hungry makes you grab far more than you planned. A shopping list keeps you focused on what you actually need. Takeout usually costs much more than cooking the same meal at home.',
    S7: 'Small monthly charges are easy to forget because each one seems cheap, but four streaming apps can cost more than a hundred dollars every few months. Keeping the one you watch most and cancelling the rest saves real money every month. You can always switch which one you keep later.',
    S8: 'Splitting gift money between saving and spending is a healthy balance. You still get to enjoy part of it right away, and the rest grows your savings. Spending it all leaves nothing for later, and lending it to a friend means you might never see it again.',
    S9: 'You do not need a job to start saving. Putting aside part of every birthday gift or every bit of money you earn builds the habit early, and the habit matters more than the amount. Borrowing money to start saving makes no sense, because you would owe more than you saved.',
    C1: 'Store credit cards offer a discount today to get you to sign up, but they usually charge around 30% interest on anything you do not pay off right away. Opening a card you never use can also hurt your credit score. Paying with cash or a debit card avoids all of that.',
    C2: '“Buy now, pay later” plans make an expensive item feel cheap by splitting it into small payments. It is still debt, and it is easy to sign up for several of these at once and lose track. Missing a payment brings late fees. Saving up and buying it when you have the money costs nothing extra.',
    C3: 'A payday loan gives you money fast but charges a huge fee, so you pay back much more than you borrowed. In this case you would owe $75 extra just for borrowing $300 for a short time. Using your emergency fund costs you nothing, and that is exactly what the fund is for.',
    C4: 'If you pay your full credit card bill every month, you never pay any interest at all. Paying only the minimum leaves the rest to grow with interest, and paying late adds a fee and lowers your credit score. Paying it all on time is how you use a credit card safely.',
    C5: 'Paying bills on time is the single biggest part of your credit score. Autopay pays each bill automatically on its due date, so you never forget. A late or skipped payment can stay on your credit report for years and make loans and apartments harder to get.',
    C6: 'Co-signing means promising the lender that you will pay the loan if your friend does not. If they miss payments, the lender can come after you, and it hurts your credit score too. Saying no kindly protects both your money and your friendship.',
    C7: 'A higher limit does not mean you should spend more. Your credit score looks at how much of your limit you are using, and keeping it under about one third shows lenders you are responsible. Closing the card can actually lower your score, and buying a TV on it just adds debt.',
    C8: 'If your account does not have enough money, the bank may cover the bill and charge you an overdraft fee, often around $35, for being just $20 short. Moving money over from savings avoids the fee completely. Paying the bill late would hurt your credit score instead.',
    C9: 'You can check your credit report for free once a year, and checking it yourself never lowers your score. It helps you spot mistakes or someone using your name. Paying a website to do it wastes money, and never looking means you might not notice a problem until it is too late.',
    P1: 'Scammers send texts that look like they come from your bank to trick you into typing your password on a fake website. Real banks never ask you to log in through a link in a text. If you are worried, call the number on the back of your card or open the bank’s app yourself.',
    P2: 'Renter’s insurance costs only a few dollars a month and pays to replace your things if they are stolen or destroyed in a fire or flood. Your landlord’s insurance covers the building, not your stuff. Without it, replacing everything you own could cost thousands of dollars.',
    P3: 'Most new electronics already come with a free warranty from the company that made them, usually for a year. The extra store warranty often costs a large part of what the item is worth and rarely gets used. Putting it on a store card just adds interest on top.',
    P4: 'In Texas, and in almost every state, it is illegal to drive without car insurance. Basic coverage protects you if you cause a crash, which can easily cost thousands of dollars in repairs and medical bills. Borrowing a friend’s car does not solve the problem and puts their insurance at risk.',
    P5: 'If you use the same password everywhere and one website gets hacked, criminals can get into all of your accounts at once. Using a different password for each account, ideally with a password manager, keeps one leak from becoming a disaster. Writing it in your phone’s notes is not safe either.',
    P6: 'Urgent care clinics treat injuries like sprains, cuts and fevers for a fraction of what an emergency room charges. The ER is for life-threatening emergencies. Skipping the doctor can make an injury worse and more expensive later. Having health insurance lowers the price either way.',
    P7: 'Health insurance through your job is one of the most valuable benefits you can get. A single trip to the emergency room can cost thousands of dollars without it. Feeling fine today does not mean nothing will happen this year, and signing up “next year” leaves you unprotected until then.',
    P8: 'Real prizes never ask you to pay a fee before you receive them. Anyone who calls saying you won money but need to pay first is running a scam. Hanging up is the right move, and you should never give your bank account number to someone who called you.',
    P9: 'Fixing a cracked screen usually costs a small fraction of a new phone, and the phone works just as well afterward. Buying a new phone spends hundreds of dollars you did not need to spend. Putting a new phone on credit is even worse, because you pay interest on top of the full price.',
    G1: 'An employer match means your job adds money to your retirement account when you save, up to a limit. Saving the full $80 gets you the full $80 match, which is an instant 100% return. Saving less leaves free money behind, and saving nothing gets you nothing.',
    G2: 'Investing early gives your money more time to grow, and the growth itself starts earning growth. That snowball effect is called compound interest. Waiting ten years means losing ten years of growth that you can never get back, even if you invest more later.',
    G3: 'Putting all your money into one company is risky, because if that company does badly you can lose most of it. A fund holds hundreds of companies at once, so one bad company barely hurts you. Borrowing money to buy a stock means you could lose money you do not even have.',
    G4: 'Videos that promise a coin will triple are usually hype, and some are scams run by the people selling the coin. Prices like that can crash just as fast as they rise. If something sounds too good to be true, it almost always is, so keeping your money is the smart choice.',
    G5: 'Banks pay you interest for keeping your savings with them, and some pay far more than others. Moving your savings to a bank that pays 4% instead of 0% earns you money every month for doing nothing. Cash kept at home earns nothing and can be lost or stolen.',
    G6: 'Setting up an automatic transfer into investing means it happens every month without you having to remember or decide. That steady habit is what builds wealth over time. “When I remember” usually turns into never, and skipping a whole year gives up a year of growth.',
    G7: 'Investment funds charge a yearly fee, and when two funds hold the same things, the cheaper one leaves more money for you. A difference that looks tiny each year adds up to a lot over decades. Advertising or what a friend picked does not make a fund better.',
    G8: 'An emergency fund is money you can reach quickly when something goes wrong, like a car repair or a lost job. Building it first means you will not have to sell your investments or borrow when trouble comes. Once your safety net is full, investing the extra makes much more sense.'
  };

  const dip = 'Investment prices go up and down, and a dip like this one is normal. If you sell now, you turn a temporary drop into a permanent loss. If you hold, your investments are still there when the market recovers, which in real life it always has over time. Moving the money to Saved is safe, but it gives up the growth to come.';

  const api = { homes, careers, cats, events, dip };
  if (typeof module !== 'undefined') module.exports = api;
  else root.CubExplain = api;
})(this);
