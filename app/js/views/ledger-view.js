// The deal ledger: one row per deal with its verdict stamp, product, store, prices, evidence, check time and
// store link. Rows become stacked cards on a phone (see css/ledger.css).

import { bestElsewhere, compareLabel } from '../compare.js';
import { checkedLabel, escapeHtml, money, plural } from '../format.js';
import { SORT_NOTES } from '../query.js';
import { priceSparkline } from '../sparkline.js';
import { VERDICTS } from '../verdict.js';

// "Black Friday 2025: $359.10", when the archive holds that week's price for this product.
function lastYearNote(deal, verdict) {
  if (!verdict.lastYear) return '';
  const then = verdict.lastYear.price;
  const tone = deal.sale < then * 0.995 ? 'beats' : deal.sale > then * 1.005 ? 'worse' : 'same';
  return `<span class="price-lastyear is-${tone}" title="Price on this page during Black Friday week 2025">BF 2025: ${money(then)}</span>`;
}

// "Same price at Amazon" / "$20 cheaper at Amazon: $149.99", when the product was also read at another store.
function elsewhereNote(deal) {
  const rival = bestElsewhere(deal);
  if (!rival) return '';
  return `<a class="elsewhere is-${rival.standing}" href="${escapeHtml(rival.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(rival.store)}: ${money(rival.price)}, checked ${checkedLabel(rival.checked)}">${escapeHtml(compareLabel(deal, rival))}</a>`;
}

function dealRow({ deal, verdict }) {
  const name = escapeHtml(deal.name);
  const store = escapeHtml(deal.store);
  return `<article class="deal deal-${verdict.key}">
    <div class="deal-stamp"><span class="stamp stamp-${verdict.key}">${VERDICTS[verdict.key].label}</span>${verdict.wasInflated ? '<span class="flag-inflated" title="The crossed-out price never appears in the archive">"Was" inflated</span>' : ''}</div>
    <div class="deal-what">
      <h3><a href="#/deal/${encodeURIComponent(deal.id)}">${name}</a></h3>
      <p class="deal-meta"><b>${store}</b> · ${escapeHtml(deal.cat)}${deal.variant ? ` · ${escapeHtml(deal.variant)}` : ''}</p>
    </div>
    <div class="deal-price">
      <span class="price-now">${money(deal.sale)}</span>
      <span class="price-was"><s>${money(deal.usual)}</s> usual</span>
      <span class="price-cut">−${verdict.storeCut}%</span>
      ${lastYearNote(deal, verdict)}
    </div>
    <div class="deal-proof">
      <div class="proof-chart">${priceSparkline(deal)}${elsewhereNote(deal)}</div>
      <p class="proof-text">${escapeHtml(verdict.evidence)}</p>
    </div>
    <div class="deal-act">
      <a class="go" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">See at ${store} ↗</a>
      <span class="checked">Checked ${checkedLabel(deal.checked)}<br>on ${escapeHtml(deal.host)}</span>
    </div>
  </article>`;
}

export function renderLedger(shown, total, query) {
  const line = document.getElementById('result-line');
  const filtered = shown.length !== total;
  line.innerHTML = `<b>${plural(shown.length, 'deal')}</b>${filtered ? ` of ${total}` : ''} · ${SORT_NOTES[query.sort]}${filtered ? ' · <a href="#/" id="clear-filters">clear filters</a>' : ''}`;
  const ledger = document.getElementById('deal-ledger');
  ledger.innerHTML = shown.length
    ? shown.map(dealRow).join('')
    : '<p class="ledger-empty">No deal matches those filters. <a href="#/">Show every deal</a></p>';
}
