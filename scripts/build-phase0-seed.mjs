import fs from 'node:fs';
import path from 'node:path';

/**
 * Builds the Phase 0 seed files from the existing placement dataset.
 *
 * Inputs:
 *   data/placements-2024-2027.json  raw portal rows
 *   data/company-skill-map.json     canonical companies + JD-derived skills
 *   data/skill-taxonomy.json        34 skills, levels, resources
 *   data/company-overrides.json     hand-checked names/aliases/tiers
 *   data/comp-bands.json            documented package rows (partial)
 *   data/eligibility.json           documented eligibility rows (partial)
 *
 * Output: db/seed/*.json (consumed by api/app/db_setup.py)
 */

const ROOT = 'D:/Resume Tailor';
const DATA = path.join(ROOT, 'data');
const OUT = path.join(ROOT, 'db', 'seed');

const raw = JSON.parse(fs.readFileSync(path.join(DATA, 'placements-2024-2027.json'), 'utf8'));
const skillMap = JSON.parse(fs.readFileSync(path.join(DATA, 'company-skill-map.json'), 'utf8'));
const taxonomy = JSON.parse(fs.readFileSync(path.join(DATA, 'skill-taxonomy.json'), 'utf8'));
const overrides = JSON.parse(fs.readFileSync(path.join(DATA, 'company-overrides.json'), 'utf8'));
const compBands = JSON.parse(fs.readFileSync(path.join(DATA, 'comp-bands.json'), 'utf8'));
const eligibility = JSON.parse(fs.readFileSync(path.join(DATA, 'eligibility.json'), 'utf8'));

// Keep this in sync with scripts/build-report.mjs. The report and the seed must
// use identical company keys or the company list will silently drift.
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

function roleFamily(role) {
  const r = role.toLowerCase();
  if (/data scien|machine learning|\bml\b|\bai\b|artificial intelligence|data engineer|data analyst|analytics|business intelligence/.test(r)) return 'Data / AI / Analytics';
  if (/\bqa\b|test|quality assurance|automation/.test(r)) return 'QA / Testing';
  if (/security|cyber|soc\b|penetration/.test(r)) return 'Cybersecurity';
  if (/consultant|consulting|advisory|associate consultant|analyst/.test(r)) return 'Consulting / Analysis';
  if (/business development|\bbd\b|sales|marketing|finance|account|human resource|\bhr\b|operations|supply chain|customer success/.test(r)) return 'Business / Ops';
  if (/software|sde|developer|full.?stack|backend|back.?end|frontend|front.?end|programmer|application engineer|cloud|devops|platform|site reliability|sre|web development|web developer|app development|software development|information technology|data & technology|data and technology|embedded|firmware/.test(r)) return 'Software Engineering';
  if (/mechanical|electrical|civil|production|manufacturing|design engineer|\bcad\b|quality engineer|industrial|automobile|automotive|thermal|structural|process engineer|product design|physical design|\brtl\b|\basic\b|hardware/.test(r)) return 'Core Engineering';
  if (/network|infrastructure|system(s)? admin|sysadmin|administrator|support|\bit\b/.test(r)) return 'IT / Support';
  return null;
}

const CORE_SEGMENTS = new Set(['Core / Auto / Manufacturing', 'Semiconductor / Electronics']);
const SOFTWARE_SEGMENTS = new Set(['Product / Global Tech', 'IT Services / SI', 'BFSI / GCC']);

function classifyRole(title, segment, sourceCompany) {
  const direct = roleFamily(title);
  const getPget = /\b(get|pget)\b|graduate engineer trainee/i.test(title);
  const coreSource = /constructions|larsen/i.test(sourceCompany);

  // L&T Technology Services is IT services even though the merged portal key
  // for the L&T group carries an EdTech segment.
  if (/technology services/i.test(sourceCompany) && /engineer|trainee|pget/i.test(title)) return 'Software Engineering';
  if (getPget && (coreSource || CORE_SEGMENTS.has(segment))) return 'Core Engineering';
  if (direct === 'Core Engineering') return 'Core Engineering';
  if (direct) return direct;

  if (/security|cyber|soc\b|penetration/i.test(title)) return 'Cybersecurity';
  if (CORE_SEGMENTS.has(segment)) return 'Core Engineering';
  if (segment === 'Consulting / Big 4') return 'Consulting / Analysis';
  if (segment === 'Data / Analytics / AI') return 'Data / AI / Analytics';
  if (SOFTWARE_SEGMENTS.has(segment)) return 'Software Engineering';
  if (segment === 'EdTech / Consumer' || segment === 'FMCG / Retail' || segment === 'Healthcare / Pharma') return 'Business / Ops';
  return 'Engineering Trainee / Other';
}

function cycleOf(title) {
  if (/ppo/i.test(title)) return 'ppo';
  if (/intern|internship|summer/i.test(title)) return 'intern';
  return 'fte';
}

// ---------- companies ----------
const companiesByKey = new Map();
for (const c of skillMap.companies) {
  const key = normCompany(c.name);
  companiesByKey.set(key, { ...c, key });
}
for (const row of raw.placements) {
  const key = normCompany(row.company);
  if (!companiesByKey.has(key)) {
    companiesByKey.set(key, {
      key,
      name: row.company.trim(),
      segment: 'Others / Niche',
      years: [],
      roles: [],
      entries: 0,
      jdEntries: 0,
      skills: [],
    });
  }
}

const missingOverrideKeys = [];
for (const [key, company] of companiesByKey) {
  const override = overrides.companies[key];
  if (!override) continue;
  if (override.name) company.name = override.name;
  if (override.segment) company.segment = override.segment;
  if (override.notes) company.notes = override.notes;
}
for (const key of Object.keys(overrides.companies)) {
  if (!companiesByKey.has(key)) missingOverrideKeys.push(key);
}

for (const company of companiesByKey.values()) {
  const override = overrides.companies[company.key];
  company.tier = override?.tier ?? (company.jdEntries > 0 ? 2 : 3);
  company.batches = [...new Set(company.years)].sort((a, b) => a - b);
  company.notes = override?.notes ?? null;
}

const companies = [...companiesByKey.values()]
  .map((c) => ({
    slug: c.key,
    name: c.name,
    segment: c.segment,
    tier: c.tier,
    batches: c.batches,
    listings_count: c.entries,
    jd_count: c.jdEntries,
    notes: c.notes ?? null,
  }))
  .sort((a, b) => a.slug.localeCompare(b.slug));

// ---------- aliases ----------
const aliasMap = new Map();
const aliasCollisions = [];

function addAlias(companyKey, alias, source) {
  if (!alias || !alias.trim()) return;
  const normalized = normCompany(alias);
  if (!normalized) return;
  const existing = aliasMap.get(normalized);
  if (existing && existing.company_key !== companyKey) {
    aliasCollisions.push({ normalized, kept: existing.company_key, dropped: companyKey, alias });
    return;
  }
  if (!existing) {
    aliasMap.set(normalized, {
      company_key: companyKey,
      alias: alias.trim(),
      normalized_alias: normalized,
      source,
    });
  }
}

for (const row of raw.placements) addAlias(normCompany(row.company), row.company, 'portal');
for (const company of companiesByKey.values()) {
  addAlias(company.key, company.name, 'canonical');
  const override = overrides.companies[company.key];
  for (const alias of override?.search_aliases ?? []) addAlias(company.key, alias, 'manual');
}

const aliases = [...aliasMap.values()].sort((a, b) => a.normalized_alias.localeCompare(b.normalized_alias));

// ---------- roles ----------
const roleMap = new Map();
for (const row of raw.placements) {
  const companyKey = normCompany(row.company);
  const title = row.role.trim().replace(/\s+/g, ' ');
  const id = `${companyKey}|${row.year}|${title}`;
  const hasJd = Boolean(row.skills && row.skills.trim());
  const company = companiesByKey.get(companyKey);
  if (!company) continue;

  if (!roleMap.has(id)) {
    const family = classifyRole(title, company.segment, row.company);
    roleMap.set(id, {
      company_key: companyKey,
      batch: Number(row.year),
      title,
      cycle: cycleOf(title),
      role_family: family,
      is_cse: family !== 'Core Engineering',
      has_jd: hasJd,
      source_company: row.company.trim(),
    });
  } else if (hasJd) {
    roleMap.get(id).has_jd = true;
  }
}

const roles = [...roleMap.values()].sort(
  (a, b) => a.company_key.localeCompare(b.company_key) || a.batch - b.batch || a.title.localeCompare(b.title),
);

// ---------- skills + requirements ----------
const skills = taxonomy.skills.map((s) => ({
  id: s.id,
  name: s.name,
  category: s.category,
  why: s.why,
  levels: s.levels,
  resources: s.resources,
  resume_keywords: s.resumeKeywords,
}));

const validSkillIds = new Set(skills.map((s) => s.id));
const requirements = [];
for (const company of companiesByKey.values()) {
  for (const skill of company.skills ?? []) {
    if (!validSkillIds.has(skill.id)) continue;
    requirements.push({
      company_key: company.key,
      role_family: null,
      skill_id: skill.id,
      target_level: skill.level,
      source_type: 'portal-jd',
      source_ref: 'SRMIST Placement Insight Dashboard — Skill Set Matrix',
      confidence: 'medium',
      last_verified: '2026-12-07',
    });
  }
}

const companyKeys = new Set(companies.map((c) => c.slug));
const validBands = compBands.bands.filter((band) => {
  if (!companyKeys.has(band.company_key)) {
    console.warn('Skipping comp band for unknown company:', band.company_key);
    return false;
  }
  return true;
});
const validEligibility = eligibility.rules.filter((rule) => {
  if (!companyKeys.has(rule.company_key)) {
    console.warn('Skipping eligibility rule for unknown company:', rule.company_key);
    return false;
  }
  return true;
});

// ---------- write ----------
fs.mkdirSync(OUT, { recursive: true });
const write = (name, value) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(value, null, 1));

write('companies.json', companies);
write('company_aliases.json', aliases);
write('company_roles.json', roles);
write('skills.json', skills);
write('skill_requirements.json', requirements);
write('comp_bands.json', validBands);
write('eligibility.json', validEligibility);

const tier1 = companies.filter((c) => c.tier === 1);
const manifest = {
  generatedAt: new Date().toISOString(),
  source: raw.meta.source,
  inputs: {
    placements: raw.placements.length,
    canonicalCompanies: skillMap.companies.length,
    taxonomySkills: taxonomy.skills.length,
    overrideCompanies: Object.keys(overrides.companies).length,
  },
  counts: {
    companies: companies.length,
    tier1: tier1.length,
    tier2: companies.filter((c) => c.tier === 2).length,
    tier3: companies.filter((c) => c.tier === 3).length,
    aliases: aliases.length,
    roles: roles.length,
    cseRoles: roles.filter((r) => r.is_cse).length,
    coreRoles: roles.filter((r) => !r.is_cse).length,
    interns: roles.filter((r) => r.cycle === 'intern').length,
    skills: skills.length,
    requirements: requirements.length,
    compBands: validBands.length,
    eligibilityRules: validEligibility.length,
  },
  warnings: {
    missingOverrideKeys,
    aliasCollisions,
  },
};
write('manifest.json', manifest);

console.log('Wrote', OUT);
console.log(JSON.stringify(manifest.counts, null, 2));
if (aliasCollisions.length) console.warn('Alias collisions:', aliasCollisions.length);
if (missingOverrideKeys.length) console.warn('Override keys not found:', missingOverrideKeys);
