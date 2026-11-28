// The same product at another store. A deal may carry `elsewhere`: prices read on other stores' own product pages
// for the same product (each with its listing title, link and check time). This module says how they compare.

import { money } from './format.js';

const SAME_WITHIN = 0.005;

// 'cheaper' when the other store undercuts this deal, 'dearer' when it charges more, 'same' within half a percent.
export function compareTo(deal, other) {
  if (other.price < deal.sale * (1 - SAME_WITHIN)) return 'cheaper';
  if (other.price > deal.sale * (1 + SAME_WITHIN)) return 'dearer';
  return 'same';
}

// The best price found for the product across the deal's own store and the others checked.
export function bestElsewhere(deal) {
  const others = deal.elsewhere || [];
  if (!others.length) return null;
  const cheapest = others.reduce((best, other) => (other.price < best.price ? other : best));
  return { ...cheapest, standing: compareTo(deal, cheapest) };
}

export function compareLabel(deal, other) {
  const standing = compareTo(deal, other);
  if (standing === 'same') return `Same price at ${other.store}`;
  const gap = money(Math.abs(other.price - deal.sale));
  return standing === 'cheaper' ? `${gap} cheaper at ${other.store}: ${money(other.price)}` : `${other.store} charges ${money(other.price)}`;
}
