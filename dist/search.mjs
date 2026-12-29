// The supplied file has comma-separated, unquoted fields and no embedded newlines.
// Fail visibly if a replacement file needs a different parser or schema.
const header = 'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr';
export function parseCSV(csv) {
  const [first, ...lines] = csv.trim().split(/\r?\n/);
  if (first !== header || !lines.length || csv.includes('"')) throw Error('Unexpected CSV format');
  const seen = new Set();
  return lines.map((line) => {
    const fields = line.split(',');
    const [cin, name, old, state, date, status, capital] = fields;
    if (
      fields.length !== 7 ||
      !/^[A-Z0-9]{21}$/.test(cin) ||
      seen.has(cin) ||
      !name ||
      !state ||
      !status ||
      !/^\d+$/.test(capital) ||
      !Number.isFinite(Date.parse(date))
    )
      throw Error('Invalid company record');
    seen.add(cin);
    return {
      cin,
      name,
      old,
      state,
      date,
      status,
      capital: Number(capital),
      current: normalize(name),
      former: normalize(old),
    };
  });
}

export function normalize(value) {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\bpvt\b/g, 'private')
    .replace(/\bltd\b/g, 'limited');
}

// Optimal string alignment distance counts a neighbouring key swap as one edit.
export function distance(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous,
    row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let cost = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 2] === b[j - 1] && a[i - 1] === b[j - 2])
        cost = Math.min(cost, previous[j - 2] + 1);
      next.push(cost);
      best = Math.min(best, cost);
    }
    if (best > limit) return limit + 1;
    previous = row;
    row = next;
  }
  return row[b.length];
}

function nameMatch(name, q, compact) {
  if (!name) return 0;
  if (name === q) return 100;
  if (q.length < 3) return name.startsWith(q) ? 92 : name.includes(' ' + q) ? 86 : 0;
  const joined = name.replaceAll(' ', '');
  if (joined === compact) return 99;
  if (name.startsWith(q + ' ')) return 94;
  if (name.startsWith(q)) return 92;
  if (name.includes(' ' + q) || joined.includes(compact)) return 86;
  const words = name.split(' ');
  const tokens = q.split(' ');
  if (tokens.length <= words.length) {
    let edits = 0,
      matched = true;
    for (const part of tokens) {
      const limit = part.length >= 7 ? 2 : part.length >= 3 ? 1 : 0;
      let at = words.findIndex((w) => w.startsWith(part));
      if (at === -1 && limit) {
        let best = limit + 1;
        words.forEach((w, i) => {
          const short = w === 'private' ? 'pvt' : w === 'limited' ? 'ltd' : null;
          const cost = Math.min(
            distance(part, w, limit),
            short ? distance(part, short, limit) : Infinity,
          );
          if (cost < best) {
            best = cost;
            at = i;
          }
        });
        edits += best;
      }
      if (at === -1 || edits > 2) {
        matched = false;
        break;
      }
      words.splice(at, 1);
    }
    // With the same typo cost, prefer fewer unrequested words.
    // For example, "Agro Ldt" is closer to "Agro Limited" than "Agro Private Limited".
    if (matched) return (edits ? 78 - edits * 5 : 84) - words.length * 0.5;
  }
  // Covers a missing space or an extra character in a compacted name.
  if (compact.length >= 5 && distance(compact, joined, 1) <= 1) return 72;
  return 0;
}

function numberMatch(cin, query) {
  if (cin === query) return 120;
  if (cin.includes(query)) return 105;
  if (query.length >= 20 && distance(cin, query, 1) <= 1) return 90;
  if (
    query.length >= 6 &&
    query.length < 20 &&
    (distance(cin.slice(0, query.length), query, 1) <= 1 ||
      distance(cin.slice(-query.length), query, 1) <= 1)
  )
    return 70;
  return 0;
}

export function search(records, input) {
  const value = input.trim();
  if (!value) return records.map((company) => ({ company, score: 0, by: '' }));
  if (value.length > 120) return [];
  const q = normalize(value);
  if (!q) return [];
  const compact = q.replaceAll(' ', '');
  const isNumber =
    /^\d+$/.test(compact) ||
    (compact.match(/\d/g) || []).length >= 2 ||
    /^u\d$|^(ptc|plc)$/.test(compact);
  const matches = [];
  // Only score each distinct spelling once, even for duplicate names.
  const cache = new Map();
  const scoreName = (name) => {
    if (!cache.has(name)) cache.set(name, nameMatch(name, q, compact));
    return cache.get(name);
  };
  for (const company of records) {
    const current = isNumber ? 0 : scoreName(company.current);
    const former = isNumber ? 0 : scoreName(company.former);
    const number = isNumber ? numberMatch(company.cin, compact.toUpperCase()) : 0;
    const score = Math.max(number, current, former);
    if (!score) continue;
    const by = number === score ? 'cin' : current === score ? 'name' : 'old';
    matches.push({ company, score, by, close: by === 'cin' ? score < 100 : score < 80 });
  }
  return matches.sort(
    (a, b) => b.score - a.score || Number(a.by === 'old') - Number(b.by === 'old'),
  );
}

export function filterAndSort(matches, { state, status, saved, order }) {
  const visible = matches.filter(
    ({ company: c }) =>
      (!state || c.state === state) &&
      (!status || c.status === status) &&
      (!saved || saved.has(c.cin)),
  );
  if (order === 'name') visible.sort((a, b) => a.company.name.localeCompare(b.company.name));
  if (order === 'newest') visible.sort((a, b) => b.company.date.localeCompare(a.company.date));
  if (order === 'oldest') visible.sort((a, b) => a.company.date.localeCompare(b.company.date));
  return visible;
}
