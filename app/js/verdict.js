// The "is it really a deal?" signal. A store's crossed-out price is only its own claim, so each deal is judged
// against what the same store's product page actually charged earlier: the archived prices in deal.history
// (Wayback Machine captures of that page). Captures from the last days before the check belong to this sale and
// are not counted as earlier evidence.

import { bestElsewhere } from './compare.js';
import { dayLabel, money, monthLabel, percentOff, plural } from './format.js';

const SALE_WINDOW_DAYS = 10;
const DAY_MS = 86400000;

export const VERDICTS = {
  low: { label: 'True low', blurb: 'Below every earlier price we could find at this store' },
  good: { label: 'Good price', blurb: 'Well under its typical price, though it has been this low before' },
  routine: { label: 'Routine sale', blurb: 'The store charged this price, or less, on many earlier days' },
  flat: { label: 'No real cut', blurb: 'About what the store usually charges, whatever the tag says' },
  unproven: { label: 'Unproven', blurb: 'Too little price history to judge the crossed-out price' },
};

export const VERDICT_ORDER = ['low', 'good', 'routine', 'flat', 'unproven'];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// The archived prices from before this sale began.
export function earlierPrices(deal) {
  const cutoff = Date.parse(deal.checked) - SALE_WINDOW_DAYS * DAY_MS;
  return deal.history.filter((point) => Date.parse(point.date) < cutoff);
}

// What the same page charged over last year's Black Friday week (Nov 21 to Dec 2, 2025), if a capture exists.
export function lastBlackFriday(deal) {
  const inWeek = deal.history.filter((point) => point.date >= '2025-11-21' && point.date <= '2025-12-02');
  return inWeek.length ? inWeek.reduce((best, point) => (point.price < best.price ? point : best)) : null;
}

export function judgeDeal(deal) {
  const earlier = earlierPrices(deal);
  const storeCut = percentOff(deal.sale, deal.usual);
  const lastYear = lastBlackFriday(deal);
  const rival = bestElsewhere(deal);
  const undercut = rival && rival.standing === 'cheaper' ? Math.round((1 - rival.price / deal.sale) * 100) : 0;
  if (earlier.length < 2) {
    return {
      key: 'unproven',
      storeCut,
      realCut: null,
      wasInflated: false,
      lastYear,
      evidence: earlier.length
        ? `Only 1 archived price (${money(earlier[0].price)} on ${dayLabel(earlier[0].date)}); the ${money(deal.usual)} "was" price is the store's own claim.`
        : `No archived price for this page; the ${money(deal.usual)} "was" price is the store's own claim.`,
      // Without a price record the tag's discount counts for little; a lower price elsewhere still counts against.
      score: storeCut * 0.35 - undercut * 2 + (rival && !undercut ? 6 : 0),
    };
  }

  const prices = earlier.map((point) => point.price);
  const lowest = earlier.reduce((best, point) => (point.price < best.price ? point : best));
  const highest = Math.max(...prices);
  const typical = median(prices);
  const seenAtOrBelow = earlier.filter((point) => point.price <= deal.sale * 1.005).length;
  const realCut = percentOff(deal.sale, typical);
  const wasInflated = highest < deal.usual * 0.97;
  const span = `${plural(earlier.length, 'archived price')} since ${monthLabel(earlier[0].date)}`;

  let key;
  let evidence;
  if (deal.sale < lowest.price * 0.995) {
    key = 'low';
    evidence = `Lowest of ${span}. Previous low: ${money(lowest.price)} on ${dayLabel(lowest.date)}.`;
  } else if (seenAtOrBelow / earlier.length >= 0.4) {
    key = 'routine';
    evidence = `${seenAtOrBelow} of ${span} were already ${money(deal.sale)} or less.`;
  } else if (realCut >= 5) {
    key = 'good';
    evidence = `${realCut}% under its typical ${money(typical)} (${span}), but it was ${money(lowest.price)} on ${dayLabel(lowest.date)}.`;
  } else {
    key = 'flat';
    evidence = `Typically ${money(typical)} across ${span}; it was ${money(lowest.price)} on ${dayLabel(lowest.date)}.`;
  }
  if (wasInflated) {
    evidence += ` The ${money(deal.usual)} "was" price never shows up: the highest was ${money(highest)}.`;
  }

  // A lower price for the same product at another store counts against the deal, whatever its own history says.
  if (undercut) evidence = `Cheaper at ${rival.store} right now: ${money(rival.price)}. ${evidence}`;
  // The score behind "best deals first": the real cut, moved by the verdict and by how well the price is backed up.
  let score = realCut + { low: 12, good: 4, routine: -15, flat: -25 }[key] - undercut * 2;
  if (rival && !undercut) score += 6; // another store was checked and does not beat it
  if (lastYear && deal.sale < lastYear.price * 0.995) score += 6; // cheaper than last Black Friday
  if (earlier.length >= 6) score += 3; // a long price record
  return { key, storeCut, realCut, wasInflated, lastYear, typical, lowest, highest, earlierCount: earlier.length, evidence, score };
}
