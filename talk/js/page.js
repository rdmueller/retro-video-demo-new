// The two text pages: one source per language, chosen by ?lang= or the browser.
export function page(render) {
  let lang = new URLSearchParams(location.search).get('lang') || ((navigator.language || 'de').startsWith('de') ? 'de' : 'en'); if (lang !== 'de') lang = 'en';
  const draw = () => { document.documentElement.lang = lang; const de = lang === 'de', main = document.querySelector('main'); main.innerHTML = `<nav><a href="./?lang=${lang}">${de ? 'Zum Vortrag' : 'To the talk'}</a><button type="button" data-lang>${de ? 'English' : 'Deutsch'}</button></nav>${render(de)}`; document.title = `${main.querySelector('h1').textContent} · ${de ? 'Von der Spec zum Feature' : 'From spec to feature'}`; };
  document.addEventListener('click', (e) => { if (e.target.closest('[data-lang]')) { lang = lang === 'de' ? 'en' : 'de'; history.replaceState(null, '', `?lang=${lang}`); draw(); scrollTo(0, 0); } const c = e.target.closest('[data-for]'); if (c) navigator.clipboard?.writeText(document.getElementById(c.dataset.for).textContent).then(() => { c.textContent = lang === 'de' ? 'kopiert' : 'copied'; }); });
  draw();
}
