// The clock of the talk, for the slides: the rules BR-3 and BR-5 to BR-7 of example/docs/spec.adoc, checked against the examples there.
const WARNING = 5 * 60;
export function reading(left) {            // whole seconds left, below zero in the overrun
  const s = Math.abs(left), two = (n) => String(n).padStart(2, '0');
  return { digits: `${left < 0 ? '-' : ''}${two(Math.floor(s / 60))}:${two(s % 60)}`, color: left > WARNING ? 'green' : left > 0 ? 'yellow' : 'red' };
}
// the clock as a panel, in the colours of the Java program; `size` is the height of the digits
export const clockHtml = (k, style, size) => `<div data-k="${k}" class="clock mono" style="${style}font-size:${size}px"></div>`;
export function showClock(el, left, digits) { const r = reading(left), text = digits ?? r.digits; if (el.textContent !== text) el.textContent = text; if (el.dataset.color !== r.color) el.dataset.color = r.color; }
