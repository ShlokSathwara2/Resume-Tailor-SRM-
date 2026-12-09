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

export type EligibilityStatus =
  | "eligible"
  | "borderline"
  | "not_eligible"
  | "unknown";

export type EligibilityCheck = {
  label: string;
  required: string;
  actual: string;
  passed: boolean | null;
  state: "pass" | "near" | "fail" | "missing";
  note: string;
};

export type EligibilityVerdict = {
  status: EligibilityStatus;
  rule_text: string;
  reason: string;
  checks: EligibilityCheck[];
};

export type Profile = {
  tenth_percent: number | null;
  twelfth_percent: number | null;
  cgpa: number | null;
  active_backlogs: number | null;
  graduation_date: string | null;
  branch: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  updated_at: string | null;
};

export type ProfileInput = {
  tenth_percent: number | null;
  twelfth_percent: number | null;
  cgpa: number | null;
  active_backlogs: number | null;
  graduation_date: string | null;
  branch: string | null;
};

export type ProfileIdentityInput = {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
};

export type TargetFactor = {
  key: string;
  label: string;
  value: number;
  detail: string;
};

export type Target = {
  rank: number;
  company_id: string;
  company_name: string;
  company_slug: string;
  segment: string;
  tier: number;
  company_batches: number[];
  role_title: string;
  role_family: string;
  role_batches: number[];
  other_roles: number;
  score: number;
  factors: TargetFactor[];
  eligibility: EligibilityVerdict;
  readiness_score: number | null;
  comp_label: string;
  comp_flag: "outlier" | "verify" | "ok" | null;
  comp_source: string | null;
  comp_batch: number | null;
  researched: boolean;
};

export type TargetCycle = {
  key: "intern" | "fte";
  label: string;
  target_year: number;
  items: Target[];
  scored_count: number;
  eligible_count: number;
  borderline_count: number;
  unknown_count: number;
  not_eligible_count: number;
};

export type TargetsResponse = {
  profile: Profile;
  cycles: TargetCycle[];
};

export type SkillResource = {
  title: string;
  url: string | null;
  cost: string | null;
};

export type CompanySkillEvidence = {
  id: string;
  kind: string;
  title: string;
  bullet: string | null;
};

export type CompanyLeadItem = {
  id: string;
  kind: string;
  title: string;
  organization: string | null;
  matched_skills: string[];
  level: number;
  score: number;
};

export type CompanyStory = {
  id: string;
  title: string;
  tags: string[];
  value: string | null;
  resume_item_title: string | null;
  resume_bullet: string | null;
};

export type CompanySkill = {
  skill_id: string;
  name: string;
  category: string;
  target_level: number;
  your_level: number;
  resume_level: number;
  tracked_level: number | null;
  level_source: "resume" | "tracked" | "both" | "none";
  gap: number;
  source_type: string;
  source_ref: string | null;
  confidence: string;
  last_verified: string | null;
  why: string;
  levels: Record<string, string>;
  resources: SkillResource[];
  resume_keywords: string[];
  evidence: CompanySkillEvidence[];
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
  eligibility_verdict: EligibilityVerdict;
  process_notes: ProcessNote[];
  skills: CompanySkill[];
  resume_keywords: string[];
  lead_items: CompanyLeadItem[];
  linked_stories: CompanyStory[];
  readiness_score: number | null;
  readiness_earned: number;
  readiness_total: number;
};

export type JDEmploymentType = "intern" | "fte" | "unknown";
export type JDSeniority =
  | "intern"
  | "entry"
  | "mid"
  | "senior"
  | "lead"
  | "unknown";
export type JDWorkMode = "remote" | "hybrid" | "onsite" | "unknown";
export type JDConfidence = "high" | "medium" | "low";
export type JDSignal = "required" | "preferred" | "mentioned";
export type JDLevelSource =
  | "live_jd_required"
  | "live_jd_preferred"
  | "live_jd_mentioned"
  | "company_override"
  | "archetype"
  | "default";
export type JDRequirementStatus = "meets" | "gap" | "missing";

export type JDSkill = {
  skill_id: string;
  name: string;
  category: string;
};

export type JDTool = {
  name: string;
  category: string;
  skill_id: string | null;
  signal: JDSignal;
};

export type JDEligibility = {
  min_cgpa: number | null;
  min_percentage: number | null;
  max_backlogs: number | null;
  branches: string[];
  graduation_years: number[];
  lines: string[];
};

export type JDParse = {
  title: string | null;
  employment_type: JDEmploymentType;
  seniority: JDSeniority;
  location: string | null;
  work_mode: JDWorkMode;
  required_skills: JDSkill[];
  preferred_skills: JDSkill[];
  mentioned_skills: JDSkill[];
  tools: JDTool[];
  eligibility: JDEligibility;
  requirement_headings: string[];
  warnings: string[];
  confidence: JDConfidence;
};

export type JDCompanyOption = {
  id: string;
  name: string;
  slug: string;
  segment: string;
  tier: number;
};

export type JDArchetype = {
  key: string;
  label: string;
  reason: string;
};

export type JDRequirement = {
  skill_id: string;
  name: string;
  category: string;
  target_level: number;
  level_source: JDLevelSource;
  jd_signal: JDSignal | null;
  your_level: number;
  gap: number;
  status: JDRequirementStatus;
  why: string;
};

export type JDSummary = {
  required_count: number;
  preferred_count: number;
  gap_count: number;
  missing_count: number;
  tool_count: number;
};

export type JDComparison = {
  company: JDCompanyOption | null;
  archetype: JDArchetype;
  requirements: JDRequirement[];
  jd_keywords: string[];
  eligibility_verdict: EligibilityVerdict;
  summary: JDSummary;
  source_labels: Record<string, string>;
};

export type JDParseResponse = {
  parse: JDParse;
  comparison: JDComparison;
  profile: Profile;
  saved: boolean;
  parse_id: string | null;
};

export type JDParseInput = {
  text?: string;
  url?: string;
  company_id?: string;
  title_hint?: string;
};

export type JDCompanyList = {
  items: JDCompanyOption[];
};

export type User = {
  id: string;
  handle: string;
  display_name: string;
  is_owner: boolean;
  onboarded_at: string | null;
};

export type SessionUser = Pick<
  User,
  "id" | "handle" | "display_name" | "is_owner" | "onboarded_at"
> & {
  /** Present only when a token happens to carry the boolean claim. */
  onboarded?: boolean | null;
};

export type AuthResponse = {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: User;
};

export type SignupResponse = AuthResponse & {
  recovery_code: string;
};

export type RecoverResponse = AuthResponse & {
  recovery_code: string;
};

export type SignupInput = {
  handle: string;
  display_name: string;
  code: string;
  invite_code?: string;
  owner_setup_code?: string;
};

export type LoginInput = {
  handle: string;
  code: string;
};

export type RecoverInput = {
  handle: string;
  recovery_code: string;
  new_code: string;
};

export type Invite = {
  code: string;
  expires_at: string;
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

export type TailorSkill = {
  id: string;
  name: string;
  category: string;
  level: number;
};

export type TailorRequirementMatch = {
  skill_id: string;
  name: string;
  level: number;
  target_level: number;
};

export type TailorItem = {
  id: string;
  kind: ResumeKind;
  title: string;
  organization: string | null;
  summary: string | null;
  bullets: string[];
  tags: string[];
  url: string | null;
  metric: string | null;
  metric_how_measured: string | null;
  skills: TailorSkill[];
  score: number;
  matched_requirements: TailorRequirementMatch[];
  keyword_hits: string[];
  reasons: string[];
  estimated_lines: number;
  suggested_keep: boolean;
  suggested_rank: number;
};

export type TailorSummary = {
  total_count: number;
  kept_count: number;
  dropped_count: number;
  selected_lines: number;
  line_capacity: number;
  over_budget: boolean;
};

export type TailorJd = {
  id: string;
  title: string | null;
  employment_type: JDEmploymentType;
  source_type: string;
  created_at: string;
};

export type TailorPreview = {
  company: JDCompanyOption;
  jd: TailorJd | null;
  archetype: JDArchetype;
  requirements: JDRequirement[];
  jd_keywords: string[];
  cycle: "intern" | "fte" | "unknown";
  page_budget: number;
  line_capacity: number;
  items: TailorItem[];
  summary: TailorSummary;
};

export type RewriteStyle = "auto" | "amazon" | "google";
export type RewriteTense = "past" | "present" | "other";
export type RewriteProvider = "deterministic" | "gemini" | "groq";
export type RewriteViolationKind = "number" | "skill" | "tool" | "entity";

export type RewriteViolation = {
  kind: RewriteViolationKind;
  value: string;
  message: string;
};

export type RewriteBullet = {
  index: number;
  original: string;
  suggested: string;
  raw_suggestion: string | null;
  blocked: boolean;
  violations: RewriteViolation[];
  changes: string[];
  keyword_mirrors: string[];
  acronym_expansions: string[];
  tense: RewriteTense;
  metric_present: boolean;
  provider: RewriteProvider;
};

export type RewritePreview = {
  item_id: string;
  item_title: string;
  archetype: JDArchetype;
  style: "amazon" | "google";
  formula: string;
  tense: RewriteTense;
  provider: RewriteProvider;
  bullets: RewriteBullet[];
  notes: string[];
};

export type RewriteInput = {
  item_id: string;
  company_id: string;
  jd_id?: string;
  style?: RewriteStyle;
  provider?: "auto" | "deterministic";
};

export type RenderBulletInput = {
  index: number;
  text: string;
};

export type RenderItemInput = {
  item_id: string;
  bullets: RenderBulletInput[];
};

export type RenderInput = {
  company_id: string;
  jd_id?: string;
  page_budget: 1 | 2;
  items: RenderItemInput[];
};

export type RenderCheck = {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
};

export type RenderLink = {
  url: string;
  present: boolean;
  visible: boolean;
  status: number | null;
  reachable: boolean | null;
  detail: string | null;
};

export type RenderResult = {
  filename_base: string;
  pdf_filename: string;
  docx_filename: string;
  pdf_base64: string;
  docx_base64: string;
  page_count: number;
  page_budget: number;
  layout: "standard" | "compact";
  passed: boolean;
  checks: RenderCheck[];
  links: RenderLink[];
  section_count: number;
  item_count: number;
  bullet_count: number;
  rewrite_count: number;
  notes: string[];
};

export type PrepTrack =
  | "dsa"
  | "system-design"
  | "mlops"
  | "sql"
  | "aptitude"
  | "core-cs"
  | "project"
  | "mock"
  | "behavioural"
  | "company"
  | "other";

export type PrepTaskStatus = "todo" | "done" | "skipped";
export type PrepFocus = "auto" | "product" | "consulting" | "balanced";
export type PrepOutcome = "passed" | "mixed" | "failed" | "pending";

export type PrepTask = {
  id: string;
  week_start: string;
  day_of_week: number;
  track: PrepTrack;
  title: string;
  detail: string | null;
  minutes: number;
  status: PrepTaskStatus;
  source: "manual" | "generated";
  company_id: string | null;
  company_name: string | null;
  skill_id: string | null;
  sort_order: number;
  created_at: string;
};

export type PrepCompany = {
  id: string;
  name: string;
  tier: number;
  segment: string;
  readiness_score: number | null;
  gap_count: number;
  skill_count: number;
};

export type PrepGap = {
  skill_id: string;
  name: string;
  category: string;
  target_level: number;
  resume_level: number;
  tracked_level: number | null;
  your_level: number;
  gap: number;
  level_source: "resume" | "tracked" | "both" | "none";
  company_count: number;
  resources: SkillResource[];
};

export type PrepMock = {
  id: string;
  mock_date: string;
  company_id: string | null;
  company_name: string | null;
  stage: string;
  platform: string | null;
  duration_minutes: number | null;
  outcome: PrepOutcome;
  notes: string | null;
  created_at: string;
};

export type PrepMockSummary = {
  total: number;
  passed: number;
  mixed: number;
  failed: number;
  pending: number;
  last_date: string | null;
};

export type PrepStory = {
  id: string;
  title: string;
  situation: string | null;
  task: string | null;
  action: string | null;
  result: string | null;
  tags: string[];
  company_id: string | null;
  company_name: string | null;
  value: string | null;
  resume_item_id: string | null;
  resume_item_title: string | null;
  bullet_index: number | null;
  resume_bullet: string | null;
  created_at: string;
};

export type PrepResumeItem = {
  id: string;
  kind: string;
  title: string;
  bullets: string[];
};

export type PrepOverview = {
  week_start: string;
  week_tasks: PrepTask[];
  companies: PrepCompany[];
  gaps: PrepGap[];
  mocks: PrepMock[];
  mock_summary: PrepMockSummary;
  stories: PrepStory[];
  resume_items: PrepResumeItem[];
};

export type PrepTaskInput = {
  week_start: string;
  day_of_week: number;
  track: PrepTrack;
  title: string;
  detail: string | null;
  minutes: number;
  company_id: string | null;
  skill_id: string | null;
};

export type PrepGenerateInput = {
  week_start: string;
  hours_available: number;
  company_ids: string[];
  focus: PrepFocus;
  include_mlops: boolean;
};

export type PrepGenerateResult = {
  mode: "product" | "consulting" | "balanced";
  week_start: string;
  hours_available: number;
  tasks: PrepTask[];
};

export type PrepSkillLevelInput = {
  level: number | null;
  note?: string | null;
};

export type PrepMockInput = {
  mock_date: string;
  company_id: string | null;
  stage: string;
  platform: string | null;
  duration_minutes: number | null;
  outcome: PrepOutcome;
  notes: string | null;
};

export type PrepStoryInput = {
  title: string;
  situation: string | null;
  task: string | null;
  action: string | null;
  result: string | null;
  tags: string[];
  company_id: string | null;
  value: string | null;
  resume_item_id: string | null;
  bullet_index: number | null;
};

export type UploadMime =
  | "application/pdf"
  | "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type UploadSummary = {
  id: string;
  filename: string;
  mime_type: UploadMime;
  is_master: boolean;
  created_at: string;
  text_chars: number;
  item_count: number;
  warning_count: number;
  has_original: boolean;
};

export type UploadDraftItem = {
  kind: ResumeKind;
  title: string;
  organization: string | null;
  location: string | null;
  summary: string | null;
  bullets: string[];
  url: string | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  dates_text?: string;
};

export type UploadDetail = UploadSummary & {
  raw_text: string;
  parsed: {
    items?: UploadDraftItem[];
    skills?: string[];
    warnings?: string[];
    source?: string;
    imported_count?: number;
    imported_at?: string;
  };
};

export type UploadList = {
  items: UploadSummary[];
};

export type UploadImportInput = {
  items: ResumeItemInput[];
};

export type UploadImportResult = {
  upload: UploadSummary;
  imported_count: number;
  notes: string[];
};

export type UploadRecheckResult = {
  provider: string;
  items: UploadDraftItem[];
  skills: string[];
  notes: string[];
};

export type TailorSource = "master" | "upload";
export type TailoredMode = "light" | "rebuild";

export type TailorGenerateInput = {
  company_id: string;
  jd_id?: string;
  page_budget: 1 | 2;
  prompt?: string;
  source: TailorSource;
  source_upload_id?: string;
};

export type SavedResume = {
  id: string;
  company_id: string | null;
  company_name: string;
  mode: TailoredMode;
  page_count: number;
  prompt: string | null;
  source: string;
  created_at: string;
  item_count: number;
  bullet_count: number;
  section_count: number;
  skill_count: number;
  filename_base: string;
};

export type SavedResumeDetail = SavedResume & {
  snapshot: Record<string, unknown>;
};

export type SavedResumeList = {
  items: SavedResume[];
};

export type TailorGenerateResult = {
  light: SavedResume;
  rebuild: SavedResume;
  notes: string[];
};

export type ApplicationStage =
  | "saved"
  | "applied"
  | "oa"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn";

export type ApplicationCycle = "intern" | "fte" | "ppo" | "unknown";

export type ApplicationEventKind = "interview" | "deadline" | "follow_up" | "note";

export type Application = {
  id: string;
  company_id: string | null;
  company_name: string;
  role_title: string;
  cycle: ApplicationCycle;
  stage: ApplicationStage;
  applied_on: string | null;
  deadline: string | null;
  location: string | null;
  job_url: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationEvent = {
  id: string;
  application_id: string;
  kind: ApplicationEventKind;
  title: string;
  starts_at: string;
  duration_minutes: number | null;
  location: string | null;
  notes: string | null;
  completed: boolean;
  company_name: string | null;
  role_title: string | null;
  created_at: string;
  updated_at: string;
};

export type TrackerSummary = {
  total: number;
  active: number;
  interviews: number;
  offers: number;
  upcoming_events: number;
};

export type TrackerResponse = {
  summary: TrackerSummary;
  applications: Application[];
  events: ApplicationEvent[];
};

export type ApplicationInput = {
  company_name: string;
  role_title: string;
  company_id?: string | null;
  cycle: ApplicationCycle;
  stage: ApplicationStage;
  applied_on: string | null;
  deadline: string | null;
  location: string | null;
  job_url: string | null;
  notes: string | null;
};

export type ApplicationEventInput = {
  kind: ApplicationEventKind;
  title: string;
  starts_at: string;
  duration_minutes: number | null;
  location: string | null;
  notes: string | null;
};

export type GithubRepo = {
  full_name: string;
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  topics: string[];
  stars: number;
  fork: boolean;
  updated_at: string | null;
};

export type GithubReposResult = {
  username: string;
  items: GithubRepo[];
  notes: string[];
};

export type GithubRepoInput = {
  full_name: string;
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  topics: string[];
};

export type GithubImportResult = {
  imported_count: number;
  notes: string[];
};
