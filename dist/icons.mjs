const paths = {
  bookmark: 'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2.2m0 3h.01',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  pin: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  status: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  sort: 'M7 20V4L3 8m4-4 4 4m6-4v16l-4-4m4 4 4-4',
  down: 'M6 9l6 6 6-6',
  next: 'M9 6l6 6-6 6',
  prev: 'M15 6l-6 6 6 6',
  x: 'M6 6l12 12M18 6 6 18',
  copy: 'M9 8h10q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2V10q0-2 1-2ZM15 5V4q0-1-2-1H5Q3 3 3 5v9q0 2 2 2',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7Z',
  health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  code: 'M8 7l-5 5 5 5m8-10 5 5-5 5M14 4l-4 16',
  food: 'M4 3v6q0 3 3 3t3-3V3M7 3v18m12 0V3q-5 2-5 11h5',
  leaf: 'M5 18C0 9 9 6 20 3q2 20-14 16m-3 2L15 10',
  building: 'M3 21h18M5 21V4l10-2v19m0-13h5v13M8 7h1m2-1h1m-4 5h1m2-1h1m-4 5h1m2-1h1m-4 7v-3h4v3',
  truck:
    'M2 17V5h13v12H8m7-9h4l3 5v4h-2m-5 0h1M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  box: 'm3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5',
  flask: 'M9 3h6m-5 0v7L4 19q-1 2 1 2h14q2 0 1-2l-6-9V3M8 14h8',
};
export const icon = (key) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[key] +
  '"/></svg>';
const sectors = {
  Electricals: ['bolt', 'amber'],
  Healthcare: ['health', 'violet'],
  Software: ['code', 'blue'],
  Foods: ['food', 'pink'],
  Agro: ['leaf', 'green'],
  Chemicals: ['flask', 'violet'],
  Logistics: ['truck', 'blue'],
  Trading: ['building', 'blue'],
  Packaging: ['box', 'amber'],
  Textiles: ['building', 'green'],
  Steels: ['building', 'violet'],
};
export function tile(name) {
  const [key, color] = sectors[name.split(' ')[1]] || ['building', 'blue'];
  return '<span class="tile ' + color + '">' + icon(key) + '</span>';
}
