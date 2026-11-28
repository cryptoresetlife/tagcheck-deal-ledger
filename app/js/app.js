// Tagcheck's entry point: judges every deal once, then keeps the page in step with the address bar's hash,
// showing either the filtered ledger or one deal's record.

import { checkedLabel, plural } from './format.js';
import { EMPTY_QUERY, filterDeals, parseHash, sortDeals, toHash } from './query.js';
import { judgeDeal } from './verdict.js';
import { renderControls, wireControls } from './views/controls-view.js';
import { renderLedger } from './views/ledger-view.js';

// The deal data is the site's heaviest file, so it is fetched once the page's shell is in place; the record view
// of a single deal is fetched the first time a deal is opened.
const { CHECK_RUN, loadDeals } = await import('./deal-model.js');
const DEALS = loadDeals();
const judged = DEALS.map((deal) => ({ deal, verdict: judgeDeal(deal) }));
let query = { ...EMPTY_QUERY };

function showSiteStats() {
  const stores = new Set(DEALS.map((deal) => deal.store)).size;
  const archived = DEALS.reduce((sum, deal) => sum + deal.history.length, 0);
  document.getElementById('site-stats').innerHTML =
    `<b>${plural(DEALS.length, 'deal')}</b> · <b>${plural(stores, 'store')}</b> · all read ${checkedLabel(CHECK_RUN.finished)}`;
  document.getElementById('data-note').textContent =
    `This ledger: ${plural(DEALS.length, 'deal')} and ${plural(archived, 'archived price')}, read between ${checkedLabel(CHECK_RUN.started)} and ${checkedLabel(CHECK_RUN.finished)}; ` +
    `${CHECK_RUN.dropped} picked deals were left out because the store page did not confirm the price. Prices change: the store's page is the final word.`;
}

async function showRoute() {
  const route = parseHash(location.hash);
  const onDeal = Boolean(route.dealId);
  const sheet = onDeal ? await import('./views/deal-sheet.js') : null;
  document.getElementById('deal-controls').hidden = onDeal;
  document.getElementById('result-line').hidden = onDeal;
  document.getElementById('deal-ledger').hidden = onDeal;
  document.getElementById('deal-sheet').hidden = !onDeal;
  if (onDeal) {
    sheet.renderDealSheet(judged.find((item) => item.deal.id === route.dealId), judged);
    window.scrollTo(0, 0);
    return;
  }
  query = route.query || { ...EMPTY_QUERY };
  renderControls(judged, query);
  renderLedger(sortDeals(filterDeals(judged, query), query.sort), judged.length, query);
}

function changeQuery(patch) {
  query = { ...query, ...patch };
  // replaceState keeps typing in the search box from filling the back button's history.
  history.replaceState(null, '', toHash(query));
  showRoute();
}

showSiteStats();
wireControls(changeQuery);
window.addEventListener('hashchange', showRoute);
showRoute();
