// The shopper's query: search text, category, store, minimum discount, verdict and sort order. It lives in the
// address bar's hash (#/?q=pizza&cat=Kitchen&min=30) so a filtered list can be bookmarked and shared.

export const SORTS = {
  best: 'Best deals first',
  real: 'Biggest real cut',
  discount: 'Biggest tag discount',
  cheap: 'Lowest price',
  saving: 'Most dollars saved',
  store: 'Store A to Z',
};

export const DISCOUNT_STEPS = [0, 20, 30, 40, 50];

export const EMPTY_QUERY = { q: '', cat: '', store: '', min: 0, verdict: '', sort: 'best' };

export function parseHash(hash) {
  const text = hash.replace(/^#\/?/, '');
  if (text.startsWith('deal/')) return { dealId: decodeURIComponent(text.slice(5)), query: null };
  if (text.startsWith('method')) return { page: 'method', query: null };
  const params = new URLSearchParams(text.replace(/^\?/, ''));
  const query = { ...EMPTY_QUERY };
  for (const key of ['q', 'cat', 'store', 'verdict', 'sort']) if (params.get(key)) query[key] = params.get(key);
  query.min = Number(params.get('min')) || 0;
  if (!SORTS[query.sort]) query.sort = 'best';
  return { query };
}

export function toHash(query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value && value !== EMPTY_QUERY[key]) params.set(key, value);
  const text = params.toString();
  return text ? `#/?${text}` : '#/';
}

function matchesSearch(deal, words) {
  const haystack = `${deal.name} ${deal.store} ${deal.cat} ${deal.variant || ''}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
}

// Deals that pass every filter but the one named in `except` (used to count what each filter option would show).
export function filterDeals(judged, query, except = '') {
  const words = query.q.toLowerCase().split(/\s+/).filter(Boolean);
  return judged.filter(({ deal, verdict }) =>
    (except === 'q' || matchesSearch(deal, words)) &&
    (except === 'cat' || !query.cat || deal.cat === query.cat) &&
    (except === 'store' || !query.store || deal.store === query.store) &&
    (except === 'min' || verdict.storeCut >= query.min) &&
    (except === 'verdict' || !query.verdict || verdict.key === query.verdict));
}

// "Best deals first" without one store filling the top of the page: stores take turns, each putting forward its
// next-best deal, and within a turn the better verdict score goes first.
function storesTakeTurns(judged) {
  const turns = new Map();
  return [...judged]
    .sort((a, b) => b.verdict.score - a.verdict.score || a.deal.name.localeCompare(b.deal.name))
    .map((item) => {
      const turn = turns.get(item.deal.store) || 0;
      turns.set(item.deal.store, turn + 1);
      return { item, turn };
    })
    .sort((a, b) => a.turn - b.turn || b.item.verdict.score - a.item.verdict.score)
    .map(({ item }) => item);
}

const COMPARATORS = {
  real: (a, b) => (b.verdict.realCut ?? -1) - (a.verdict.realCut ?? -1),
  discount: (a, b) => b.verdict.storeCut - a.verdict.storeCut,
  cheap: (a, b) => a.deal.sale - b.deal.sale,
  saving: (a, b) => (b.deal.usual - b.deal.sale) - (a.deal.usual - a.deal.sale),
  store: (a, b) => a.deal.store.localeCompare(b.deal.store) || b.verdict.score - a.verdict.score,
};

export const SORT_NOTES = {
  best: 'best verdicts first, stores taking turns',
  real: 'biggest cut against the typical archived price first',
  discount: 'biggest discount on the tag first',
  cheap: 'lowest price first',
  saving: 'most dollars saved first',
  store: 'by store, A to Z',
};

export function sortDeals(judged, sort) {
  if (sort === 'best') return storesTakeTurns(judged);
  return [...judged].sort((a, b) => COMPARATORS[sort](a, b) || a.deal.name.localeCompare(b.deal.name));
}

// How many deals each value of one field has among `judged`: Map(value -> count), in first-seen order.
export function countBy(judged, pick) {
  const counts = new Map();
  for (const item of judged) counts.set(pick(item), (counts.get(pick(item)) || 0) + 1);
  return counts;
}
