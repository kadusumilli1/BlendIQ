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
