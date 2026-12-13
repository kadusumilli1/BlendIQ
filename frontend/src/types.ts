// Mirrors backend/models.py. Change both together.
export interface VoiceProfile {
  tone_words: string[];
  sample: string;
  never_say: string[];
  must_mention: string[];
}
export interface AnalyzeRequest {
  website: string;
  business_type: string;
  neighborhood: string;
  city: string;
  state: string; // USPS code, e.g. "OR"
  voice: VoiceProfile;
}
export interface Competitor { name: string; url: string }
export interface CompetitorMatch { competitor: string; line: string; url: string }
export interface SharedLine { owner_line: string; matches: CompetitorMatch[] }
export interface ReadStatus {
  owner_read: boolean;
  competitors_total: number;
  competitors_read: number;
  thin_or_skipped: number;
  summary: string;
}
export interface Rewrite {
  before: string;
  after: string;
  fact_used: string;
  source_url: string;
  badges: { no_never_say: boolean; uses_must_mention: boolean };
}
export interface AnalyzeResponse {
  request: AnalyzeRequest;
  competitors: Competitor[];
  read_status: ReadStatus;
  owner_sentence_count: number;
  score: number;
  shared: SharedLine[];
  rewrites: Rewrite[];
  source: "live" | "cache" | "sample";
}

// ---------- Find Customers: competitor gaps ----------
export interface Gap {
  competitor: string;
  kind: "complaint" | "praise";
  want: string;
  quote: string;
  review_url: string;
  date: string;
  site: string;
  pitch: string;
  fact_used: string;
  badges: { no_never_say: boolean; uses_must_mention: boolean } | null;
}
export interface FindCustomersResponse {
  request: AnalyzeRequest;
  competitors_checked: number;
  pages_read: number;
  summary: string;
  gaps: Gap[];
  praise: Gap[];
  own: Gap[]; // the owner's own reviews: complaints to fix and praise to keep (missing in older saved results)
  source: "live" | "cache" | "sample";
}

// ---------- Compliance ----------
export interface Permit { name: string; issuer: string; why: string; quote: string; source_url: string }
export interface PermitsResponse {
  request: AnalyzeRequest;
  permits: Permit[];
  pages_read: number;
  summary: string;
  question: string;
  source: "live" | "cache" | "sample";
}

// ---------- Community Events ----------
export interface CommunityEvent {
  name: string; date: string; place: string; why: string; idea: string; quote: string; source_url: string;
}
export interface EventsResponse {
  request: AnalyzeRequest;
  events: CommunityEvent[];
  pages_read: number;
  summary: string;
  source: "live" | "cache" | "sample";
}

// ---------- Content Calendar: next week's social posts ----------

export interface Post {
  day: number;          // 0 = Monday … 6 = Sunday
  angle: string;
  text: string;
  fact: string;         // sentence copied exactly from the owner's site
  source_url: string;
  badges: { no_never_say: boolean; uses_must_mention: boolean };
}

export interface ContentPlanResponse {
  request: AnalyzeRequest;
  posts: Post[];
  summary: string;
  source: "live" | "cache" | "sample";
}
