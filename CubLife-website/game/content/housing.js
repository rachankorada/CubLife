// CubLife housing and fixed bills (GDD section 7).
(function (root) {
  const housing = {
    options: [
      { id: 'roommates', title: 'Roommates', sub: 'Share a 2-bedroom', rent: 650, utilities: 80, wb: 60, wbMonth: -2,
        blurb: 'Cheapest by far. Less privacy costs a little Wellbeing each month.' },
      { id: 'studio', title: 'Studio apartment', sub: 'Your own small place', rent: 1100, utilities: 120, wb: 70, wbMonth: 0,
        blurb: 'Your own space at a middle price.' },
      { id: 'onebed', title: 'One-bedroom', sub: 'Room to spread out', rent: 1400, utilities: 150, wb: 80, wbMonth: 2,
        blurb: 'The most comfortable, and the most expensive.' }
    ],
    // Bills every player pays (rent and utilities come from the housing choice).
    bills: [
      { id: 'phone', label: 'Phone', amount: 45, tag: 'need' },
      { id: 'food', label: 'Groceries and food', amount: 300, tag: 'need' },
      { id: 'transport', label: 'Transportation', amount: 250, tag: 'need' }
    ]
  };
  if (typeof module !== 'undefined') module.exports = housing;
  else (root.CubContent = root.CubContent || {}).housing = housing;
})(this);
