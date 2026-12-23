// The page with the sources: the list of js/sources.js under the headings of js/script.js, in two languages.
import { CHAPTERS, TITLE } from './script.js';
import { S, SOURCES } from './sources.js';

const TEXT = {
  en: { head: 'Sources', film: 'Back to the film', other: 'Deutsch', intro: 'Where the facts of the film TEN BEAUTIFUL LIES come from, checked against these pages in December 2026. What the film works out for itself is marked.', story: 'The story', own: 'worked out by the film', more: 'More precisely:', foot: 'The pictures of the film are new drawings and simplified models. They show the principle, not the original programs.' },
  de: { head: 'Quellen', film: 'Zum Film', other: 'English', intro: 'Woher die Fakten des Films ZEHN SCHÖNE LÜGEN stammen, abgeglichen mit diesen Seiten im Dezember 2026. Was der Film selbst herleitet, ist gekennzeichnet.', story: 'Die Geschichte', own: 'vom Film hergeleitet', more: 'Genauer:', foot: 'Die Bilder des Films sind neu gezeichnet und vereinfachte Modelle. Sie zeigen das Prinzip, nicht die Originalprogramme.' },
};
const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
let lang = params.get('lang') || ((navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en'); if (lang !== 'de') lang = 'en';

function statement(q, T) {
  const li = make('li'); li.append(make('span', q[lang])); if (q.more) li.append(' ', make('span', `${T.more} ${q.more[lang]}`, 'more')); if (q.note) li.append(' ', make('span', q.note[lang], 'more'));
  const refs = make('p', '', 'refs'); for (const id of q.src || []) { const a = make('a', S[id][0]); a.href = S[id][1]; a.rel = 'noopener'; refs.append(a); } if (q.own) refs.append(make('span', T.own, 'own'));
  li.append(refs); return li;
}

function game(c, T) {
  const box = make('section'), side = make('header'), body = make('div'); box.id = c.id; side.append(make('p', String(c.year), 'year'), make('h2', c[lang])); box.append(side, body);
  for (const [part, title] of [['story', T.story], ['lie', c.lie[lang]], ['also', c.also[lang]]]) { const L = SOURCES[c.id][part]; if (!L) continue; const ul = make('ul'); ul.append(...L.map((q) => statement(q, T))); body.append(make('h3', title, part), ul); }
  return box;
}

function show() {
  const T = TEXT[lang]; document.documentElement.lang = lang; document.title = `${T.head} · ${TITLE[lang].toUpperCase()}`; $('head').textContent = T.head; $('intro').textContent = T.intro; $('foot').textContent = T.foot;
  $('film').textContent = `◀ ${T.film}`; $('film').href = `./?lang=${lang}`; $('lang').textContent = T.other; $('games').replaceChildren(...CHAPTERS.filter((c) => SOURCES[c.id]).map((c) => game(c, T)));
}
$('lang').addEventListener('click', () => { lang = lang === 'de' ? 'en' : 'de'; params.set('lang', lang); history.replaceState(null, '', `?${params}${location.hash}`); show(); });
show(); if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
