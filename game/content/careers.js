// CubLife careers (GDD section 6). Gross pay is computed from the rate; take-home is computed by the engine
// from 2026 federal brackets, 7.65% FICA and no Texas income tax.
(function (root) {
  const careers = [
    {
      id: 'barista', title: 'Barista', hourly: 13.5, hours: 37,
      loan: 0, loanPay: 0, cash: 800,
      desc: 'Pull shots and run the register at a busy coffee shop.',
      why: 'Lower pay but no student debt. Every dollar you save counts double here.',
      quirk: 'Tips: some months bring +$40 to +$120 extra.',
      tips: true, extraCard: 'tips'
    },
    {
      id: 'retail', title: 'Retail sales associate', hourly: 15, hours: 40,
      loan: 0, loanPay: 0, cash: 900,
      desc: 'Help customers and stock shelves at a department store.',
      why: 'Steady hourly pay and no loans. Your budget decides how far it goes.',
      quirk: 'Big commission weeks can show up.',
      extraCard: 'tips'
    },
    {
      id: 'electrician', title: 'Electrician apprentice', hourly: 20, hours: 40,
      loan: 0, loanPay: 0, cash: 1000,
      desc: 'Learn the trade on job sites while you earn.',
      why: 'Trades pay you to learn, with no student loans. A raise comes in month 7.',
      quirk: 'Raise at month 7 (+$1/hr).',
      raiseMonth: 7
    },
    {
      id: 'medical', title: 'Medical assistant', hourly: 19, hours: 40,
      loan: 6000, loanPay: 68, cash: 1000,
      desc: 'Check in patients and assist doctors at a clinic.',
      why: 'A short certificate means a small loan. Paying it off early is within reach.',
      quirk: 'Certificate debt only.'
    },
    {
      id: 'teacher', title: 'Elementary teacher', salary: 62000,
      loan: 28000, loanPay: 318, cash: 1200,
      desc: 'Teach a class of 3rd graders at a public school.',
      why: 'A solid salary with real loans. A plan for both is what wins here.',
      quirk: 'Salary spread over 12 months.'
    },
    {
      id: 'hygienist', title: 'Dental hygienist', salary: 86000,
      loan: 18000, loanPay: 204, cash: 1500,
      desc: 'Clean teeth and teach patients about oral health.',
      why: 'High pay and moderate loans. Lifestyle creep is your biggest risk.',
      quirk: 'High pay for a 2-year degree.'
    },
    {
      id: 'nurse', title: 'Registered nurse', salary: 76000,
      loan: 30000, loanPay: 341, cash: 1500,
      desc: 'Care for patients on a hospital floor, 12-hour shifts.',
      why: 'Nurses earn a lot but start with big loans. Paying them down early saves thousands in interest.',
      quirk: 'Possible signing bonus.',
      extraCard: 'bonus'
    },
    {
      id: 'developer', title: 'Junior software developer', salary: 92000,
      loan: 38000, loanPay: 431, cash: 2000,
      desc: 'Write and test code for a software company.',
      why: 'Top pay and the biggest loans. Big income only builds wealth if you keep some.',
      quirk: 'Possible signing bonus.',
      extraCard: 'bonus'
    }
  ];
  if (typeof module !== 'undefined') module.exports = careers;
  else (root.CubContent = root.CubContent || {}).careers = careers;
})(this);
