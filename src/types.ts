export type CategoryId =
  | "executive"
  | "anthropic"
  | "openai"
  | "antigravity"
  | "mcp"
  | "skills"
  | "podcasts"
  | "community"
  | "pricing"
  | "breaking"
  | "devops";

export type PriorityLevel = "P0" | "P1" | "P2" | "P3";

export type TrustLevel = "official" | "community" | "experimental" | "unverified";

export interface SourceLink {
  label: string;
  url: string;
}

export interface CommunitySkill {
  id: string;
  name: string;
  repo: string;
  url: string;
  stars: string;
  trust: "official" | "community";
  agents: string[];
  summary: string;
  bestFor: string;
  installCommands: string;
  license: string;
}

export interface NewsItem {
  id: string;
  category: CategoryId;
  tags: string[];
  priority: PriorityLevel;
  trust: TrustLevel;
  date: string;
  publishedAt: string; // ISO-8601
  product: string;
  title: string;
  whatChanged: string;
  whyItMatters: string;
  howToUse: string;
  availability: string;
  prerequisites: string;
  commands: string;
  audioUrl?: string;
  duration?: string;
  sources: SourceLink[];
}

export interface SourceAudit {
  name: string;
  url: string;
  status: "ok" | "error" | "blocked";
  httpStatus?: number;
  itemsFound: number;
  note?: string;
}

export interface DailyEdition {
  editionDate: string; // YYYY-MM-DD (UTC)
  generatedAt: string; // ISO-8601
  windowStart: string; // ISO-8601
  windowEnd: string; // ISO-8601
  cronSchedule: string;
  sourceMode: "live" | "seed";
  aiEnriched: boolean;
  stats: {
    totalItems: number;
    p0Count: number;
    officialCount: number;
    communityCount: number;
    sourcesChecked: number;
    sourcesSucceeded: number;
  };
  highlights: {
    topReleases: string;
    urgentDeadlines: string[];
    securityDevOpsAlert: string;
  };
  items: NewsItem[];
  communitySkills: CommunitySkill[];
  quietAreas: string[];
  sourceAudit: SourceAudit[];
}

export interface EditionIndexEntry {
  editionDate: string;
  generatedAt: string;
  totalItems: number;
  p0Count: number;
  sourceMode: "live" | "seed";
}

export interface RawCandidate {
  sourceName: string;
  sourceKind: "github_release" | "rss" | "podcast" | "hacker_news" | "reddit";
  trust: TrustLevel;
  defaultCategory: CategoryId;
  product: string;
  title: string;
  summary: string;
  body?: string;
  url: string;
  publishedAt: string; // ISO-8601
  suggestedCommand?: string;
  audioUrl?: string;
  duration?: string;
  extraTags?: string[];
  score?: number;
}

export interface Env {
  NEWS_KV?: KVNamespace;
  ASSETS?: Fetcher;
  WINDOW_HOURS?: string;
  PODCAST_WINDOW_DAYS?: string;
  CRON_SCHEDULE_LABEL?: string;
  GITHUB_TOKEN?: string;
  ADMIN_TOKEN?: string;
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  WIDGET_TOKEN?: string;
  ALLOWED_ORIGIN?: string;
}
