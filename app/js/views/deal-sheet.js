// One deal's full record: prices, verdict and how it was reached, and every price point with its source link.

import { compareTo } from '../compare.js';
import { checkedLabel, dayLabel, escapeHtml, money, percentOff } from '../format.js';
import { priceSparkline } from '../sparkline.js';
import { VERDICTS, earlierPrices } from '../verdict.js';

const HOW_READ = {
  'variant id': "the page's own offer data for this exact option",
  sku: "the page's own offer data, matched by SKU",
  'single price': 'the one price the page states for every option',
  'displayed price': 'the price the page displays for this option',
};

// What a shopper needs to know to get this price.
function termsOf(deal, verdict) {
  const terms = ['No coupon code: the sale price is already the price on the product page.'];
  if (deal.variant) terms.push(`Checked for the option "${escapeHtml(deal.variant)}"; other colors or sizes can cost more.`);
  if (/last call|final sale/i.test(deal.name)) terms.push('Marked as a last-call or final-sale item by the store: check its return terms.');
  if (verdict.lastYear) {
    const then = verdict.lastYear.price;
    terms.push(`Black Friday week 2025 (${dayLabel(verdict.lastYear.date)}): ${money(then)} on this page, ${deal.sale < then * 0.995 ? `so this year is ${money(then - deal.sale)} cheaper` : deal.sale > then * 1.005 ? `so last year was ${money(deal.sale - then)} cheaper` : 'the same as this year'}.`);
  }
  return terms;
}

function historyRows(deal) {
  const earlier = new Set(earlierPrices(deal));
  const rows = deal.history.map((point) => `<tr>
      <td>${dayLabel(point.date)}</td>
      <td class="num">${money(point.price)}</td>
      <td class="num">${point.price > deal.sale ? `${percentOff(deal.sale, point.price)}% above today` : point.price < deal.sale ? 'cheaper than today' : 'same as today'}</td>
      <td><a href="${escapeHtml(point.url)}" target="_blank" rel="noopener noreferrer">Wayback Machine capture ↗</a>${earlier.has(point) ? '' : ' <i>(this sale)</i>'}</td>
    </tr>`);
  rows.push(`<tr class="row-today">
      <td>${dayLabel(deal.checked)}</td>
      <td class="num">${money(deal.sale)}</td>
      <td class="num">today's price</td>
      <td><a href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(deal.host)} product page ↗</a>, read ${checkedLabel(deal.checked)}</td>
    </tr>`);
  return rows.join('');
}

// The same product at the other stores it was read at, cheapest first, beside this deal's own store.
function elsewhereTable(deal) {
  const others = [...(deal.elsewhere || [])].sort((a, b) => a.price - b.price);
  if (!others.length) return '';
  const words = { cheaper: 'cheaper than this deal', dearer: 'dearer than this deal', same: 'same price' };
  const rows = others.map((other) => `<tr class="other-${compareTo(deal, other)}">
      <td><b>${escapeHtml(other.store)}</b></td>
      <td class="num">${money(other.price)}</td>
      <td>${words[compareTo(deal, other)]}</td>
      <td><a href="${escapeHtml(other.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(other.listing)} ↗</a></td>
      <td>${checkedLabel(other.checked)}</td>
    </tr>`).join('');
  return `<h3>Same product at other stores</h3>
    <div class="table-wrap"><table class="record">
      <thead><tr><th>Store</th><th class="num">Price</th><th>Against ${escapeHtml(deal.store)}'s ${money(deal.sale)}</th><th>Listing read</th><th>Checked</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
}

function siblingLinks(deal, judged) {
  const others = judged.filter((item) => item.deal.store === deal.store && item.deal.id !== deal.id).slice(0, 5);
  if (!others.length) return '';
  return `<h3>More from ${escapeHtml(deal.store)}</h3><ul class="siblings">${others.map(({ deal: other, verdict }) =>
    `<li><a href="#/deal/${encodeURIComponent(other.id)}">${escapeHtml(other.name)}</a> <span class="num">${money(other.sale)}</span> <span class="stamp stamp-${verdict.key} stamp-small">${VERDICTS[verdict.key].label}</span></li>`).join('')}</ul>`;
}

export function renderDealSheet(item, judged) {
  const sheet = document.getElementById('deal-sheet');
  if (!item) {
    sheet.innerHTML = '<p class="ledger-empty">That deal is not on the ledger. <a href="#/">Back to all deals</a></p>';
    return;
  }
  const { deal, verdict } = item;
  const store = escapeHtml(deal.store);
  sheet.innerHTML = `
    <a class="back" href="#/" id="back-to-ledger">← All deals</a>
    <div class="sheet-head">
      <div>
        <p class="deal-meta"><b>${store}</b> · ${escapeHtml(deal.cat)}${deal.variant ? ` · ${escapeHtml(deal.variant)}` : ''}</p>
        <h2>${escapeHtml(deal.name)}</h2>
        <div class="deal-price sheet-price">
          <span class="price-now">${money(deal.sale)}</span>
          <span class="price-was"><s>${money(deal.usual)}</s> usual at ${store}</span>
          <span class="price-cut">−${verdict.storeCut}%</span>
          <span class="price-save">save ${money(deal.usual - deal.sale)}</span>
        </div>
        <a class="go go-big" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener noreferrer">See it at ${store} ↗</a>
        <p class="checked">Price checked ${checkedLabel(deal.checked)} on the ${escapeHtml(deal.host)} product page${deal.variant ? `, option "${escapeHtml(deal.variant)}"` : ''} (${HOW_READ[deal.how] || 'product page'}).</p>
        <ul class="terms">${termsOf(deal, verdict).map((term) => `<li>${term}</li>`).join('')}</ul>
      </div>
      <aside class="sheet-verdict verdict-${verdict.key}">
        <span class="stamp stamp-${verdict.key}">${VERDICTS[verdict.key].label}</span>
        ${verdict.wasInflated ? '<span class="flag-inflated">"Was" inflated</span>' : ''}
        <p class="verdict-blurb">${VERDICTS[verdict.key].blurb}.</p>
        <p>${escapeHtml(verdict.evidence)}</p>
        ${verdict.realCut === null ? '' : `<p class="real-cut">Real cut against its typical ${money(verdict.typical)}: <b>${verdict.realCut > 0 ? `−${verdict.realCut}%` : 'none'}</b> <span>(the tag says −${verdict.storeCut}%)</span></p>`}
        ${priceSparkline(deal, 300, 70)}
      </aside>
    </div>
    <h3>Price record</h3>
    <div class="table-wrap"><table class="record">
      <thead><tr><th>Date</th><th class="num">Price at ${store}</th><th class="num">Against today</th><th>Where it was read</th></tr></thead>
      <tbody>${historyRows(deal)}</tbody>
    </table></div>
    ${elsewhereTable(deal)}
    ${siblingLinks(deal, judged)}`;
}
