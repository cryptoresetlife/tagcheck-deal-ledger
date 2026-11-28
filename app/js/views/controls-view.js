// The filter bar: fills the store and sort pickers and draws the category, discount and verdict chips with the
// number of deals each would show given the other filters.

import { escapeHtml } from '../format.js';
import { DISCOUNT_STEPS, SORTS, countBy, filterDeals } from '../query.js';
import { VERDICTS, VERDICT_ORDER } from '../verdict.js';

function chip(group, value, label, count, active, extraClass = '') {
  return `<button type="button" class="chip ${extraClass}${active ? ' is-on' : ''}" data-filter="${group}" data-value="${escapeHtml(value)}" aria-pressed="${active}"${count === 0 && !active ? ' disabled' : ''}>${escapeHtml(label)}<span class="chip-count">${count}</span></button>`;
}

function fillSelect(select, options, selected) {
  select.innerHTML = options.map(([value, label]) => `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`).join('');
}

export function renderControls(judged, query) {
  const byCategory = countBy(filterDeals(judged, query, 'cat'), (item) => item.deal.cat);
  const categories = [...countBy(judged, (item) => item.deal.cat).keys()].sort();
  document.getElementById('category-filter').innerHTML =
    '<span class="chip-label">Category</span>' +
    chip('cat', '', 'All', [...byCategory.values()].reduce((sum, n) => sum + n, 0), !query.cat) +
    categories.map((name) => chip('cat', name, name, byCategory.get(name) || 0, query.cat === name)).join('');

  const forDiscount = filterDeals(judged, query, 'min');
  document.getElementById('discount-filter').innerHTML =
    '<span class="chip-label">Discount</span>' +
    DISCOUNT_STEPS.map((step) => chip('min', String(step || ''), step ? `${step}%+ off` : 'Any', forDiscount.filter((item) => item.verdict.storeCut >= step).length, query.min === step)).join('');

  const byVerdict = countBy(filterDeals(judged, query, 'verdict'), (item) => item.verdict.key);
  document.getElementById('verdict-filter').innerHTML =
    '<span class="chip-label">Really a deal?</span>' +
    chip('verdict', '', 'Any', [...byVerdict.values()].reduce((sum, n) => sum + n, 0), !query.verdict) +
    VERDICT_ORDER.map((key) => chip('verdict', key, VERDICTS[key].label, byVerdict.get(key) || 0, query.verdict === key, `chip-${key}`)).join('');

  const byStore = countBy(filterDeals(judged, query, 'store'), (item) => item.deal.store);
  const stores = [...countBy(judged, (item) => item.deal.store).keys()].sort((a, b) => a.localeCompare(b));
  fillSelect(document.getElementById('store-filter'), [['', `All ${stores.length} stores`], ...stores.map((name) => [name, `${name} (${byStore.get(name) || 0})`])], query.store);
  fillSelect(document.getElementById('sort-order'), Object.entries(SORTS), query.sort);

  const searchBox = document.getElementById('search-box');
  if (searchBox.value !== query.q && document.activeElement !== searchBox) searchBox.value = query.q;
}

// Calls onChange(patch) whenever the shopper edits the search box, a picker or a chip.
export function wireControls(onChange) {
  const form = document.getElementById('deal-controls');
  form.addEventListener('submit', (event) => event.preventDefault());
  document.getElementById('search-box').addEventListener('input', (event) => onChange({ q: event.target.value }));
  document.getElementById('store-filter').addEventListener('change', (event) => onChange({ store: event.target.value }));
  document.getElementById('sort-order').addEventListener('change', (event) => onChange({ sort: event.target.value }));
  form.addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    const key = button.dataset.filter;
    onChange({ [key]: key === 'min' ? Number(button.dataset.value) || 0 : button.dataset.value });
  });
}
