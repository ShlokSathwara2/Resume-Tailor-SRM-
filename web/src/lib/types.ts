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

export type TokenResponse = {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
};
