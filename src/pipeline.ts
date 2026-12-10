import { COMMUNITY_SKILLS } from "./skills";
import type {
  CategoryId,
  DailyEdition,
  Env,
  NewsItem,
  PriorityLevel,
  RawCandidate,
  SourceAudit,
  TrustLevel,
} from "./types";

const BREAKING_RE = /\b(breaking|deprecated|deprecates|removed|shutdown|retir(e|ed|ing)|cve-|ghsa-|outage|incident|segfault|vulnerability|breach|compromise|prompt injection|exfiltrat)/i;
const PRICING_RE = /\b(pricing|price|cost|quota|rate limit|usage limit|billing|credits|tier)\b/i;
const DEVOPS_RE = /\b(kubernetes|k8s|terraform|vault|hashicorp|openshift|sre|ci\/cd|github actions|docker|helm|otel|opentelemetry|self-hosted runner)\b/i;
const MCP_RE = /\b(mcp|model context protocol|plugin|hook|subagent|slash command)\b/i;
const SKILLS_RE = /\b(skill\.md|agent skills?|superpowers|claude skills?|codex skills?|awesome-.*skills)\b/i;
const ANTIGRAVITY_RE = /\b(antigravity|agy cli|google ai ultra|gemini)\b/i;
const UNVERIFIED_RE = /\b(rumor|rumour|leaked|unverified|claims?\b.*\bwithout proof)\b/i;

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function canonicalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = "";
    for (const key of ["utm_source", "utm_medium", "utm_campaign", "ref"]) {
      u.searchParams.delete(key);
    }
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw.trim();
  }
}

export function classifyCandidate(c: RawCandidate): {
  category: CategoryId;
  priority: PriorityLevel;
  trust: TrustLevel;
  tags: string[];
} {
  if (c.sourceKind === "podcast") {
    return {
      category: "podcasts",
      priority: "P2",
      trust: "community",
      tags: [...new Set(["Podcast", ...(c.extraTags ?? [])])].slice(0, 5),
    };
  }

  const hay = `${c.title} ${c.summary} ${c.product}`;
  let category: CategoryId = c.defaultCategory;
  let trust: TrustLevel = c.trust;

  if (UNVERIFIED_RE.test(hay) && trust !== "official") {
    trust = "unverified";
  }

  if (SKILLS_RE.test(hay) && (c.defaultCategory === "skills" || c.defaultCategory === "community")) {
    category = "skills";
  } else if (ANTIGRAVITY_RE.test(hay) && (c.defaultCategory === "antigravity" || c.defaultCategory === "community")) {
    category = "antigravity";
  } else if (DEVOPS_RE.test(hay) && c.sourceKind !== "github_release") {
    category = "devops";
  } else if (c.sourceKind === "rss" && /status/i.test(c.sourceName)) {
    category = "breaking";
  } else if (PRICING_RE.test(hay) && c.defaultCategory === "community") {
    category = "pricing";
  } else if (MCP_RE.test(hay) && c.defaultCategory === "community") {
    category = "mcp";
  }

  let priority: PriorityLevel = "P2";
  if (
    BREAKING_RE.test(hay) ||
    (c.sourceKind === "github_release" &&
      trust === "official" &&
      /claude code|codex cli|claude agent sdk|antigravity cli/i.test(c.product))
  ) {
    priority = "P0";
  } else if (trust === "official" || (c.score ?? 0) >= 120) {
    priority = "P1";
  } else if (trust === "experimental" || (c.score ?? 0) >= 40) {
    priority = "P2";
  } else {
    priority = "P3";
  }

  const tags = new Set<string>(c.extraTags ?? []);
  if (BREAKING_RE.test(hay)) tags.add("Breaking / Security");
  if (MCP_RE.test(hay)) tags.add("MCP / Extensibility");
  if (DEVOPS_RE.test(hay)) tags.add("DevOps");
  if (PRICING_RE.test(hay)) tags.add("Pricing & Limits");
  if (ANTIGRAVITY_RE.test(hay)) tags.add("Antigravity");

  return { category, priority, trust, tags: [...tags].slice(0, 5) };
}

function formatReadableDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    hour12: false,
  }) + " UTC";
}

function makeSlug(text: string, idx: number): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 42);
  return `${base || "item"}-${idx}`;
}

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "for", "to", "of", "in", "on", "with", "from", "by", "at", "is", "are", "was", "be",
  "now", "new", "its", "their", "our", "using", "used", "into", "over", "about", "after", "how", "why", "what",
]);

function significantTokens(title: string): Set<string> {
  return new Set(
    normalizeTitle(title)
      .split(" ")
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
  );
}

function isNearDuplicateTitle(a: Set<string>, b: Set<string>): boolean {
  if (a.size < 3 || b.size < 3) return false;
  let overlap = 0;
  for (const tok of a) {
    if (b.has(tok)) overlap++;
  }
  const minSize = Math.min(a.size, b.size);
  return overlap >= 3 && overlap / minSize >= 0.5;
}

export function deduplicateCandidates(candidates: RawCandidate[]): RawCandidate[] {
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const seenTokenSets: Array<{ tokens: Set<string>; sourceKind: RawCandidate["sourceKind"] }> = [];
  const result: RawCandidate[] = [];

  // Prioritize official items before community items, and higher-scored stories first
  const sorted = [...candidates].sort((a, b) => {
    const rank = (t: TrustLevel) => (t === "official" ? 0 : t === "community" ? 1 : 2);
    const diff = rank(a.trust) - rank(b.trust);
    if (diff !== 0) return diff;
    const scoreDiff = (b.score ?? 0) - (a.score ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  });

  for (const c of sorted) {
    const urlKey = canonicalizeUrl(c.url);
    const titleKey = normalizeTitle(c.title);
    if (seenUrls.has(urlKey) || seenTitles.has(titleKey)) continue;

    const tokens = significantTokens(c.title);
    if (
      c.sourceKind !== "github_release" &&
      c.sourceKind !== "podcast" &&
      seenTokenSets.some((s) => isNearDuplicateTitle(tokens, s.tokens))
    ) {
      continue;
    }

    seenUrls.add(urlKey);
    seenTitles.add(titleKey);
    seenTokenSets.push({ tokens, sourceKind: c.sourceKind });
    result.push(c);
  }
  return result;
}

function toNewsItem(c: RawCandidate, idx: number): NewsItem {
  const { category, priority, trust, tags } = classifyCandidate(c);

  if (c.sourceKind === "podcast") {
    return {
      id: makeSlug(c.title, idx),
      category: "podcasts",
      tags,
      priority: "P2",
      trust: "community",
      date: formatReadableDate(c.publishedAt),
      publishedAt: c.publishedAt,
      product: c.product,
      title: c.title,
      whatChanged: c.summary,
      whyItMatters: `Recent tech-era & AI engineering conversation from ${c.product}${c.duration ? ` (${c.duration})` : ""} — high-signal long-form context on models, tooling, and industry shifts.`,
      howToUse: c.audioUrl
        ? "Press Play in the inline audio player below or open the episode page for full show notes and transcripts."
        : "Open the episode link below to listen and read show notes.",
      availability: "Free public podcast RSS episode (7-day rolling window).",
      prerequisites: "Audio playback supported directly in browser.",
      commands: "",
      audioUrl: c.audioUrl,
      duration: c.duration,
      sources: [{ label: `${c.sourceName} Episode`, url: c.url }],
    };
  }

  const whyItMatters =
    priority === "P0"
      ? "High-impact release, breaking change, or active security/ops signal from the past 24 hours that may affect production workflows, CI pipelines, or developer security."
      : trust === "official"
        ? `Official ${c.product} update published within the last 24 hours; review changelog notes before rolling out to team environments.`
        : trust === "experimental"
          ? "Early community launch or pre-release; useful signal for emerging agent patterns, but inspect code and permissions before production use."
          : "Active community developer signal from the past 24 hours highlighting real-world adoption, friction, or workarounds.";

  const howToUse = c.suggestedCommand
    ? `Run the verified upgrade/check command below and review the original release notes for breaking flags or migration steps.`
    : `Review the primary source link below for exact configuration parameters, rollout eligibility, and implementation details.`;

  const availability =
    trust === "official"
      ? "Published on official vendor channel (check release notes for plan/region gating)."
      : trust === "experimental"
        ? "Public pre-release / community repository (not officially endorsed)."
        : "Public community report / discussion.";

  const prerequisites =
    c.sourceKind === "github_release"
      ? `Existing ${c.product.split(" ")[0]} installation or SDK dependency.`
      : "Verify applicability against your local CLI, SDK, and cloud stack.";

  return {
    id: makeSlug(c.title, idx),
    category,
    tags,
    priority,
    trust,
    date: formatReadableDate(c.publishedAt),
    publishedAt: c.publishedAt,
    product: c.product,
    title: c.title,
    whatChanged: c.summary,
    whyItMatters,
    howToUse,
    availability,
    prerequisites,
    commands: c.suggestedCommand ?? "",
    sources: [{ label: c.sourceName, url: c.url }],
  };
}

async function maybeGenerateAiExecutiveSummary(
  items: NewsItem[],
  env: Env
): Promise<{ summary: string; whyItMatters: string } | null> {
  if (!items.length) return null;
  const digestLines = items
    .slice(0, 14)
    .map((i) => `- [${i.priority} | ${i.trust} | ${i.category}] ${i.product}: ${i.title} — ${i.whatChanged.slice(0, 180)}`)
    .join("\n");

  const prompt = `You are an AI developer newsletter editor. Write a factual, zero-hype JSON object with two keys ("summary" and "whyItMatters", 2-3 sentences each) synthesizing ONLY these verified 24-hour items:\n${digestLines}\nReturn strict JSON only.`;

  try {
    if (env.OPENAI_API_KEY) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}") as {
          summary?: string;
          whyItMatters?: string;
        };
        if (parsed.summary && parsed.whyItMatters) {
          return { summary: parsed.summary, whyItMatters: parsed.whyItMatters };
        }
      }
    } else if (env.ANTHROPIC_API_KEY) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-3-5-haiku-latest",
          max_tokens: 450,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { content?: Array<{ text?: string }> };
        const text = data.content?.[0]?.text || "";
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]) as { summary?: string; whyItMatters?: string };
          if (parsed.summary && parsed.whyItMatters) {
            return { summary: parsed.summary, whyItMatters: parsed.whyItMatters };
          }
        }
      }
    }
  } catch {
    // Gracefully fall back to deterministic executive summary
  }
  return null;
}

export async function buildDailyEdition(
  candidates: RawCandidate[],
  audits: SourceAudit[],
  windowStart: Date,
  windowEnd: Date,
  env: Env
): Promise<DailyEdition> {
  const deduped = deduplicateCandidates(candidates);
  const mappedItems = deduped.map((c, idx) => toNewsItem(c, idx));

  // Sort by Priority (P0 -> P3) then Official first then newest
  const pRank: Record<PriorityLevel, number> = { P0: 0, P1: 1, P2: 2, P3: 3 };
  mappedItems.sort((a, b) => {
    const pd = pRank[a.priority] - pRank[b.priority];
    if (pd !== 0) return pd;
    if (a.trust === "official" && b.trust !== "official") return -1;
    if (b.trust === "official" && a.trust !== "official") return 1;
    return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  });

  const aiSummary = await maybeGenerateAiExecutiveSummary(mappedItems, env);
  const topNames = mappedItems
    .filter((i) => i.trust === "official")
    .slice(0, 5)
    .map((i) => i.product);

  const editionDate = windowEnd.toISOString().slice(0, 10);
  const p0Items = mappedItems.filter((i) => i.priority === "P0");

  const execItem: NewsItem = {
    id: `exec-${editionDate}`,
    category: "executive",
    tags: ["Executive Summary", "24h Automated Digest"],
    priority: p0Items.length > 0 ? "P0" : "P1",
    trust: "official",
    date: `${editionDate} (24h Window)`,
    publishedAt: windowEnd.toISOString(),
    product: "Daily Automated Brief",
    title:
      mappedItems.length > 0
        ? `Daily AI Dev Signal (${editionDate}): ${mappedItems.length} Verified Updates (${p0Items.length} Critical)`
        : `Daily AI Dev Signal (${editionDate}): Quiet 24-Hour Window — No Major Releases Detected`,
    whatChanged:
      aiSummary?.summary ??
      (mappedItems.length > 0
        ? `Automated 24-hour sweep across ${audits.length} primary and community sources captured ${mappedItems.length} deduplicated updates, including ${topNames.length ? topNames.join(", ") : "community engineering discussions"}.`
        : `Automated 24-hour sweep checked ${audits.length} primary and community sources and found no meaningful official releases or high-signal community launches in this window.`),
    whyItMatters:
      aiSummary?.whyItMatters ??
      (p0Items.length > 0
        ? `${p0Items.length} P0 critical items require immediate developer or SRE attention (breaking CLI/SDK changes, advisories, or status incidents).`
        : "No P0 breaking releases or active security incidents were detected in the monitored feeds during this 24-hour window."),
    howToUse:
      "Scroll through the P0 and Official cards first, copy verified CLI upgrade commands directly from each card, and check the Source Audit panel at the bottom for any rate-limited or blocked upstream feeds.",
    availability: "Updated automatically daily via Cloudflare Workers Cron Trigger.",
    prerequisites: "Optional: set GITHUB_TOKEN for higher GitHub API limits and OPENAI_API_KEY or ANTHROPIC_API_KEY for AI executive synthesis.",
    commands: "claude --version\ncodex --version",
    sources: mappedItems.slice(0, 4).flatMap((i) => i.sources).slice(0, 4),
  };

  const allItems = [execItem, ...mappedItems];

  const quietAreas: string[] = [];
  const checkQuiet = (cat: CategoryId, label: string) => {
    if (!mappedItems.some((i) => i.category === cat)) {
      quietAreas.push(`${label}: No meaningful updates detected in the past 24 hours.`);
    }
  };
  checkQuiet("anthropic", "Official Anthropic (Claude Code / SDKs)");
  checkQuiet("openai", "Official OpenAI (Codex / SDKs / Blog)");
  checkQuiet("antigravity", "Google Antigravity & Google AI Dev");
  checkQuiet("mcp", "MCP SDKs, Servers, Plugins & Hooks");
  checkQuiet("podcasts", "Tech Era & AI Podcasts (7-day window)");
  checkQuiet("pricing", "Pricing & Usage Limit Changes");
  checkQuiet("breaking", "Breaking Changes & Status Incidents");
  checkQuiet("devops", "DevOps Spotlight (Kubernetes / Terraform / SRE)");

  const devopsAlert =
    mappedItems.find((i) => i.category === "devops")?.title ??
    "No P0 DevOps or Terraform/Kubernetes advisories detected in this 24h window.";

  return {
    editionDate,
    generatedAt: windowEnd.toISOString(),
    windowStart: windowStart.toISOString(),
    windowEnd: windowEnd.toISOString(),
    cronSchedule: env.CRON_SCHEDULE_LABEL || "Daily at 14:00 UTC (06:00 PT)",
    sourceMode: "live",
    aiEnriched: Boolean(aiSummary),
    stats: {
      totalItems: allItems.length,
      p0Count: allItems.filter((i) => i.priority === "P0").length,
      officialCount: allItems.filter((i) => i.trust === "official").length,
      communityCount: allItems.filter((i) => i.trust !== "official").length,
      sourcesChecked: audits.length,
      sourcesSucceeded: audits.filter((a) => a.status === "ok").length,
    },
    highlights: {
      topReleases: topNames.length
        ? topNames.join(" • ")
        : "No major official GitHub releases in this 24-hour window.",
      urgentDeadlines:
        p0Items.slice(0, 3).map((i) => `${i.product}: ${i.title}`) || ["No urgent P0 alerts in this window."],
      securityDevOpsAlert: devopsAlert,
    },
    items: allItems,
    communitySkills: COMMUNITY_SKILLS,
    quietAreas,
    sourceAudit: audits,
  };
}
