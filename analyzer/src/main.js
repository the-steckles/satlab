import { mountSuite } from '../../lib/suite.js';

mountSuite('analyzer');
const $ = (id) => document.getElementById(id);
const TABS = ['learn', 'bench', 'station', 'watch'];
const show = (tab) => {
  document.body.dataset.tab = tab;
  for (const t of TABS) $(`tab-${t}`).setAttribute('aria-selected', String(t === tab));
};
for (const t of TABS) $(`tab-${t}`).addEventListener('click', () => show(t));
$('aboutBtn').addEventListener('click', () => $('aboutDialog').showModal());
$('aboutClose').addEventListener('click', () => $('aboutDialog').close());
