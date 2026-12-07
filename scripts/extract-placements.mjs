import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://sp.srmist.edu.in/srmiststudentportal/students/report/studentPlacementInsightDashboardInner.jsp';
const OUT_DIR = 'D:/Resume Tailor/data';
const CACHE_FILE = path.join(OUT_DIR, 'raw-details.json');
const TABLES_FILE = path.join(OUT_DIR, 'raw-tables.json');
const FINAL_FILE = path.join(OUT_DIR, 'placements-2024-2027.json');

const COOKIE = process.env.SRM_COOKIE;
if (!COOKIE) {
  console.error('Missing SRM_COOKIE env var');
  process.exit(1);
}
fs.mkdirSync(OUT_DIR, { recursive: true });

const YEARS = [
  ['2027', '26'],
  ['2026', '25'],
  ['2025', '24'],
  ['2024', '23'],
];

async function post(params) {
  const body = new URLSearchParams(params).toString();
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(BASE, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Cookie: COOKIE,
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Referer: 'https://sp.srmist.edu.in/srmiststudentportal/students/template/HRDSystem.jsp',
          Origin: 'https://sp.srmist.edu.in',
        },
        body,
        signal: AbortSignal.timeout(45000),
      });
      const text = await res.text();
      if (text.includes('id="login_form"')) throw new Error('SESSION_EXPIRED');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return text;
    } catch (e) {
      if (e.message === 'SESSION_EXPIRED') throw e;
      if (attempt === 3) throw e;
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
}

const stripTags = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h\d)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();

function parseTable(html) {
  const rows = [];
  const re = /<tr[^>]*onclick="funViewinSightDashboardDetails\((\d+),(\d+)\)"[^>]*>([\s\S]*?)<\/tr>/gi;
  let m;
  while ((m = re.exec(html))) {
    const tds = [...m[3].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) => stripTags(x[1]));
    if (tds.length >= 2) rows.push({ id: Number(m[1]), company: tds[0], role: tds[1] });
  }
  return rows;
}

function parseDetails(html) {
  const links = {};
  const labels = [];
  const rowRe = /<td[^>]*class="alert-primary font-weight-700"[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/gi;
  let m;
  while ((m = rowRe.exec(html))) {
    const label = stripTags(m[1]);
    const cell = m[2];
    labels.push(label);
    const href = cell.match(/href="([^"]+)"/i);
    const onclick = cell.match(/onclick="([^"]+)"/i);
    if (href) links[label] = href[1];
    else if (onclick) links[label] = 'button:' + onclick[1];
  }
  return { labels, links };
}

async function mapLimit(items, limit, fn, onProgress) {
  const results = new Array(items.length);
  let next = 0;
  let done = 0;
  async function worker() {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
      done++;
      if (onProgress && (done % 20 === 0 || done === items.length)) onProgress(done, items.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

// ---- Step 1: tables ----
let tables;
if (fs.existsSync(TABLES_FILE)) {
  tables = JSON.parse(fs.readFileSync(TABLES_FILE, 'utf8'));
  console.log('Loaded cached tables');
} else {
  tables = {};
  for (const [year, id] of YEARS) {
    const html = await post({ iden: '3', hdnAcademicYear: year, hdnAcademicYearId: id });
    tables[year] = parseTable(html);
    console.log(year, tables[year].length);
  }
  fs.writeFileSync(TABLES_FILE, JSON.stringify(tables, null, 1));
}

const rows = [];
for (const [year] of YEARS) {
  for (const r of tables[year]) rows.push({ ...r, year: Number(year) });
}
const ids = [...new Set(rows.map((r) => r.id))];
console.log('Total rows:', rows.length, 'unique ids:', ids.length);

// ---- Step 2: details (resumable) ----
let cache = {};
if (fs.existsSync(CACHE_FILE)) {
  cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
  console.log('Resuming with', Object.keys(cache).length, 'cached ids');
}
const todo = ids.filter((id) => !cache[id]);
console.log('To fetch:', todo.length);

let lastSave = Date.now();
await mapLimit(
  todo,
  8,
  async (id) => {
    const [detailHtml, ssmHtml] = await Promise.all([
      post({ iden: '1', hdnPlacementInsightDashboardId: String(id) }),
      post({ iden: '2', hdnPlacementInsightDashboardId: String(id) }),
    ]);
    const details = parseDetails(detailHtml);
    cache[id] = {
      details: details.links,
      labels: details.labels,
      skillsText: stripTags(ssmHtml),
    };
    if (Date.now() - lastSave > 4000) {
      fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
      lastSave = Date.now();
    }
  },
  (done, total) => console.log(`  fetched ${done}/${total}`),
);
fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));

// ---- Step 3: final dataset ----
const placements = rows.map((r) => ({
  ...r,
  skills: cache[r.id]?.skillsText || '',
  links: cache[r.id]?.details || {},
}));

const final = {
  meta: {
    generatedAt: new Date().toISOString(),
    source: 'SRMIST Student Portal — Placement Insight Dashboard (sp.srmist.edu.in)',
    programs: 'Faculty of Engineering and Technology, Kattanulathur',
    years: Object.fromEntries(YEARS.map(([y]) => [y, tables[y].length])),
    totalEntries: placements.length,
    uniqueCompanies: new Set(placements.map((p) => p.company)).size,
    entriesWithSkillData: placements.filter((p) => p.skills).length,
  },
  placements,
};
fs.writeFileSync(FINAL_FILE, JSON.stringify(final, null, 1));
console.log('Wrote', FINAL_FILE, (fs.statSync(FINAL_FILE).size / 1024).toFixed(0) + ' KB');
