// A small inline SVG chart of a deal's archived prices, ending in today's checked price.

import { money } from './format.js';

export function priceSparkline(deal, width = 132, height = 34) {
  const points = [...deal.history.map((point) => ({ time: Date.parse(point.date), price: point.price })), { time: Date.parse(deal.checked), price: deal.sale }];
  if (points.length < 2) return '<span class="spark-none">no archive</span>';
  const times = points.map((point) => point.time);
  const prices = points.map((point) => point.price);
  const [t0, t1] = [Math.min(...times), Math.max(...times)];
  const [p0, p1] = [Math.min(...prices), Math.max(...prices, deal.usual)];
  const pad = 4;
  const x = (time) => pad + ((time - t0) / (t1 - t0 || 1)) * (width - pad * 2);
  const y = (price) => pad + (1 - (price - p0) / (p1 - p0 || 1)) * (height - pad * 2);
  // A stepped line: a price holds until the next capture shows another.
  let path = `M${x(points[0].time).toFixed(1)} ${y(points[0].price).toFixed(1)}`;
  for (let i = 1; i < points.length; i++) path += ` H${x(points[i].time).toFixed(1)} V${y(points[i].price).toFixed(1)}`;
  const last = points[points.length - 1];
  const dots = points.slice(0, -1).map((point) => `<circle cx="${x(point.time).toFixed(1)}" cy="${y(point.price).toFixed(1)}" r="1.6"/>`).join('');
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Price history ending at ${money(deal.sale)}">
    <line class="spark-was" x1="${pad}" x2="${width - pad}" y1="${y(deal.usual).toFixed(1)}" y2="${y(deal.usual).toFixed(1)}"/>
    <path class="spark-line" d="${path}"/>${dots}
    <circle class="spark-now" cx="${x(last.time).toFixed(1)}" cy="${y(last.price).toFixed(1)}" r="3.2"/>
  </svg>`;
}
