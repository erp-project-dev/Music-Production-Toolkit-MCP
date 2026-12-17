document.documentElement.classList.add('js');
const tabs = [...document.querySelectorAll('[role=tab]')];
const select = (tab, focus) => {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  if (focus) tab.focus();
};
for (const t of tabs) {
  t.addEventListener('click', () => {
    select(t);
    history.replaceState(null, '', `#${t.getAttribute('aria-controls')}`);
  });
  t.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(t);
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    select(tabs[(to + tabs.length) % tabs.length], true);
  });
}
for (const b of document.querySelectorAll('[data-copy]')) {
  b.addEventListener('click', async () => {
    await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent);
    b.textContent = 'Copied';
    setTimeout(() => {
      b.textContent = 'Copy';
    }, 1600);
  });
}
const fromHash = tabs.find((t) => `#${t.getAttribute('aria-controls')}` === location.hash);
select(fromHash ?? tabs[0]);
if (fromHash) document.getElementById('band').scrollIntoView();
