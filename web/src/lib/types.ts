export type Cycle = "intern" | "fte" | "ppo" | "unknown";

export type RoleOut = {
  batch: number;
  title: string;
  cycle: Cycle;
  role_family: string;
};

export type CompanyOut = {
  id: string;
  name: string;
  slug: string;
  segment: string;
  tier: number;
  batches: number[];
  listings_count: number;
  jd_count: number;
  role_families: string[];
  roles: RoleOut[];
  has_comp_band: boolean;
  has_eligibility: boolean;
};

export type FacetItem = {
  value: string | number;
  count: number;
};

export type CompanyFacets = {
  segments: FacetItem[];
  tiers: FacetItem[];
  batches: FacetItem[];
};

export type CompanyListResponse = {
  items: CompanyOut[];
  total: number;
  limit: number;
  offset: number;
  facets: CompanyFacets;
};

export type CompanyRole = {
  batch: number;
  title: string;
  cycle: Cycle;
  role_family: string;
  is_cse: boolean;
  has_jd: boolean;
  source_company: string | null;
};

export type CompBand = {
  batch: number | null;
  kind: "ctc_lpa" | "stipend_month";
  low: number | null;
  high: number | null;
  flag: "outlier" | "verify" | "ok";
  source_type: string;
  notes: string | null;
};

export type Eligibility = {
  min_10th: number | null;
  min_12th: number | null;
  min_cgpa: number | null;
  either_or: boolean;
  max_backlogs: number | null;
  branches: string[] | null;
  notes: string | null;
  source_type: string;
  last_verified: string | null;
};

export type SkillResource = {
  title: string;
  url: string | null;
  cost: string | null;
};

export type CompanySkill = {
  skill_id: string;
  name: string;
  category: string;
  target_level: number;
  your_level: number;
  gap: number;
  source_type: string;
  source_ref: string | null;
  confidence: string;
  last_verified: string | null;
  why: string;
  levels: Record<string, string>;
  resources: SkillResource[];
  resume_keywords: string[];
};

export type ProcessNote = {
  stage: string;
  detail: string;
  platform: string | null;
  duration: string | null;
  source_type: string;
  source_ref: string | null;
  confidence: string;
  last_verified: string | null;
};

export type CompanyProfile = {
  id: string;
  name: string;
  slug: string;
  segment: string;
  tier: number;
  batches: number[];
  listings_count: number;
  jd_count: number;
  notes: string | null;
  aliases: string[];
  roles: CompanyRole[];
  comp_bands: CompBand[];
  eligibility: Eligibility | null;
  process_notes: ProcessNote[];
  skills: CompanySkill[];
  resume_keywords: string[];
  readiness_score: number | null;
  readiness_earned: number;
  readiness_total: number;
};

export type TokenResponse = {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
};

export type ResumeKind =
  | "education"
  | "experience"
  | "project"
  | "research"
  | "achievement"
  | "certification";

export type ResumeSkill = {
  id: string;
  name: string;
  category: string;
  level: number;
};

export type ResumeSkillSummary = ResumeSkill & {
  item_count: number;
};

export type ResumeItem = {
  id: string;
  kind: ResumeKind;
  title: string;
  organization: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  summary: string | null;
  bullets: string[];
  tags: string[];
  url: string | null;
  metric: string | null;
  metric_how_measured: string | null;
  metric_link: string | null;
  skills: ResumeSkill[];
  warnings: string[];
  created_at: string;
  updated_at: string;
};

export type ResumeItemSkillInput = {
  skill_id: string;
  level: number;
};

export type ResumeItemInput = {
  kind: ResumeKind;
  title: string;
  organization: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  summary: string | null;
  bullets: string[];
  tags: string[];
  url: string | null;
  metric: string | null;
  metric_how_measured: string | null;
  metric_link: string | null;
  skills: ResumeItemSkillInput[];
};

export type ResumeCatalogSkill = {
  id: string;
  name: string;
  category: string;
  category_order: number;
  sort_order: number;
};

export type ResumeCatalogGroup = {
  category: string;
  skills: ResumeCatalogSkill[];
};

export type ResumeSkillGroup = {
  category: string;
  skills: ResumeSkillSummary[];
};

export type ChecklistItem = {
  label: string;
  passed: boolean;
  detail: string;
};

export type ArchetypeReadiness = {
  key: string;
  label: string;
  description: string;
  active: boolean;
  score: number;
  checks: ChecklistItem[];
};

export type ResumeResponse = {
  items: ResumeItem[];
  skill_groups: ResumeSkillGroup[];
  catalog: ResumeCatalogGroup[];
  archetypes: ArchetypeReadiness[];
};
