import { parseCSV, search, filterAndSort } from './search.mjs';
import { icon, tile } from './icons.mjs';

const $ = (s) => document.querySelector(s);
const q = $('#q'),
  state = $('#state'),
  status = $('#status'),
  order = $('#order');
const rows = $('#rows'),
  pages = $('#pages'),
  dialog = $('dialog');
const pageSize = 10,
  storageKey = 'company-search.saved.v1';
const dates = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});
const esc = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const formatDate = (value) => dates.format(new Date(value));
let records = [],
  matches = [],
  page = 1,
  onlySaved = false,
  saved = new Set(),
  timer,
  noticeTimer;
try {
  saved = new Set(JSON.parse(localStorage.getItem(storageKey) || '[]'));
} catch {}
document.querySelectorAll('[data-icon]').forEach((i) => (i.outerHTML = icon(i.dataset.icon)));

function notice(message) {
  clearTimeout(noticeTimer);
  $('#notice').textContent = message;
  noticeTimer = setTimeout(() => ($('#notice').textContent = ''), 2400);
}
function badge(value) {
  return (
    '<span class="badge ' + esc(value.toLowerCase().split(' ')[0]) + '">' + esc(value) + '</span>'
  );
}
function number(c) {
  return (
    '<div class="cin">' +
    c.cin +
    '<button class="copy" data-copy="' +
    c.cin +
    '" title="Copy CIN" aria-label="Copy CIN ' +
    c.cin +
    '">' +
    icon('copy') +
    '</button></div>'
  );
}
function renderRow({ company: c, by, close }) {
  const label = saved.has(c.cin) ? 'Remove from saved' : 'Save company';
  const former = c.old ? '<div class="note">Formerly ' + esc(c.old) + '</div>' : '';
  const hint = close
    ? '<div class="note near">Close ' +
      (by === 'cin' ? 'CIN' : by === 'old' ? 'former name' : 'name') +
      ' match</div>'
    : '';
  return (
    '<article class="grid row"><div class="company">' +
    tile(c.name) +
    '<div>' +
    '<button class="name" data-details="' +
    c.cin +
    '" aria-label="' +
    esc(c.name) +
    ', ' +
    c.cin +
    '">' +
    esc(c.name) +
    '</button>' +
    number(c) +
    former +
    hint +
    '</div></div><span class="state">' +
    esc(c.state) +
    '</span>' +
    '<time class="date" datetime="' +
    esc(c.date) +
    '">' +
    formatDate(c.date) +
    '</time>' +
    badge(c.status) +
    '<button class="save" aria-pressed="' +
    saved.has(c.cin) +
    '" data-save="' +
    c.cin +
    '" title="' +
    label +
    '" aria-label="' +
    label +
    ' ' +
    c.cin +
    '">' +
    icon('bookmark') +
    '</button></article>'
  );
}
function empty(title, body, action, id) {
  rows.innerHTML =
    '<div class="empty"><span class="tile blue">' +
    icon('search') +
    '</span><h2>' +
    title +
    '</h2><p>' +
    body +
    '</p><button class="primary" id="' +
    id +
    '">' +
    action +
    '</button></div>';
}
function render() {
  const query = q.value.trim();
  const filtered = !!(state.value || status.value || onlySaved);
  const sort = order.value === 'auto' ? (query ? 'relevance' : 'newest') : order.value;
  const visible = filterAndSort(matches, {
    state: state.value,
    status: status.value,
    saved: onlySaved ? saved : null,
    order: sort,
  });
  const total = visible.length;
  $('#heading').textContent = onlySaved
    ? 'Saved companies'
    : query || filtered
      ? 'Search results'
      : 'All companies';
  $('#count').textContent = total;
  $('#saved-count').textContent = saved.size;
  $('#saved').setAttribute('aria-pressed', onlySaved);
  $('#reset').hidden = !(filtered || query || order.value !== 'auto');
  $('#clear').hidden = !q.value;
  $('#columns').hidden = !total;
  pages.hidden = total <= pageSize;
  if (!total) {
    if (query.length > 120)
      return empty(
        'Search is too long',
        'Use 120 characters or fewer. Try just the distinctive part of the name or the 21-character CIN.',
        'Clear search',
        'start-over',
      );
    if (onlySaved && !saved.size)
      return empty(
        'No saved companies yet',
        'Use the bookmark beside a company to keep it on this device.',
        'Browse all companies',
        'browse',
      );
    if (matches.length && filtered)
      return empty(
        'No companies match these filters',
        'Try all states and statuses, or search across the full directory.',
        'Clear filters',
        'unfilter',
      );
    return empty(
      'No companies found',
      'Check the spelling, leave out “Private Limited” or try the last six digits of the company number.',
      'Clear search',
      'start-over',
    );
  }
  const last = Math.ceil(total / pageSize);
  page = Math.min(page, last);
  const start = (page - 1) * pageSize;
  rows.innerHTML = visible
    .slice(start, start + pageSize)
    .map(renderRow)
    .join('');
  if (pages.hidden) return;
  const pageButton = (n, content, label) =>
    '<button data-page="' +
    n +
    '" ' +
    (n === page ? 'aria-current="page"' : '') +
    (n < 1 || n > last ? ' disabled' : '') +
    ' aria-label="' +
    label +
    '">' +
    content +
    '</button>';
  let controls = pageButton(page - 1, icon('prev'), 'Previous page');
  let prev = 0;
  for (let n = 1; n <= last; n++) {
    if (n !== 1 && n !== last && Math.abs(n - page) > 1) continue;
    if (n - prev > 1) controls += ' … ';
    controls += pageButton(n, n, 'Page ' + n);
    prev = n;
  }
  pages.innerHTML =
    '<span>Showing ' +
    (start + 1) +
    '–' +
    Math.min(start + pageSize, total) +
    ' of ' +
    total +
    '</span><div class="pager">' +
    controls +
    pageButton(page + 1, icon('next'), 'Next page') +
    '</div>';
}
function refresh() {
  clearTimeout(timer);
  if (!records.length) return;
  page = 1;
  matches = search(records, q.value);
  order.options[0].textContent = q.value.trim() ? 'Best match' : 'Newest first';
  if (q.value.trim() && !order.querySelector('[value=newest]'))
    order.add(new Option('Newest first', 'newest'), 2);
  if (!q.value.trim()) order.querySelector('[value=newest]')?.remove();
  render();
}
function reset(clearQuery = true) {
  if (clearQuery) q.value = '';
  state.value = status.value = '';
  order.value = 'auto';
  onlySaved = false;
  refresh();
  q.focus();
}
function clearQuery() {
  q.value = '';
  refresh();
  q.focus();
}
function details(c) {
  const fields = [
    ['State', esc(c.state)],
    ['Incorporated', formatDate(c.date)],
    ['Paid-up capital', rupees.format(c.capital)],
  ];
  if (c.old) fields.unshift(['Former name', esc(c.old)]);
  $('#body').innerHTML =
    tile(c.name) +
    '<h2 id="dialog-title">' +
    esc(c.name) +
    '</h2>' +
    number(c) +
    '<dl>' +
    fields.map(([key, value]) => '<div><dt>' + key + '</dt><dd>' + value + '</dd></div>').join('') +
    '</dl>' +
    badge(c.status);
  dialog.showModal();
}
$('#tips').onclick = () => {
  $('#body').innerHTML =
    '<h2 id="dialog-title">Search tips</h2><p>Try a name, a former name or a company number (CIN). You can leave out “Pvt Ltd”. Close matches are labelled.</p><div class="actions">' +
    ['Manthan Logistics', 'Everline Foods Pvt Ltd', 'U91543WB1991PTC100411']
      .map((s) => '<button data-try="' + s + '">' + s + '</button>')
      .join('') +
    '</div><p>Compare similar names by state, date and CIN. Open a company to see paid-up capital, or bookmark it to save it on this device.</p>';
  dialog.showModal();
};
$('#close').onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
$('form').onsubmit = (e) => {
  e.preventDefault();
  refresh();
  q.blur();
};
q.oninput = () => {
  clearTimeout(timer);
  order.value = 'auto';
  $('#clear').hidden = !q.value;
  timer = setTimeout(refresh, 75);
};
const small = matchMedia('(max-width: 960px)');
function placeholder() {
  q.placeholder = small.matches
    ? 'Name, old name or CIN'
    : 'Search by name, old name or company number';
}
small.onchange = placeholder;
placeholder();
state.onchange = status.onchange = order.onchange = refresh;
$('#reset').onclick = () => reset();
$('#clear').onclick = clearQuery;
$('#saved').onclick = () => {
  onlySaved = !onlySaved;
  refresh();
};
document.addEventListener('click', async (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if (data.details) details(records.find((c) => c.cin === data.details));
  if (data.try) {
    dialog.close();
    q.value = data.try;
    reset(false);
  }
  if (data.copy) {
    try {
      await navigator.clipboard.writeText(data.copy);
      button.innerHTML = icon('status');
      setTimeout(() => (button.innerHTML = icon('copy')), 1500);
      if (!dialog.open) notice('CIN copied');
    } catch {
      window.prompt('Copy this CIN', data.copy);
    }
  }
  if (data.save) {
    const removing = saved.has(data.save);
    if (removing) saved.delete(data.save);
    else saved.add(data.save);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...saved]));
      notice(removing ? 'Removed from saved' : 'Saved on this device');
    } catch {
      notice('Saved list is only available in this tab');
    }
    render();
    (document.querySelector('[data-save="' + data.save + '"]') || $('#saved')).focus({
      preventScroll: true,
    });
  }
  if (data.page) {
    page = Number(data.page);
    render();
    $('.results').scrollIntoView();
    $('.name').focus({ preventScroll: true });
  }
  if (button.id === 'start-over') clearQuery();
  if (button.id === 'browse') reset();
  if (button.id === 'unfilter') reset(false);
  if (button.id === 'retry') location.reload();
});

async function load() {
  try {
    const response = await fetch('./companies.csv');
    if (!response.ok) throw Error('Missing data');
    records = parseCSV(await response.text());
    saved = new Set(records.filter((c) => saved.has(c.cin)).map((c) => c.cin));
    for (const select of [state, status]) {
      const values = [...new Set(records.map((c) => c[select.id]))].sort();
      values.forEach((value) => select.add(new Option(value, value)));
    }
    refresh();
  } catch (error) {
    console.error(error);
    $('#columns').hidden = true;
    empty('Company list unavailable', 'Check your connection and try again.', 'Retry', 'retry');
  }
}
load();
