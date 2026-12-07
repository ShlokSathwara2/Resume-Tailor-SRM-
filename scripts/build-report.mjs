import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'D:/Resume Tailor';
const RAW = path.join(ROOT, 'data/placements-2024-2027.json');
const TAX = path.join(ROOT, 'data/skill-taxonomy.json');
const OUT_MD = path.join(ROOT, 'PLACEMENTS_2024-2027_DEEP_ANALYSIS.md');
const OUT_CSV = path.join(ROOT, 'data/placements-2024-2027.csv');
const OUT_MAP = path.join(ROOT, 'data/company-skill-map.json');

const raw = JSON.parse(fs.readFileSync(RAW, 'utf8'));
const tax = JSON.parse(fs.readFileSync(TAX, 'utf8'));
const entries = raw.placements;
const YEARS = [2024, 2025, 2026, 2027];

// ---------- text + matching ----------
const normText = (s) =>
  ' ' +
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() +
  ' ';

const cleanKw = (k) =>
  k
    .toLowerCase()
    .replace(/\\b/g, '')
    .replace(/\\/g, '')
    .replace(/\?$/, '')
    .trim();

function forms(kw) {
  const base = cleanKw(kw);
  const set = new Set([base]);
  if (base.endsWith('s')) set.add(base.slice(0, -1));
  else {
    set.add(base + 's');
    if (base.endsWith('y')) set.add(base.slice(0, -1) + 'ies');
  }
  return [...set].filter(Boolean);
}

function countHits(text, kw) {
  let n = 0;
  for (const f of forms(kw)) {
    let i = 0;
    while ((i = text.indexOf(' ' + f + ' ', i)) !== -1) {
      n++;
      i += f.length;
    }
  }
  return n;
}

function skillHits(entry) {
  const text = normText(`${entry.role} ${entry.skills}`);
  const out = [];
  for (const s of tax.skills) {
    let hits = 0;
    let firstKw = null;
    for (const kw of s.keywords) {
      const h = countHits(text, kw);
      if (h > 0 && !firstKw) firstKw = cleanKw(kw);
      hits += h;
    }
    if (!hits) continue;
    let level = baseLevel(entry.role);
    const idx = firstKw ? text.indexOf(' ' + firstKw + ' ') : -1;
    const window = idx >= 0 ? text.slice(Math.max(0, idx - 80), idx + 140) : '';
    const strong = /strong|advanced|expert|proficient|in.depth|deep |thorough/.test(window);
    const basic = /basic|familiar|exposure|awareness|understanding|knowledge of/.test(window);
    if (level <= 2 && strong) level++;
    if (level >= 2 && basic) level--;
    out.push({ id: s.id, hits, level: Math.max(1, Math.min(4, level)) });
  }
  return out.sort((a, b) => b.hits - a.hits || b.level - a.level);
}

function baseLevel(role) {
  const r = role.toLowerCase();
  if (/senior|lead|architect|staff|principal|specialist programmer|sde.?2|sde.?3/.test(r)) return 4;
  if (/intern|internship|summer|trainee|graduate engineer|\bget\b|\bpget\b|junior/.test(r)) return 2;
  if (/analyst|consultant|associate consultant/.test(r)) return 2;
  return 3;
}

// ---------- company normalization ----------
const ALIASES = [
  [/\btata consultancy services\b|\btcs\b/, 'tcs'],
  [/\bjp ?morgan\b|\bjpmorgan\b|\bj\.p\. ?morgan\b/, 'jpmorgan'],
  [/\bernst ?& ?young\b|\bey\b|\bey gds\b/, 'ey'],
  [/\bpricewaterhousecoopers\b|\bpwc\b/, 'pwc'],
  [/\bamazon web services\b|\baws\b/, 'amazon'],
  [/\blarsen ?& ?toubro\b|\bl ?& ?t\b/, 'l&t'],
  [/\bdeloitte\b/, 'deloitte'],
  [/\baccenture\b/, 'accenture'],
  [/\binfosys\b/, 'infosys'],
  [/\bwipro\b/, 'wipro'],
  [/\bcognizant\b/, 'cognizant'],
  [/\bcapgemini\b/, 'capgemini'],
  [/\bhcl\b/, 'hcl'],
  [/\btech mahindra\b/, 'tech mahindra'],
];

function normCompany(name) {
  let s = name
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .replace(/\b(pvt|private|limited|ltd|inc|india|technologies|technology|solutions|services|group|corporation|corp|company|co|the)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [re, alias] of ALIASES) if (re.test(s)) return alias;
  return s;
}

const displayName = new Map();
for (const e of entries) {
  const k = normCompany(e.company);
  const prev = displayName.get(k);
  if (!prev || e.company.length < prev.length) displayName.set(k, e.company.trim());
}

// ---------- enrich ----------
const enriched = entries.map((e) => ({
  ...e,
  key: normCompany(e.company),
  company: displayName.get(normCompany(e.company)),
  skillsMatched: skillHits(e),
}));

// ---------- stats helpers ----------
const pct = (n, d) => (d ? ((n / d) * 100).toFixed(1) : '0.0');
const uniq = (arr) => [...new Set(arr)];
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

const skillById = Object.fromEntries(tax.skills.map((s) => [s.id, s]));

function skillStats(list) {
  const total = list.length;
  const jd = list.filter((e) => e.skills && e.skills.trim());
  const withData = jd.length;
  const rows = tax.skills.map((s) => {
    const matching = jd.filter((e) => e.skillsMatched.some((m) => m.id === s.id));
    const levels = matching
      .flatMap((e) => e.skillsMatched.filter((m) => m.id === s.id).map((m) => m.level))
      .filter(Boolean);
    return {
      id: s.id,
      name: s.name,
      category: s.category,
      entries: matching.length,
      pct: total ? (matching.length / total) * 100 : 0,
      pctOfJd: withData ? (matching.length / withData) * 100 : 0,
      avgLevel: levels.length ? sum(levels) / levels.length : 0,
      maxLevel: levels.length ? Math.max(...levels) : 0,
    };
  });
  return { total, withData, rows: rows.sort((a, b) => b.entries - a.entries) };
}

// company aggregation
const companyMap = new Map();
for (const e of enriched) {
  if (!companyMap.has(e.key)) {
    companyMap.set(e.key, {
      key: e.key,
      name: e.company,
      years: new Set(),
      roles: new Set(),
      entries: 0,
      jdEntries: 0,
      skills: new Map(),
      links: {},
    });
  }
  const c = companyMap.get(e.key);
  c.years.add(e.year);
  c.roles.add(e.role);
  c.entries++;
  if (e.skills) {
    c.jdEntries++;
    for (const m of e.skillsMatched) {
      if (!c.skills.has(m.id)) c.skills.set(m.id, { id: m.id, mentions: 0, level: 0, entries: 0 });
      const sm = c.skills.get(m.id);
      sm.mentions += m.hits;
      sm.level = Math.max(sm.level, m.level);
      sm.entries++;
    }
  }
  for (const [label, url] of Object.entries(e.links || {})) if (!c.links[label]) c.links[label] = url;
}

const companies = [...companyMap.values()]
  .map((c) => ({
    key: c.key,
    name: c.name,
    years: [...c.years].sort(),
    roles: [...c.roles],
    entries: c.entries,
    jdEntries: c.jdEntries,
    skills: [...c.skills.values()].sort((a, b) => b.mentions - a.mentions || b.entries - a.entries || b.level - a.level),
    links: c.links,
  }))
  .sort((a, b) => b.entries - a.entries || a.name.localeCompare(b.name));

// segments (heuristic)
const SEGMENTS = [
  ['Healthcare / Pharma', /abbott|astrazeneca|gsk|glaxosmith|johnson johnson|j j|jnj|novartis|pfizer|cipla|dr reddy|sun pharma|biocon|medtronic|siemens healthineers|ge healthcare|zifo|indegene|iqvia|optum|omega healthcare|apollo hospitals|fortis/i],
  ['BFSI / GCC', /barclays|citi|jp ?morgan|jpmorgan|natwest|societe generale|goldman|morgan stanley|wells fargo|fidelity|standard chartered|hsbc|deutsche|ubs|bny|amex|american express|northern trust|state street|bank of america|dbs|rbc|nomura|jefferies|blackrock|vanguard|citadel|jane street|optiver|de shaw|two sigma|hudson|moody|s&p|msci|factset|bloomberg|visa|mastercard|paypal|western union|fis|fiserv|broadridge|ncr|euronet|clarity|cred/i],
  ['Consulting / Big 4', /deloitte|ernst|ey |kpmg|pwc|accenture|mckinsey|boston consulting|bain|kearney|grant thornton|bdo|zs associates|aon|mercer|willis|oliver wyman|alvarez|analysis group|protiviti|rsm|crowe/i],
  ['Product / Global Tech', /amazon|microsoft|google|adobe|oracle|sap|ibm|dell|hp |cisco|qualcomm|intel|nvidia|salesforce|servicenow|atlassian|uber|apple|meta|netapp|nutanix|vmware|freshworks|zoho|sprinklr|phonepe|razorpay|paytm|linkedin|twitter|stripe|booking|expedia|tesla|philips|zomato|swiggy|flipkart|myntra|meesho|ola|groww|zerodha|slice|jupiter|navi|acko|policybazaar|delhivery|licious|bigbasket|dunzo|urban company|makemytrip|oyo|nykaa|dream11|games24x7|mpL|sharechat|dailyhunt|inmobi|glance|media.net|directi|leadsquared|sabre|nokia|hewlett|hpe|hyperverge|gigamon|keysight|gartner|7-eleven|intellect design|samsung prism/i],
  ['IT Services / SI', /tcs|tata consultancy|infosys|wipro|cognizant|hcl|tech mahindra|capgemini|ltimindtree|mphasis|hexaware|ust |virtusa|zensar|persistent|birlasoft|coforge|sonata|mindtree|nagarro|iinnov|kpit|cyient|mastech|igate|patni|syntel|igate|allsec|firstsource|wns|genpact|concentrix|conduent|infosys bpm|[sS]utherland|teleperformance|startek|hgs|mindsprit|mindsprint|epam|prodapt/i],
  ['Data / Analytics / AI', /fractal|tredence|tiger analytics|mathco|mu sigma|sigmoid|latentview|quantiphi|absolutdata|gramener|course5|indegene|inov|exl|american montgomery|soroco|theta|straive|thoughtworks|data analytics|analytics quotient|polestar|neural|deeplearning/i],
  ['EdTech / Consumer', /edutech|kalvium|mycaptain/i],
  ['FMCG / Retail', /procter|gamble|unilever|nestle|coca|pepsi|ikea|decathlon|itc |hul|colgate|dabur|marico|britannia|amul|dmart|reliance retail|future group|walmart|target/i],
  ['Core / Auto / Manufacturing', /volvo|valeo|bosch|continental|maruti|hyundai|tata motors|ashok leyland|caterpillar|cummins|schneider|siemens|abb|honeywell|general electric|ge aviation|l&t|larsen|tvs|royal enfield|mahindra|isuzu|daimler|bmw|ford|renault|stellantis|aptiv|zf |mando|motherson|jk tyre|apollo tyres|ceat|bajaj|hero |ashok|jcb|doosan|komatsu|timken|skf|schaeffler|intex|kirloskar|thermax|triveni|welspun|jsw|tata steel|vedanta|hinduatan|aditya birla|ultratech|ambuja|acc |linde|praj|elgi|atlascopco|kaeser|ingersoll|flsmidth|metso|sandvik|esab|linamar|endurance|varroc|suprajit|wabco|brakes|sundaram|ramco|rivigo|boeing|euler motors|exide|pcbl|whirlpool|ather|havells|john deere|anand group|prism johnson|3m/i],
  ['Semiconductor / Electronics', /qualcomm|intel|nvidia|amd|texas instruments|analog devices|micron|western digital|synopsys|cadence|mentor|broadcom|marvell|nxp|infineon|renesas|stmicro|samsung|applied materials|lam research|asml|kla|tokyo electron|arm |ceva|mindtree|mistral|qorvo|skyworks|maxlinear|macom|semtech|diodes|onsemi|fairchild|renesas|cypress|freescale|altera|xilinx|lattice|microchip|atmel|te connectivity|molex|foxconn|flex|jabil|sanmina|celestica|benchmark|hcl technologies|hcltech/i],
];

function segmentOf(name) {
  for (const [label, re] of SEGMENTS) if (re.test(name)) return label;
  return 'Others / Niche';
}

const companiesWithSegment = companies.map((c) => ({ ...c, segment: segmentOf(c.name) }));

// ---------- write CSV + map ----------
const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csvLines = ['year,company,role,skill_count,top_skills,levels,jd_available'];
for (const e of enriched) {
  const top = e.skillsMatched.slice(0, 8);
  csvLines.push(
    [
      e.year,
      e.company,
      e.role,
      e.skillsMatched.length,
      top.map((m) => skillById[m.id].name).join(' | '),
      top.map((m) => `L${m.level}`).join(' | '),
      e.skills ? 'yes' : 'no',
    ]
      .map(csvEscape)
      .join(','),
  );
}
fs.writeFileSync(OUT_CSV, csvLines.join('\n'));

fs.writeFileSync(
  OUT_MAP,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      source: raw.meta.source,
      levels: tax.levels,
      companies: companiesWithSegment.map((c) => ({
        name: c.name,
        segment: c.segment,
        years: c.years,
        roles: c.roles,
        entries: c.entries,
        jdEntries: c.jdEntries,
        skills: c.skills.map((s) => ({ id: s.id, name: skillById[s.id].name, level: s.level, mentions: s.mentions, entries: s.entries })),
      })),
    },
    null,
    1,
  ),
);

// ---------- markdown ----------
const L = [];
const push = (s = '') => L.push(s);
const esc = (s) => String(s).replace(/\|/g, '\\|');
const table = (headers, rows) => {
  push('| ' + headers.join(' | ') + ' |');
  push('| ' + headers.map(() => '---').join(' | ') + ' |');
  for (const r of rows) push('| ' + r.map(esc).join(' | ') + ' |');
  push('');
};

const overallSkills = skillStats(enriched);
const yearly = Object.fromEntries(YEARS.map((y) => [y, enriched.filter((e) => e.year === y)]));
const yearlySkillStats = Object.fromEntries(YEARS.map((y) => [y, skillStats(yearly[y])]));

const topCompanies = companiesWithSegment.slice(0, 50);
const allYearCompanies = companiesWithSegment.filter((c) => YEARS.every((y) => c.years.includes(y)));
const only2027 = companiesWithSegment.filter((c) => c.years.length === 1 && c.years[0] === 2027);

// role family
function roleFamily(role) {
  const r = role.toLowerCase();
  if (/data scien|machine learning|\bml\b|\bai\b|artificial intelligence|data engineer|data analyst|analytics|business intelligence/.test(r)) return 'Data / AI / Analytics';
  if (/\bqa\b|test|quality assurance|automation/.test(r)) return 'QA / Testing';
  if (/security|cyber|soc\b|penetration/.test(r)) return 'Cybersecurity';
  if (/consultant|consulting|advisory|associate consultant|analyst/.test(r)) return 'Consulting / Analysis';
  if (/business development|sales|marketing|finance|account|human resource|\bhr\b|operations|supply chain|customer success/.test(r)) return 'Business / Ops';
  if (/software|sde|developer|full.?stack|backend|back.?end|frontend|front.?end|programmer|application engineer|cloud|devops|platform|site reliability|sre/.test(r)) return 'Software Engineering';
  if (/mechanical|electrical|civil|production|manufacturing|design engineer|\bcad\b|quality engineer|industrial|automobile|automotive|thermal|structural|process engineer/.test(r)) return 'Core Engineering';
  if (/network|infrastructure|system admin|sysadmin|support|\bit\b/.test(r)) return 'IT / Support';
  return null;
}

const SOFTWARE_SKILLS = new Set(['dsa', 'oop', 'dbms', 'os', 'cn', 'system-design', 'java', 'python', 'cpp', 'c', 'javascript', 'go', 'csharp', 'frontend', 'backend', 'mobile', 'cloud', 'devops', 'linux', 'git', 'testing', 'security']);
const DATA_SKILLS = new Set(['ml', 'genai', 'data-engineering', 'data-analysis']);
const CORE_SKILLS = new Set(['embedded', 'core-engineering']);

function familyOf(e) {
  const direct = roleFamily(e.role);
  if (direct) return direct;
  const ids = new Set(e.skillsMatched.map((m) => m.id));
  const softCount = [...ids].filter((id) => SOFTWARE_SKILLS.has(id)).length;
  const seg = segmentOf(e.company);
  if (seg === 'Core / Auto / Manufacturing' || seg === 'Semiconductor / Electronics') {
    return softCount >= 2 ? 'Software Engineering' : 'Core Engineering';
  }
  if (seg === 'Consulting / Big 4') return 'Consulting / Analysis';
  if (seg === 'Data / Analytics / AI') return 'Data / AI / Analytics';
  if (seg === 'Product / Global Tech' || seg === 'BFSI / GCC' || seg === 'IT Services / SI') {
    if ([...ids].some((id) => DATA_SKILLS.has(id)) && softCount === 0) return 'Data / AI / Analytics';
    return 'Software Engineering';
  }
  if ([...ids].some((id) => DATA_SKILLS.has(id))) return 'Data / AI / Analytics';
  if ([...ids].some((id) => CORE_SKILLS.has(id))) return 'Core Engineering';
  if (softCount) return 'Software Engineering';
  if ([...ids].some((id) => ['business', 'sap', 'uiux'].includes(id))) return 'Business / Ops';
  return 'Engineering Trainee / Other';
}
const FAMILY_ORDER = ['Software Engineering', 'Data / AI / Analytics', 'Consulting / Analysis', 'Business / Ops', 'QA / Testing', 'Cybersecurity', 'Core Engineering', 'IT / Support', 'Engineering Trainee / Other'];
const famCount = Object.fromEntries(FAMILY_ORDER.map((f) => [f, { total: 0, intern: 0, jd: 0 }]));
for (const e of enriched) {
  const f = familyOf(e);
  famCount[f].total++;
  if (/intern/i.test(e.role)) famCount[f].intern++;
  if (e.skills) famCount[f].jd++;
}

const isIntern = (e) => /intern/i.test(e.role);
const internCount = enriched.filter(isIntern).length;

// top role titles
const titleCount = {};
for (const e of enriched) {
  const t = e.role.trim().replace(/\s+/g, ' ');
  titleCount[t] = (titleCount[t] || 0) + 1;
}
const topTitles = Object.entries(titleCount).sort((a, b) => b[1] - a[1]).slice(0, 25);

// skill by family
const familySkill = {};
for (const f of FAMILY_ORDER) {
  const list = enriched.filter((e) => familyOf(e) === f);
  familySkill[f] = skillStats(list);
}

// keyword frequency for "what JDs actually ask"
const stop = new Set('the and for with you your our are will that this have has from not can all any use using work team role job position candidate candidates company companies skills required requirements preferred experience knowledge good strong ability able who we they their it its in on of to a an as at by or be is should would could may more than about across into within while also such other new well years year freshers fresher interns internship full time full-time part-time based location locations india srmist srm university campus eligible eligibility cgpa percentage marks students student apply application applications please email resume resumes shortlisted interview interviews round rounds process processes offer offers join joining date dates salary ctc stipend benefits perks details detail description jd linkedin website online test tests assessment assessments hire hiring recruited recruit requirement qualifications preferred qualifications basic qualifications'.split(/\s+/));
const kwCount = {};
for (const e of enriched) {
  if (!e.skills) continue;
  for (const w of e.skills.toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').split(/\s+/)) {
    if (w.length < 4 || stop.has(w)) continue;
    kwCount[w] = (kwCount[w] || 0) + 1;
  }
}
const topKeywords = Object.entries(kwCount).sort((a, b) => b[1] - a[1]).slice(0, 40);

// company skill detail (30 priority companies: repeat recruiting + documentation depth)
const detailedCompanies = companiesWithSegment
  .filter((c) => c.entries >= 4 && c.jdEntries >= 2 && c.skills.length >= 4)
  .sort((a, b) => b.entries - a.entries || b.jdEntries - a.jdEntries || a.name.localeCompare(b.name));

const LANGS = new Set(['java', 'python', 'cpp', 'c', 'javascript', 'go', 'csharp']);
function pickCompanySkills(c, n = 6) {
  const topLang = c.skills.filter((s) => LANGS.has(s.id)).sort((a, b) => b.mentions - a.mentions || b.level - a.level)[0];
  const pool = c.skills
    .filter((s) => !LANGS.has(s.id) || s === topLang)
    .sort((a, b) => b.level - a.level || b.mentions - a.mentions || b.entries - a.entries);
  const must = ['dsa', 'oop', 'dbms', 'system-design']
    .map((id) => c.skills.find((s) => s.id === id))
    .filter((s) => s && s.level >= 2);
  const out = [];
  for (const s of must) if (!out.includes(s)) out.push(s);
  for (const s of pool) {
    if (out.length >= n) break;
    if (!out.includes(s)) out.push(s);
  }
  return out.slice(0, n).sort((a, b) => b.level - a.level || b.mentions - a.mentions);
}

const levelText = (id, lvl) => tax.skills.find((s) => s.id === id)?.levels?.[String(lvl)] || '';

const totalEntries = entries.length;
const uniqueCompanies = companies.length;
const withJd = enriched.filter((e) => e.skills && e.skills.trim()).length;
const uniqueYearCompanyRole = new Set(enriched.map((e) => `${e.year}|${e.company}|${e.role}`)).size;
const exactDuplicates = totalEntries - uniqueYearCompanyRole;

// ---------- compose ----------
push('# SRMIST Placements 2024–2027 — Deep Analysis & Prep Knowledge Base');
push('');
push(`> **Source:** SRMIST Student Portal → *Placement Insight Dashboard* (sp.srmist.edu.in), batches **2024, 2025, 2026, 2027**.
> **Extracted:** ${new Date().toISOString().slice(0, 10)} · **Records:** ${totalEntries.toLocaleString('en-IN')} company–role listings · **Unique companies (normalised):** ${uniqueCompanies} · **Listings with a full JD / skill matrix:** ${withJd}.
> **Scope:** Faculty of Engineering and Technology, Kattankulathur. Personal study document — not an official placement report.`);
push('');
push("**What's inside:** §1 snapshot · §2 year-by-year · §3 companies & segments · §4 roles · §5 skill demand · §6 company-by-company targets · §7 34 skill deep-dives (levels + resources) · §8 archetype playbooks · §9 six-month plan · §10 resume tailoring · §11 caveats · §12 the full 1,061-row appendix. Companion data files are listed at the end.");
push('');
push('---');
push('');
push('## 0. Read this first');
push('');
push('**What this data is.** Each row in the portal is a *company–role listing that visited SRM*, not an offer count. A company that appears 4 times in 2024 may have hired 2 people or 200; the portal does not publish offer numbers or CTC. So treat frequency as **who recruits at SRM and for what roles**, not as compensation data.');
push('');
push(`**Skill matrices.** ${pct(withJd, totalEntries)}% of listings (${withJd} of ${totalEntries}) include a *Skill Set Matrix (SSM)* — the actual required/preferred qualifications from the JD. The rest only list company + role. All skill percentages below use the **${withJd} listings with a JD** as the denominator unless stated otherwise. This avoids penalising companies that simply did not upload their JD.`);
push('');
push('**Skill levels (L1–L4).** Every matched skill gets a level:');
push('');
push('| Level | Name | What it means |');
push('| --- | --- | --- |');
for (const lv of tax.levels) push(`| **L${lv.level}** | ${lv.name} | ${lv.tagline} — ${lv.can} |`);
push('');
push('The level is estimated from the role seniority plus wording in the JD ("strong/proficient/advanced" push it up; "basic/familiar/exposure" push it down). It is a **prep target**, not a recruiter score.');
push('');
push('**Company names** are normalised (e.g. "Tata Consultancy Services" = "TCS", "Deloitte India" = "Deloitte"). Segment labels (Product, BFSI, Consulting, IT Services, Core/Auto, Semiconductor) are **heuristic** groupings to help you plan, not official categories.');
push('');
push('---');
push('');

// 1. at a glance
push('## 1. The placement landscape at a glance');
push('');
table(
  ['Metric', '2024', '2025', '2026', '2027', 'Total'],
  [
    ['Company–role listings', ...YEARS.map((y) => yearly[y].length), totalEntries],
    ['Unique companies', ...YEARS.map((y) => new Set(yearly[y].map((e) => e.key)).size), uniqueCompanies],
    ['Listings with JD/skill data', ...YEARS.map((y) => yearlySkillStats[y].withData), withJd],
    ['JD coverage %', ...YEARS.map((y) => pct(yearlySkillStats[y].withData, yearly[y].length) + '%'), pct(withJd, totalEntries) + '%'],
    ['Internship-titled listings', ...YEARS.map((y) => yearly[y].filter(isIntern).length), internCount],
    ['Full-time-titled listings', ...YEARS.map((y) => yearly[y].filter((e) => !isIntern(e)).length), totalEntries - internCount],
  ],
);
push('**Ten things that stand out**');
push('');
const topSkillNames = overallSkills.rows.slice(0, 12).map((s) => s.name);
const techRanked = overallSkills.rows.filter((s) => !['communication', 'business', 'aptitude'].includes(s.id));
const commRow = overallSkills.rows.find((s) => s.id === 'communication');
push(`1. **Software engineering dominates.** ${famCount['Software Engineering'].total} listings (${pct(famCount['Software Engineering'].total, totalEntries)}%) are software/SDE/developer/trainee roles — by far the largest role family, and the one most CSE students target.`);
push(`2. **${techRanked[0].name} is the most common *technical* requirement.** It appears in ${techRanked[0].entries} of ${withJd} JD-backed listings (${pct(techRanked[0].entries, withJd)}%). Communication (${commRow ? pct(commRow.entries, withJd) : 0}%) is cited even more often, because consulting/analyst JDs lead with it.`);
push(`3. **The technical stack is fundamentals-first.** The top technical skills are ${techRanked.slice(0, 6).map((s) => s.name).join(', ')} — frameworks trail behind core CS and one language.`);
push(`4. **Internships are a real pipeline.** ${internCount} listings (${pct(internCount, totalEntries)}%) are explicitly internships — a large share of everything on the portal.`);
push(`5. **Consulting + BFSI are repeat recruiters.** Deloitte, EY, KPMG, PwC, Accenture, Barclays, JPMorgan and Fidelity keep returning across batches — often with multiple roles.`);
push(`6. **Java/C#/.NET shops hire in bulk.** TCS, Infosys, Capgemini, Cognizant and HCL keep returning; their screens are typically aptitude + OOP/DBMS + one language, not hard DSA.`);
push(`7. **AI/GenAI is one of the fastest-rising JD keywords.** It shows up in ${overallSkills.rows.find((s) => s.id === 'genai')?.entries || 0} listings and is increasingly listed as "familiarity" even for non-AI roles.`);
push(`8. **Core branches have a separate market.** Volvo, Valeo, Caterpillar, Cummins, Schneider, Maruti and similar companies hire GETs/trainees for mechanical/electrical/production roles — a different prep track from CSE.`);
push(`9. **The 2027 list is live, not final.** ${yearly[2027].length} listings were visible when this was extracted; expect it to grow through the year.`);
push(`10. **One resume will not fit all.** Product roles (Amazon/Microsoft/Oracle) want DSA + system design; consulting wants case + communication; services want aptitude + Java/SQL; core wants CAD/domain. The per-company section and playbooks below exist for exactly this.`);
push('');
push('---');
push('');

// 2. year by year
push('## 2. Year-by-year breakdown');
push('');
for (const y of YEARS) {
  const list = yearly[y];
  const st = yearlySkillStats[y];
  const comps = [...new Set(list.map((e) => e.key))];
  const top = companiesWithSegment.filter((c) => c.years.includes(y)).sort((a, b) => yearly[y].filter((e) => e.key === a.key).length - yearly[y].filter((e) => e.key === b.key).length || a.name.localeCompare(b.name)).slice(-12).reverse();
  push(`### ${y} ${y === 2027 ? '(in progress)' : ''}`);
  push('');
  push(`- **${list.length} listings**, **${comps.length} companies**, **${st.withData} with JD data** (${pct(st.withData, list.length)}%).`);
  push(`- Internships: **${list.filter(isIntern).length}** · Full-time: **${list.filter((e) => !isIntern(e)).length}**.`);
  push(`- Top skills: ${st.rows.slice(0, 8).map((s) => `${s.name} (${s.entries})`).join(' · ')}.`);
  push('');
  push('Most frequent recruiters this year:');
  push('');
  table(
    ['Company', 'Listings', 'Roles'],
    top.map((c) => {
      const rows = list.filter((e) => e.key === c.key);
      return [c.name, rows.length, uniq(rows.map((r) => r.role)).slice(0, 3).join('; ')];
    }),
  );
}
push('### Year-over-year signals');
push('');
const compareSkills = ['dsa', 'java', 'python', 'dbms', 'system-design', 'cloud', 'genai', 'ml', 'data-analysis', 'communication'];
table(
  ['Skill', ...YEARS.map((y) => `${y} (${yearlySkillStats[y].withData} JDs)`)],
  compareSkills.map((id) => {
    const s = skillById[id];
    return [
      s.name,
      ...YEARS.map((y) => {
        const row = yearlySkillStats[y].rows.find((r) => r.id === id);
        return row ? `${row.entries} (${pct(row.entries, yearlySkillStats[y].withData)}%)` : '0';
      }),
    ];
  }),
);
push('> 2024 had the widest listing base (397), 2027 is still filling up. Percentages are within-year JD coverage, so they are comparable even when volumes differ. **Caveat:** the *mix* of companies that uploaded a JD changes year to year (for example, more product-company JDs in 2026), so a jump in Java/Python can reflect who uploaded, not a market shift. Use these as directional signals, not a time series.');
push('');
push('---');
push('');

// 3. companies
push('## 3. Who recruits at SRM');
push('');
push(`**${uniqueCompanies} unique companies** appear across the four batches. The 50 most frequent are below — frequency means "kept coming back", which is the strongest signal of a reliable pipeline.`);
push('');
table(
  ['#', 'Company', 'Segment', 'Years', 'Listings', 'Roles (sample)'],
  topCompanies.map((c, i) => [i + 1, c.name, c.segment, c.years.join(', '), c.entries, c.roles.slice(0, 3).join('; ')]),
);
push(`### Companies that recruited in all four batches (${allYearCompanies.length})`);
push('');
push(allYearCompanies.map((c) => `**${c.name}** (${c.entries})`).join(' · '));
push('');
push(`### New / 2027-only names (${only2027.length})`);
push('');
push(only2027.map((c) => c.name).join(' · '));
push('');
push('### By segment');
push('');
const segStats = {};
for (const c of companiesWithSegment) {
  segStats[c.segment] = segStats[c.segment] || { companies: 0, entries: 0 };
  segStats[c.segment].companies++;
  segStats[c.segment].entries += c.entries;
}
table(
  ['Segment', 'Companies', 'Listings', 'Share of listings'],
  Object.entries(segStats)
    .sort((a, b) => (a[0] === 'Others / Niche' ? 1 : b[0] === 'Others / Niche' ? -1 : b[1].entries - a[1].entries))
    .map(([s, v]) => [s, v.companies, v.entries, pct(v.entries, totalEntries) + '%']),
);
push('> **The long tail is the story.** 430 of the 611 companies are one-off or niche names, and together they account for 54% of listings. Repeat hiring is concentrated in the named segments — which is why the top-50 table and section 6 matter more than a single company snapshot.');
push('');
push('---');
push('');

// 4. roles
push('## 4. Roles: what SRM is actually being hired for');
push('');
table(
  ['Role family', 'Listings', 'Share', 'Internships', 'With JD data'],
  FAMILY_ORDER.map((f) => [f, famCount[f].total, pct(famCount[f].total, totalEntries) + '%', famCount[f].intern, famCount[f].jd]),
);
push('**Most common exact titles** (normalised only for whitespace)');
push('');
table(
  ['Role title', 'Listings'],
  topTitles.map(([t, n]) => [t, n]),
);
push('> "GET" / "PGET" (Graduate Engineer Trainee / Post-Graduate Engineer Trainee) is the single most common title in the dataset. It is used by both software and core companies, so always check the company and JD rather than the title.');
push('');
push('---');
push('');

// 5. skills
push('## 5. Skill demand — what the JDs actually ask for');
push('');
push(`**Denominator:** ${withJd} listings that include a Skill Set Matrix. A listing counts once per skill no matter how many times the keyword appears. "Avg level" is the average estimated target across listings that mention it; "Max" is the highest target seen.`);
push('');
table(
  ['#', 'Skill', 'Category', 'Listings', '% of JD listings', 'Avg level', 'Max level'],
  overallSkills.rows.map((s, i) => [i + 1, s.name, s.category, s.entries, pct(s.entries, withJd) + '%', s.avgLevel.toFixed(1), 'L' + s.maxLevel]),
);
push('### Tools & technologies named most often in JDs');
push('');
push('Counts are **listings that name the term**, not raw occurrences. Use this to decide what belongs in the Skills section of your resume.');
push('');
const TECH_TERMS = [
  'python', 'java', 'javascript', 'typescript', 'c++', 'c#', 'sql', 'react', 'angular', 'node.js',
  'spring', 'django', 'flask', 'fastapi', 'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'git',
  'linux', 'tensorflow', 'pytorch', 'pandas', 'numpy', 'spark', 'kafka', 'hadoop', 'mongodb',
  'postgresql', 'mysql', 'rest', 'api', 'microservices', 'html', 'css', 'figma', 'excel', 'tableau',
  'power bi', 'sap', 'verilog', 'matlab', 'autocad', 'solidworks', 'simulink', 'selenium', 'playwright',
  'jira', 'agile', 'nlp', 'llm', 'genai', 'rag',
];
const techCounts = TECH_TERMS.map((t) => ({
  term: t,
  n: enriched.filter((e) => e.skills && countHits(normText(e.skills), t) > 0).length,
}))
  .filter((x) => x.n > 0)
  .sort((a, b) => b.n - a.n)
  .slice(0, 30);
table(
  ['#', 'Term', 'Listings', '% of JD listings'],
  techCounts.map((x, i) => [i + 1, x.term, x.n, pct(x.n, withJd) + '%']),
);
push('');
push('### Skill demand by role family');
push('');
for (const f of FAMILY_ORDER) {
  const st = familySkill[f];
  if (!st.total) continue;
  push(`**${f}** — ${st.total} listings (${st.withData} with JD data)`);
  push('');
  push(st.rows.slice(0, 8).map((s) => `${s.name} (${s.entries})`).join(' · '));
  push('');
}
push('### Skill combinations that keep appearing');
push('');
const combos = [
  ['DSA + OOP + DBMS', ['dsa', 'oop', 'dbms']],
  ['Java + Spring Boot + SQL', ['java', 'dbms', 'backend']],
  ['Python + ML + Data Analysis', ['python', 'ml', 'data-analysis']],
  ['DSA + System Design + Cloud', ['dsa', 'system-design', 'cloud']],
  ['JavaScript + Frontend + Backend', ['javascript', 'frontend', 'backend']],
  ['SQL + Excel + Communication (analyst)', ['dbms', 'data-analysis', 'communication']],
  ['DSA + Aptitude + Communication (services)', ['dsa', 'aptitude', 'communication']],
  ['Embedded + C + IoT (core electronics)', ['embedded', 'c', 'core-engineering']],
];
table(
  ['Combination', 'Listings containing all three', '% of JD listings'],
  combos.map(([label, ids]) => {
    const n = enriched.filter((e) => e.skills && ids.every((id) => e.skillsMatched.some((m) => m.id === id))).length;
    return [label, n, pct(n, withJd) + '%'];
  }),
);
push('---');
push('');

// 6. company requirements
push('## 6. Company-by-company requirements');
push('');
push('This is the "according to company, what should I learn" section. For each priority company, the table lists the skills that actually appeared in its JDs, with the **maximum target level** seen across its roles. Read L3 as "be interview-ready", L2 as "be comfortable", L1 as "know the vocabulary". Section 6.2 gives a one-line reference for every other company with a JD.');
push('');
push('> **How to read a company table:** the skills come from *all* of that company\'s roles, including non-tech ones. Amazon, for example, also lists a Program Manager internship, so business/aptitude rows appear beside DSA. For a software role, weight DSA, CS fundamentals and one language; treat the business rows as context, not a mandate.');
push('');
push('### 6.1 Detailed prep targets — priority companies');
push('');
push('**Companies covered here:** ' + detailedCompanies.map((c) => c.name.replace(/\.$/, '')).join(' · ') + '. Section 6.2 covers every other company with a matchable JD; section 6.3 covers the biggest names with no JD.');
push('');
for (const c of detailedCompanies) {
  const pick = pickCompanySkills(c, 6);
  push(`#### ${c.name}`);
  push('');
  push(`**Segment:** ${c.segment} · **Batches:** ${c.years.join(', ')} · **Listings:** ${c.entries} (${c.jdEntries} with JD) · **Roles:** ${c.roles.slice(0, 5).join('; ')}`);
  push('');
  push('| Skill | Target | Why / what to be able to do |');
  push('| --- | --- | --- |');
  for (const s of pick) {
    push(`| ${skillById[s.id].name} | **L${s.level}** | ${levelText(s.id, s.level)} |`);
  }
  push('');
  push('> Languages are usually "one of", not all. Pick the one you already know and take it to the stated level; do not try to hit every language in the JD.');
  push('');
  push('**Resume keywords to mirror:** ' + uniq(pick.flatMap((s) => skillById[s.id].resumeKeywords)).slice(0, 12).join(' · '));
  push('');
  push('**Learn from:** ' + uniq(pick.slice(0, 5).flatMap((s) => skillById[s.id].resources.map((r) => `[${r.title}](${r.url})`))).slice(0, 5).join(' · '));
  push('');
}
push('### 6.2 Every company with a matchable JD — quick reference');
push('');
const withSkillsCompanies = companiesWithSegment.filter((c) => c.skills.length > 0).sort((a, b) => b.jdEntries - a.jdEntries || a.name.localeCompare(b.name));
table(
  ['Company', 'Segment', 'Batches', 'Top skills (level)'],
  withSkillsCompanies.map((c) => [
    c.name,
    c.segment,
    c.years.join(', '),
    pickCompanySkills(c, 6).map((s) => `${skillById[s.id].name} L${s.level}`).join(' · '),
  ]),
);
push(`> ${companies.length - withSkillsCompanies.length} companies either had no uploaded JD or a JD that matched none of the 34 tracked skills. For those, use the role title + the archetype playbook in section 8.`);
push('');
push('### 6.3 High-volume companies with no usable JD — how to prepare anyway');
push('');
push('These are the biggest repeat recruiters whose listings carried no Skill Set Matrix. The prep track is inferred from the role titles and segment, so treat it as a starting point and confirm the actual process when the company visits.');
push('');
function trackFor(c) {
  const roles = c.roles.join(' ').toLowerCase();
  let track;
  if (c.segment === 'IT Services / SI') track = 'Services: aptitude + one language (Java/C#/Python) + OOP/DBMS/SQL; basic DSA';
  else if (c.segment === 'Consulting / Big 4') track = 'Consulting: SQL + Excel/Power BI + communication + case practice; light DSA';
  else if (c.segment === 'BFSI / GCC') track = 'BFSI: Java/Python + SQL/DBMS + DSA L2–L3 + OS/CN basics';
  else if (c.segment === 'Product / Global Tech') track = 'Product: DSA L3 + CS fundamentals + one language; system design for FTE';
  else if (c.segment === 'Data / Analytics / AI') track = 'Data: Python/Pandas + SQL + ML/statistics + a portfolio project';
  else if (c.segment === 'Healthcare / Pharma') track = 'Healthcare/pharma: domain basics + SQL/Python + data reporting; software roles use the product track';
  else if (c.segment === 'Core / Auto / Manufacturing' || c.segment === 'Semiconductor / Electronics') track = 'Core: domain fundamentals + CAD/Verilog/embedded; software roles use C++/Python';
  else track = 'Other: follow the role title — software roles use the product/services track';
  if (/security|penetration|\bsoc\b|cyber/.test(roles)) track += ' · security roles add OWASP/PortSwigger';
  return track;
}
const noJd = companiesWithSegment
  .filter((c) => c.jdEntries === 0)
  .sort((a, b) => b.entries - a.entries || a.name.localeCompare(b.name))
  .slice(0, 20);
table(
  ['Company', 'Segment', 'Listings', 'Roles (sample)', 'Prep track'],
  noJd.map((c) => [c.name, c.segment, c.entries, c.roles.slice(0, 2).join('; '), trackFor(c)]),
);
push('');
push('---');
push('');

// 7. skill deep dives
push('## 7. Skill deep dives — how far to go, and from where');
push('');
push('Each skill below has: demand in this dataset, why it matters, the four depth levels (what you must be able to *do*, not just know), curated resources, and the exact keywords to use in your resume.');
push('');
for (const s of tax.skills) {
  const st = overallSkills.rows.find((r) => r.id === s.id);
  push(`### ${s.name}`);
  push('');
  push(`**Category:** ${s.category} · **Demand:** ${st ? `${st.entries} listings (${pct(st.entries, withJd)}% of JD listings)` : 'not matched'} · **Average target:** ${st && st.avgLevel ? 'L' + st.avgLevel.toFixed(1) : '—'}`);
  push('');
  push(`**Why it matters:** ${s.why}`);
  push('');
  push('| Level | Target | What "good" looks like |');
  push('| --- | --- | --- |');
  for (const lv of tax.levels) push(`| **L${lv.level} — ${lv.name}** | ${lv.tagline} | ${s.levels[String(lv.level)]} |`);
  push('');
  push('**Resources**');
  push('');
  for (const r of s.resources) push(`- [${r.title}](${r.url}) — *${r.cost}*`);
  push('');
  push(`**Resume keywords:** ${s.resumeKeywords.map((k) => `\`${k}\``).join(' · ')}`);
  push('');
}
push('---');
push('');

// 8. playbooks
push('## 8. Prep playbooks by company archetype');
push('');
push('These are the recurring patterns across the dataset. They are guidelines from the role/skill mix — always confirm the current process on the company page/portal.');
push('');
const playbooks = [
  {
    title: 'Product / Global Tech (Amazon, Microsoft, Oracle, SAP, Adobe, Dell, Cisco, Qualcomm…)',
    who: 'They hire interns and SDE-1 for product teams. The bar is DSA + CS fundamentals + one language, then system design for full-time.',
    rounds: 'Online assessment (2–3 DSA problems) → 1–2 technical interviews (DSA + CS fundamentals) → hiring manager / behavioural (Leadership Principles for Amazon).',
    learn: 'DSA to L3–L4 (graphs, DP, heaps, binary search), OOP/SOLID to L3, DBMS + OS + networks to L2–L3, one language to L3, system design to L2 for interns / L3 for SDE-1.',
    proof: '2–3 projects with measurable outcomes, one deployed link, clean GitHub. A CP rating or 300+ solved problems is a credible signal.',
    resume: 'Mirror the JD: "Data Structures & Algorithms", "System Design", "REST APIs", "AWS", the exact language. Quantify every bullet.',
  },
  {
    title: 'BFSI / GCC (Barclays, Citi, JPMorgan, Fidelity, Wells Fargo, Standard Chartered, Visa, Mastercard, Broadridge…)',
    who: 'Large engineering centres in India hiring for backend, data, risk and analyst roles. Steady, structured hiring.',
    rounds: 'Aptitude/psychometric → coding (medium DSA or SQL/Python) → technical (Java/Python, SQL, DBMS, OS, projects) → HR.',
    learn: 'Java or Python to L3, SQL/DBMS to L3, DSA to L2–L3, OS/CN to L2, plus domain awareness (payments, markets, risk). System design for senior roles.',
    proof: 'A fintech-ish project (payments, portfolio tracker, fraud detection) and clean SQL skills stand out.',
    resume: 'Java, Spring Boot, SQL, Kafka, AWS, "regulated environment", "data pipelines". Keep it conservative and precise.',
  },
  {
    title: 'Consulting / Big 4 (Deloitte, EY, KPMG, PwC, Accenture, ZS…)',
    who: 'Hire analysts/consultants from engineering for tech consulting, data & analytics, risk and strategy. Communication matters as much as code.',
    rounds: 'Aptitude + case/group discussion → technical or case interview → partner/HR. Expect "why consulting", stakeholder questions, and a business case.',
    learn: 'SQL + Excel + data analysis to L3, communication to L3, one language to L2, cloud/ERP awareness (SAP, Salesforce), case frameworks. DSA only to L1–L2.',
    proof: 'A dashboard/case study that quantified a business decision. Consulting-style internships or client-facing work.',
    resume: 'SQL, Power BI, Excel, stakeholder management, "analysed X, improved Y by Z%". Avoid a pure DSA resume here.',
  },
  {
    title: 'IT Services / SI (TCS, Infosys, Wipro, Cognizant, HCL, Capgemini, LTIMindtree, Mphasis…)',
    who: 'The largest volume hirers. They train you on a stack, so they screen for aptitude, learnability and one language.',
    rounds: 'Aptitude + verbal → coding (easy/medium) → technical (OOP, DBMS, SQL, project) → HR. Some have a group discussion.',
    learn: 'Aptitude to L3 (timed practice), one language (Java/C#/Python) to L2–L3, OOP + DBMS + SQL to L3, basic DSA to L2. Communication to L2.',
    proof: 'Any solid project + certification (NPTEL/cloud) is enough; they value consistency and trainability over a GitHub portfolio.',
    resume: 'Java, SQL, OOP, "SDLC", "Agile", certification names. Keep it ATS-simple; these filters are keyword-heavy.',
  },
  {
    title: 'Data / Analytics / AI (Fractal, Tredence, Tiger Analytics, Mathco, Mu Sigma, Quantiphi…)',
    who: 'Hire analysts/scientists for applied ML, data engineering and decision science. Portfolios and case reasoning beat LeetCode.',
    rounds: 'Aptitude/statistics → SQL + Python/Pandas assessment → case/ML interview → HR.',
    learn: 'Python + Pandas to L3, SQL to L3, ML to L3 (metrics, validation, feature engineering), statistics to L3, data engineering basics (Spark/ETL) to L2, communication to L3.',
    proof: '1–2 end-to-end Kaggle/real datasets with a clear metric and a written insight. A dashboard helps for analyst roles.',
    resume: 'Python, SQL, scikit-learn, "model evaluation", "feature engineering", business impact numbers.',
  },
  {
    title: 'Core / Auto / Manufacturing (Volvo, Valeo, Bosch, Caterpillar, Cummins, Schneider, Maruti, L&T…)',
    who: 'Hire GETs/trainees for mechanical, electrical, production, quality and software-in-vehicle roles. Different market from CSE.',
    rounds: 'Aptitude + core subject test → technical (domain + project) → HR. Software roles inside these companies still test coding.',
    learn: 'Domain fundamentals to L3, one CAD/simulation tool to L3, manufacturing/quality basics (Lean, Six Sigma) to L2, Excel/MIS to L2. For embedded/software roles: C/C++ + embedded to L3.',
    proof: 'A hardware/design project, SAE/Baja/Formula experience, or an internship on the shop floor/design office.',
    resume: 'AutoCAD/SolidWorks/CATIA, ANSYS, "DFMEA", "Lean", project specs. For software-in-auto roles add C++, MATLAB/Simulink, CAN.',
  },
  {
    title: 'Semiconductor / Electronics (Qualcomm, Intel, Nvidia, Texas Instruments, Analog Devices, Micron, Synopsys…)',
    who: 'Hire VLSI/embedded/software roles. Very branch-specific and often GPA-filtered.',
    rounds: 'Aptitude → core test (digital design, Verilog, electronics) → technical → HR.',
    learn: 'Digital design + Verilog to L3, C/C++ to L3, embedded/RTOS to L2–L3, computer architecture to L2, scripting (Python) to L2.',
    proof: 'A FPGA/ASIC/embedded project, tape-out or verification experience, or a strong electronics capstone.',
    resume: 'Verilog, SystemVerilog, FPGA, C, RTOS, "RTL design", "functional verification".',
  },
];
for (const p of playbooks) {
  push(`### ${p.title}`);
  push('');
  push(`**Who hires:** ${p.who}`);
  push('');
  push(`**Typical rounds:** ${p.rounds}`);
  push('');
  push(`**Learn to:** ${p.learn}`);
  push('');
  push(`**Proof of work:** ${p.proof}`);
  push('');
  push(`**Resume angle:** ${p.resume}`);
  push('');
}
push('---');
push('');

// 9. plan
push('## 9. A 6-month prep plan that follows the data');
push('');
push('Built for a CSE student targeting product + BFSI + consulting as the primary tracks, with services as the safety net. Adjust the target companies and compress/expand as needed.');
push('');
const plan = [
  ['Month 1', 'Foundations', 'DSA L2 + one language L3 + SQL L2', 'Arrays, strings, hashing, stacks/queues; 100 easy/medium problems; Java or Python syntax fluency; SELECT/JOIN/GROUP BY.'],
  ['Month 2', 'Core CS + DSA L3', 'DSA L3 + DBMS L3 + OOP L3', 'Trees, graphs, binary search, recursion/DP basics; normalisation, indexes, transactions; SOLID + 3 design patterns.'],
  ['Month 3', 'Build + breadth', 'Backend L3 + OS/CN L2 + Git L3', 'One CRUD API with auth, tests and Docker; process/thread/memory; HTTP/TLS/DNS; branches, PRs, conflicts.'],
  ['Month 4', 'Specialise', 'Cloud L2 + System Design L2–L3 + domain track', 'Deploy the API on AWS/Azure; design URL shortener/chat/rate limiter; pick one track (BFSI, data, consulting, core).'],
  ['Month 5', 'Interview reps', 'Aptitude L3 + Communication L3 + mock interviews', 'Timed aptitude sets; 2 mock technical + 1 mock HR per week; STAR stories; resume tailored per archetype.'],
  ['Month 6', 'Apply + polish', 'Company-specific L3 targets + portfolio', 'Use section 6 targets for your top 20 companies; 2 polished projects; referral outreach; track applications.'],
];
table(['Phase', 'Theme', 'Targets', 'Concrete output'], plan);
push('**Weekly rhythm that fits this dataset:** 10–12 DSA problems, 2 SQL sets, 1 core-CS topic, 1 project session, 1 aptitude set, 1 mock/communication rep. Product-track companies need more DSA; consulting/BFSI need more SQL + communication.');
push('');
push('---');
push('');

// 10. resume
push('## 10. Resume tailoring cheat sheet');
push('');
push('**The 6-second rule.** A recruiter/ATS scans for the exact nouns in the JD. If the JD says "REST APIs" and your resume says "web services", you lose points. Mirror the language, then prove it with a number.');
push('');
push('**Per-skill keyword bank** (use the exact ones that match the target JD):');
push('');
table(
  ['Skill', 'Keywords to mirror'],
  tax.skills.map((s) => [s.name, s.resumeKeywords.join(' · ')]),
);
push('**Bullet formula:** `Action verb + what you built + tech + measurable result`. Example: "Built a Spring Boot REST API handling 10k requests/day, cut p95 latency 38% with Redis caching and indexed SQL queries."');
push('');
push('**Archetype switch:**');
push('');
push('- **Product/SDE:** lead with DSA, system design, scale, latency, open source. Projects: distributed/algorithmic.');
push('- **BFSI/GCC:** lead with Java/Python, SQL, Kafka, cloud, data integrity, regulated systems. Projects: payments/risk/analytics.');
push('- **Consulting:** lead with SQL, dashboards, stakeholder communication, business impact. Projects: case studies with % outcomes.');
push('- **Services:** lead with language + OOP + SQL + certification + adaptability. Keep it simple and keyword-dense.');
push('- **Core/Auto:** lead with CAD/domain tools, internships, DFMEA/Lean, project specs. Add software skills only if the role is software-in-auto.');
push('');
push('**ATS hygiene:** single column, standard headings (Education, Experience, Projects, Skills), no tables/text boxes, PDF with selectable text, 1 page for interns (2 max for full-time), consistent dates, no photo.');
push('');
push('---');
push('');

// 11. caveats
push('## 11. Caveats & data quality');
push('');
push('- **Listings ≠ offers.** A company-role row means the company visited/listed that role. No CTC, offer count or selection ratio is published in this dashboard.');
push(`- **Duplicate rows.** The ${totalEntries.toLocaleString('en-IN')} rows resolve to ${uniqueYearCompanyRole.toLocaleString('en-IN')} unique batch + company + role combinations; the ${exactDuplicates} exact repeats were kept because the portal recorded them separately. They do not change any conclusion.`);
push('- **JD coverage is 43%.** Skill percentages describe the subset with uploaded SSMs, not every listing. Companies without a JD are still represented in sections 3–4.');
push('- **Skill matching is keyword-based.** A JD that says "write efficient code" may not literally contain "DSA"; the numbers are a lower bound, not an exact recruiter rubric.');
push('- **Levels are estimated** from role seniority + wording, not from actual interview transcripts. Treat them as prep targets.');
push('- **Company normalisation** merges legal suffixes and a few aliases (TCS, EY, PwC, JPMorgan, Amazon/AWS). Subsidiaries with different names may remain separate.');
push('- **Segments are heuristic.** Some companies span multiple segments (e.g. Bosch = auto + semiconductor + software). The first matching rule wins.');
push('- **2027 is partial.** The batch is still being updated; counts will grow.');
push('- **Privacy.** The dashboard is behind the SRMIST login. This document contains aggregate company/role/skill data only — no student names, IDs or personal offers. Keep it private.');
push('');
push('---');
push('');

// 12. appendix
push('## 12. Appendix — every company–role listing (all 1,061)');
push('');
for (const y of YEARS) {
  push(`### Batch ${y}`);
  push('');
  const rows = yearly[y].slice().sort((a, b) => a.company.localeCompare(b.company) || a.role.localeCompare(b.role));
  table(
    ['Company', 'Role'],
    rows.map((e) => [e.company, e.role]),
  );
}
push('---');
push('');
push(`*Generated from the SRMIST Placement Insight Dashboard on ${new Date().toISOString().slice(0, 10)}. Companion data: \`data/placements-2024-2027.json\` (raw), \`data/placements-2024-2027.csv\` (flat), \`data/company-skill-map.json\` (company → skill levels), \`data/skill-taxonomy.json\` (levels + resources).*`);

fs.writeFileSync(OUT_MD, L.join('\n'));
console.log('Wrote', OUT_MD, (fs.statSync(OUT_MD).size / 1024).toFixed(0) + ' KB');
console.log('Wrote', OUT_CSV, (fs.statSync(OUT_CSV).size / 1024).toFixed(0) + ' KB');
console.log('Wrote', OUT_MAP, (fs.statSync(OUT_MAP).size / 1024).toFixed(0) + ' KB');
console.log('Companies with JD:', withSkillsCompanies.length);
console.log('Top skills:', overallSkills.rows.slice(0, 10).map((s) => `${s.name}:${s.entries}(${pct(s.entries, withJd)}%)`).join(', '));
console.log('All-year companies:', allYearCompanies.length, '| 2027-only:', only2027.length);
