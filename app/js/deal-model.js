// Turns the compact records of data/deals.js into the deal objects the rest of the site uses.
// A record keeps each archived price as [capture timestamp, price]; the timestamp gives both the date and the
// Wayback Machine address of the capture it was read from.

import { CHECK_RUN, DEALS } from '../data/deals.js';

export { CHECK_RUN };

const WAYBACK = 'https://web.archive.org/web/';

// "20251202081530" -> "2025-12-02"
function captureDay(stamp) {
  return `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}`;
}

function toDeal(record) {
  const archivedPage = record.archived || record.url;
  return {
    ...record,
    host: new URL(record.url).host,
    history: record.history.map(([stamp, price]) => ({ date: captureDay(stamp), price, url: `${WAYBACK}${stamp}/${archivedPage}` })),
  };
}

export function loadDeals() {
  return DEALS.map(toDeal);
}
