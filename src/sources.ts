import type { CategoryId, Env, RawCandidate, SourceAudit, TrustLevel } from "./types";

interface GithubRepoTarget {
  repo: string;
  product: string;
  category: CategoryId;
  installCmd?: (tag: string) => string;
}

export const GITHUB_RELEASE_TARGETS: GithubRepoTarget[] = [
  {
    repo: "anthropics/claude-code",
    product: "Claude Code",
    category: "anthropic",
    installCmd: () => "claude update && claude --version",
  },
  {
    repo: "anthropics/claude-agent-sdk-typescript",
    product: "Claude Agent SDK (TS)",
    category: "anthropic",
    installCmd: (tag) => `npm install @anthropic-ai/claude-agent-sdk@${tag.replace(/^v/, "")}`,
  },
  {
    repo: "anthropics/claude-agent-sdk-python",
    product: "Claude Agent SDK (Python)",
    category: "anthropic",
    installCmd: (tag) => `pip install -U claude-agent-sdk==${tag.replace(/^v/, "")}`,
  },
  {
    repo: "anthropics/anthropic-sdk-python",
    product: "Anthropic Python SDK",
    category: "anthropic",
    installCmd: (tag) => `pip install -U anthropic==${tag.replace(/^v/, "")}`,
  },
  {
    repo: "openai/codex",
    product: "OpenAI Codex CLI",
    category: "openai",
    installCmd: (tag) => `npm install -g @openai/codex@${tag.replace(/^rust-v|^v/, "")}`,
  },
  {
    repo: "google-antigravity/antigravity-cli",
    product: "Google Antigravity CLI",
    category: "antigravity",
    installCmd: () => "agy --version",
  },
  {
    repo: "google-antigravity/antigravity-sdk-python",
    product: "Antigravity Python SDK",
    category: "antigravity",
    installCmd: (tag) => `pip install -U antigravity-sdk==${tag.replace(/^v/, "")}`,
  },
  {
    repo: "modelcontextprotocol/go-sdk",
    product: "MCP Go SDK",
    category: "mcp",
    installCmd: (tag) => `go get github.com/modelcontextprotocol/go-sdk@${tag}`,
  },
  {
    repo: "modelcontextprotocol/typescript-sdk",
    product: "MCP TypeScript SDK",
    category: "mcp",
    installCmd: (tag) => `npm install @modelcontextprotocol/sdk@${tag.replace(/^v/, "")}`,
  },
  {
    repo: "modelcontextprotocol/python-sdk",
    product: "MCP Python SDK",
    category: "mcp",
    installCmd: (tag) => `pip install -U mcp==${tag.replace(/^v/, "")}`,
  },
  {
    repo: "modelcontextprotocol/inspector",
    product: "MCP Inspector",
    category: "mcp",
    installCmd: () => "npx @modelcontextprotocol/inspector --version",
  },
  {
    repo: "obra/superpowers",
    product: "Superpowers Skills",
    category: "skills",
    installCmd: () => "npx skills add obra/superpowers",
  },
  {
    repo: "sickn33/agentic-awesome-skills",
    product: "Agentic Awesome Skills",
    category: "skills",
    installCmd: () => "npx skills add sickn33/agentic-awesome-skills",
  },
  {
    repo: "hashicorp/terraform",
    product: "Terraform",
    category: "devops",
  },
  {
    repo: "kubernetes/kubernetes",
    product: "Kubernetes",
    category: "devops",
  },
];

interface FeedTarget {
  name: string;
  url: string;
  product: string;
  category: CategoryId;
  trust: TrustLevel;
  keywordFilter?: RegExp;
}

export const RSS_FEED_TARGETS: FeedTarget[] = [
  {
    name: "OpenAI Official News RSS",
    url: "https://openai.com/news/rss.xml",
    product: "OpenAI Blog",
    category: "openai",
    trust: "official",
  },
  {
    name: "Google Developers Blog RSS",
    url: "https://blog.google/technology/developers/rss/",
    product: "Google Antigravity & Dev",
    category: "antigravity",
    trust: "official",
  },
  {
    name: "Google AI Blog RSS",
    url: "https://blog.google/technology/ai/rss/",
    product: "Google AI & Antigravity",
    category: "antigravity",
    trust: "official",
  },
  {
    name: "Claude Status Feed",
    url: "https://status.claude.com/history.atom",
    product: "Claude Status",
    category: "breaking",
    trust: "official",
  },
  {
    name: "OpenAI Status Feed",
    url: "https://status.openai.com/history.atom",
    product: "OpenAI Status",
    category: "breaking",
    trust: "official",
  },
  {
    name: "HashiCorp Security Bulletins",
    url: "https://discuss.hashicorp.com/c/security/52.rss",
    product: "HashiCorp / Terraform / Vault",
    category: "devops",
    trust: "official",
  },
  {
    name: "Kubernetes Official Blog",
    url: "https://kubernetes.io/feed.xml",
    product: "Kubernetes",
    category: "devops",
    trust: "official",
  },
  {
    name: "The Hacker News (AI & DevOps Security)",
    url: "https://feeds.feedburner.com/TheHackersNews",
    product: "Security Threat Intel",
    category: "devops",
    trust: "community",
    keywordFilter:
      /\b(ai|llm|claude|openai|codex|antigravity|mcp|agent|prompt injection|terraform|hashicorp|kubernetes|github|ci\/cd|supply chain|cryptography)\b/i,
  },
];

interface PodcastTarget {
  name: string;
  url: string;
  show: string;
  focusTag: string;
}

export const PODCAST_FEED_TARGETS: PodcastTarget[] = [
  {
    name: "Podcast: Latent Space",
    url: "https://api.substack.com/feed/podcast/1084089.rss",
    show: "Latent Space (AI Engineering)",
    focusTag: "AI Engineering",
  },
  {
    name: "Podcast: Dwarkesh Podcast",
    url: "https://www.dwarkesh.com/feed",
    show: "Dwarkesh Podcast",
    focusTag: "Frontier AI",
  },
  {
    name: "Podcast: Hard Fork (NYT)",
    url: "https://feeds.simplecast.com/6HKOhNgS",
    show: "Hard Fork",
    focusTag: "Tech Era",
  },
  {
    name: "Podcast: Practical AI",
    url: "https://practicalai.show/rss",
    show: "Practical AI",
    focusTag: "Applied AI",
  },
  {
    name: "Podcast: No Priors",
    url: "https://feeds.megaphone.fm/nopriors",
    show: "No Priors (AI & Startups)",
    focusTag: "AI Builders",
  },
  {
    name: "Podcast: The Changelog",
    url: "https://changelog.com/podcast/feed",
    show: "The Changelog",
    focusTag: "Software Dev",
  },
  {
    name: "Podcast: Syntax.fm",
    url: "https://feed.syntax.fm/rss",
    show: "Syntax.fm",
    focusTag: "Web & Dev Tooling",
  },
];

const HN_QUERIES = [
  { query: "Claude Code", category: "community" as CategoryId, minPoints: 10 },
  { query: "OpenAI Codex", category: "community" as CategoryId, minPoints: 10 },
  { query: "Anthropic Claude", category: "community" as CategoryId, minPoints: 20 },
  { query: "Google Antigravity OR Antigravity IDE OR antigravity-cli", category: "antigravity" as CategoryId, minPoints: 3 },
  { query: "Model Context Protocol MCP", category: "mcp" as CategoryId, minPoints: 10 },
  { query: "\"SKILL.md\" OR \"superpowers\" OR \"agent skills\"", category: "skills" as CategoryId, minPoints: 5 },
  { query: "Show HN Claude OR Codex OR MCP", category: "community" as CategoryId, minPoints: 5 },
  { query: "Kubernetes OR Terraform AI", category: "devops" as CategoryId, minPoints: 15 },
];

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : "";
    })
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

export function stripHtml(input: string): string {
  // Unwrap CDATA and decode XML-escaped HTML (e.g. GitHub Atom <content type="html">&lt;h3&gt;...)
  const unwrapped = input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const decoded = decodeEntities(decodeEntities(unwrapped));

  return decoded
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(h[1-6])>/gi, ": ")
    .replace(/<\/(li|p|div|tr)>/gi, " • ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .replace(/(\s*•\s*){2,}/g, " • ")
    .replace(/:\s*•\s*/g, ": ")
    .replace(/^\s*•\s*|\s*•\s*$/g, "")
    .trim();
}

export function truncateClean(text: string, maxLen = 720): string {
  if (text.length <= maxLen) return text;
  const slice = text.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace > maxLen * 0.7 ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[\s•,:;-]+$/, "")}…`;
}

export function formatDuration(raw?: string): string | undefined {
  if (!raw) return undefined;
  const clean = raw.trim();
  if (!clean) return undefined;
  if (/^\d+$/.test(clean)) {
    const totalSec = Number(clean);
    if (!Number.isFinite(totalSec) || totalSec <= 0) return undefined;
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${Math.max(1, m)}m`;
  }
  const parts = clean.split(":").map((p) => Number(p));
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    const [h, m] = parts;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }
  if (parts.length === 2 && parts.every(Number.isFinite)) {
    return `${parts[0]}m`;
  }
  return clean;
}

export interface ParsedFeedEntry {
  title: string;
  link: string;
  summary: string;
  publishedAt: string;
  audioUrl?: string;
  duration?: string;
}

export function parseRssOrAtom(xml: string): ParsedFeedEntry[] {
  const entries: ParsedFeedEntry[] = [];

  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
  for (const block of blocks.slice(0, 15)) {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripHtml(titleMatch[1]) : "";

    let link = "";
    const atomLink = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*\/?>/i);
    const rssLink = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    if (atomLink) link = atomLink[1].trim();
    else if (rssLink) link = stripHtml(rssLink[1]);

    const encMatch = block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*>/i);
    const audioUrl = encMatch ? encMatch[1].replace(/&amp;/g, "&").trim() : undefined;
    if (!link && audioUrl) link = audioUrl;

    const durMatch = block.match(/<itunes:duration[^>]*>([\s\S]*?)<\/itunes:duration>/i);
    const duration = durMatch ? formatDuration(stripHtml(durMatch[1])) : undefined;

    const dateMatch = block.match(/<(pubDate|published|updated)[^>]*>([\s\S]*?)<\/\1>/i);
    const rawDate = dateMatch ? stripHtml(dateMatch[2]) : "";
    const parsedDate = rawDate ? new Date(rawDate) : null;
    if (!title || !link || !parsedDate || Number.isNaN(parsedDate.getTime())) continue;

    const descMatch = block.match(/<(description|summary|content:encoded|content|itunes:summary)[^>]*>([\s\S]*?)<\/\1>/i);
    const summary = descMatch ? truncateClean(stripHtml(descMatch[2]), 720) : title;

    entries.push({
      title,
      link,
      summary,
      publishedAt: parsedDate.toISOString(),
      audioUrl,
      duration,
    });
  }
  return entries;
}

function extractTagFromGithubUrl(url: string, fallbackTitle: string): string {
  const m = url.match(/\/releases\/tag\/([^/?#]+)/);
  if (m) return decodeURIComponent(m[1]);
  return fallbackTitle.split(/\s+/)[0] || fallbackTitle;
}

async function fetchGithubReleasesAtom(
  target: GithubRepoTarget,
  windowStartMs: number
): Promise<{ candidates: RawCandidate[]; audit: SourceAudit }> {
  const atomUrl = `https://github.com/${target.repo}/releases.atom`;
  try {
    const res = await fetchWithTimeout(atomUrl, {
      headers: {
        Accept: "application/atom+xml, application/xml, text/xml",
        "User-Agent": "ai-news-scroll-worker/1.0",
      },
    });
    if (!res.ok) {
      return {
        candidates: [],
        audit: {
          name: `GitHub: ${target.repo}`,
          url: `https://github.com/${target.repo}/releases`,
          status: res.status === 403 || res.status === 429 ? "blocked" : "error",
          httpStatus: res.status,
          itemsFound: 0,
          note:
            res.status === 429 || res.status === 403
              ? "GitHub rate-limited unauthenticated Worker IP; add GITHUB_TOKEN secret."
              : `Atom feed HTTP ${res.status}`,
        },
      };
    }

    const xml = await res.text();
    const entries = parseRssOrAtom(xml).filter((e) => Date.parse(e.publishedAt) >= windowStartMs);

    const candidates: RawCandidate[] = [];
    for (const entry of entries) {
      const tag = extractTagFromGithubUrl(entry.link, entry.title);
      const isPre = /(alpha|beta|rc|pre)/i.test(tag);
      if (isPre && candidates.some((c) => c.trust === "experimental")) continue;

      candidates.push({
        sourceName: `GitHub: ${target.repo}`,
        sourceKind: "github_release",
        trust: isPre ? "experimental" : "official",
        defaultCategory: target.category,
        product: `${target.product} ${tag}`,
        title: `${target.product} ${tag}${isPre ? " (Pre-release)" : ""} Released`,
        summary: entry.summary || `Published ${tag} on GitHub Releases.`,
        url: entry.link,
        publishedAt: entry.publishedAt,
        suggestedCommand: target.installCmd ? target.installCmd(tag) : "",
        extraTags: isPre ? ["Pre-release", "GitHub Release"] : ["GitHub Release"],
      });
    }

    return {
      candidates,
      audit: {
        name: `GitHub: ${target.repo}`,
        url: `https://github.com/${target.repo}/releases`,
        status: "ok",
        httpStatus: res.status,
        itemsFound: candidates.length,
        note: candidates.length === 0 ? "No releases in window (Atom)" : "Fetched via Atom feed",
      },
    };
  } catch (err) {
    return {
      candidates: [],
      audit: {
        name: `GitHub: ${target.repo}`,
        url: `https://github.com/${target.repo}/releases`,
        status: "error",
        itemsFound: 0,
        note: err instanceof Error ? err.message : "Atom fetch error",
      },
    };
  }
}

async function fetchGithubReleases(
  target: GithubRepoTarget,
  windowStartMs: number,
  env: Env
): Promise<{ candidates: RawCandidate[]; audit: SourceAudit }> {
  if (!env.GITHUB_TOKEN) {
    return fetchGithubReleasesAtom(target, windowStartMs);
  }

  const url = `https://api.github.com/repos/${target.repo}/releases?per_page=6`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    "User-Agent": "ai-news-scroll-worker/1.0",
  };

  try {
    const res = await fetchWithTimeout(url, { headers });
    if (res.status === 403 || res.status === 429) {
      return fetchGithubReleasesAtom(target, windowStartMs);
    }
    if (!res.ok) {
      return {
        candidates: [],
        audit: {
          name: `GitHub: ${target.repo}`,
          url: `https://github.com/${target.repo}/releases`,
          status: "error",
          httpStatus: res.status,
          itemsFound: 0,
          note: `HTTP ${res.status}`,
        },
      };
    }

    const releases = (await res.json()) as Array<{
      tag_name: string;
      name?: string;
      body?: string;
      html_url: string;
      published_at?: string;
      created_at?: string;
      prerelease?: boolean;
      draft?: boolean;
    }>;

    const candidates: RawCandidate[] = [];
    for (const rel of releases) {
      if (rel.draft) continue;
      const pubStr = rel.published_at || rel.created_at;
      if (!pubStr) continue;
      const pubMs = Date.parse(pubStr);
      if (Number.isNaN(pubMs) || pubMs < windowStartMs) continue;
      if (rel.prerelease && candidates.some((c) => c.trust === "experimental")) continue;

      const cleanBody = (rel.body || "").replace(/\r\n/g, "\n").trim();
      const condensed = truncateClean(
        cleanBody
          .split("\n")
          .map((l) => l.replace(/^[\s*-]+/, "").trim())
          .filter((l) => l.length > 0 && !l.startsWith("Full Changelog:"))
          .slice(0, 8)
          .join(" • "),
        720
      );

      candidates.push({
        sourceName: `GitHub: ${target.repo}`,
        sourceKind: "github_release",
        trust: rel.prerelease ? "experimental" : "official",
        defaultCategory: target.category,
        product: `${target.product} ${rel.tag_name}`,
        title: `${target.product} ${rel.tag_name}${rel.prerelease ? " (Pre-release)" : ""} Released`,
        summary: condensed || `Published ${rel.tag_name} on GitHub Releases.`,
        body: cleanBody,
        url: rel.html_url,
        publishedAt: new Date(pubMs).toISOString(),
        suggestedCommand: target.installCmd ? target.installCmd(rel.tag_name) : "",
        extraTags: rel.prerelease ? ["Pre-release", "GitHub Release"] : ["GitHub Release"],
      });
    }

    return {
      candidates,
      audit: {
        name: `GitHub: ${target.repo}`,
        url: `https://github.com/${target.repo}/releases`,
        status: "ok",
        httpStatus: res.status,
        itemsFound: candidates.length,
        note: candidates.length === 0 ? "No releases in window" : undefined,
      },
    };
  } catch {
    return fetchGithubReleasesAtom(target, windowStartMs);
  }
}

async function fetchRssFeed(
  target: FeedTarget,
  windowStartMs: number
): Promise<{ candidates: RawCandidate[]; audit: SourceAudit }> {
  try {
    const res = await fetchWithTimeout(target.url, {
      headers: { "User-Agent": "ai-news-scroll-worker/1.0" },
    });
    if (!res.ok) {
      return {
        candidates: [],
        audit: {
          name: target.name,
          url: target.url,
          status: res.status === 403 || res.status === 429 ? "blocked" : "error",
          httpStatus: res.status,
          itemsFound: 0,
          note: `HTTP ${res.status}`,
        },
      };
    }

    const xml = await res.text();
    const parsed = parseRssOrAtom(xml).filter((e) => {
      if (Date.parse(e.publishedAt) < windowStartMs) return false;
      if (target.keywordFilter && !target.keywordFilter.test(`${e.title} ${e.summary}`)) return false;
      return true;
    });

    const candidates: RawCandidate[] = parsed.map((entry) => ({
      sourceName: target.name,
      sourceKind: "rss",
      trust: target.trust,
      defaultCategory: target.category,
      product: target.product,
      title: entry.title,
      summary: entry.summary,
      url: entry.link,
      publishedAt: entry.publishedAt,
      extraTags: [target.trust === "official" ? "Official Feed" : "Security Feed"],
    }));

    return {
      candidates,
      audit: {
        name: target.name,
        url: target.url,
        status: "ok",
        httpStatus: res.status,
        itemsFound: candidates.length,
        note: candidates.length === 0 ? "No matching entries in window" : undefined,
      },
    };
  } catch (err) {
    return {
      candidates: [],
      audit: {
        name: target.name,
        url: target.url,
        status: "error",
        itemsFound: 0,
        note: err instanceof Error ? err.message : "Fetch error",
      },
    };
  }
}

async function fetchPodcastFeed(
  target: PodcastTarget,
  podcastWindowStartMs: number
): Promise<{ candidates: RawCandidate[]; audit: SourceAudit }> {
  try {
    const res = await fetchWithTimeout(target.url, {
      headers: { "User-Agent": "ai-news-scroll-worker/1.0" },
    });
    if (!res.ok) {
      return {
        candidates: [],
        audit: {
          name: target.name,
          url: target.url,
          status: res.status === 403 || res.status === 429 ? "blocked" : "error",
          httpStatus: res.status,
          itemsFound: 0,
          note: `HTTP ${res.status}`,
        },
      };
    }

    const xml = await res.text();
    const episodes = parseRssOrAtom(xml)
      .filter((e) => Date.parse(e.publishedAt) >= podcastWindowStartMs)
      .slice(0, 2); // Up to 2 latest episodes per show in the 7-day window

    const candidates: RawCandidate[] = episodes.map((ep) => ({
      sourceName: target.show,
      sourceKind: "podcast",
      trust: "community",
      defaultCategory: "podcasts",
      product: target.show,
      title: ep.title,
      summary: ep.summary,
      url: ep.link,
      publishedAt: ep.publishedAt,
      audioUrl: ep.audioUrl,
      duration: ep.duration,
      extraTags: ["Podcast", target.focusTag],
    }));

    return {
      candidates,
      audit: {
        name: target.name,
        url: target.url,
        status: "ok",
        httpStatus: res.status,
        itemsFound: candidates.length,
        note: candidates.length === 0 ? "No episodes in 7-day window" : "7-day podcast window",
      },
    };
  } catch (err) {
    return {
      candidates: [],
      audit: {
        name: target.name,
        url: target.url,
        status: "error",
        itemsFound: 0,
        note: err instanceof Error ? err.message : "Fetch error",
      },
    };
  }
}

async function fetchHackerNews(
  windowStartMs: number
): Promise<{ candidates: RawCandidate[]; audit: SourceAudit }> {
  const sinceSec = Math.floor(windowStartMs / 1000);
  const candidates: RawCandidate[] = [];
  let succeeded = 0;

  await Promise.all(
    HN_QUERIES.map(async ({ query, category, minPoints }) => {
      const apiUrl = `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(query)}&tags=story&numericFilters=created_at_i>${sinceSec},points>=${minPoints}&hitsPerPage=6`;
      try {
        const res = await fetchWithTimeout(apiUrl, {
          headers: { "User-Agent": "ai-news-scroll-worker/1.0" },
        });
        if (!res.ok) return;
        succeeded++;
        const data = (await res.json()) as {
          hits?: Array<{
            objectID: string;
            title?: string;
            url?: string;
            points?: number;
            num_comments?: number;
            created_at?: string;
          }>;
        };
        for (const hit of data.hits ?? []) {
          if (!hit.title || !hit.created_at) continue;
          const isShowHn = /^show hn:/i.test(hit.title);
          const hnUrl = `https://news.ycombinator.com/item?id=${hit.objectID}`;
          candidates.push({
            sourceName: "Hacker News",
            sourceKind: "hacker_news",
            trust: isShowHn ? "experimental" : "community",
            defaultCategory: category,
            product: isShowHn ? "Show HN Community Tool" : "Hacker News Discussion",
            title: hit.title,
            summary: `Community thread with ${hit.points ?? 0} points and ${hit.num_comments ?? 0} comments on Hacker News.${hit.url ? ` Linked resource: ${hit.url}` : ""}`,
            url: hit.url || hnUrl,
            publishedAt: new Date(hit.created_at).toISOString(),
            score: hit.points ?? 0,
            extraTags: isShowHn ? ["Show HN", "Community"] : ["Hacker News"],
          });
        }
      } catch {
        // Handled in aggregate audit below
      }
    })
  );

  return {
    candidates,
    audit: {
      name: "Hacker News (Algolia API)",
      url: "https://news.ycombinator.com/",
      status: succeeded > 0 ? "ok" : "error",
      itemsFound: candidates.length,
      note: succeeded === 0 ? "All Algolia queries failed" : `${succeeded}/${HN_QUERIES.length} topic queries succeeded`,
    },
  };
}

export async function collectAllSources(
  windowStartMs: number,
  env: Env
): Promise<{ candidates: RawCandidate[]; audits: SourceAudit[] }> {
  const podcastDays = Math.max(1, Number(env.PODCAST_WINDOW_DAYS || "7") || 7);
  const podcastWindowStartMs = Date.now() - podcastDays * 24 * 3600 * 1000;

  // Total outbound subrequests: 13 GitHub + 8 RSS + 7 Podcasts + 7 HN = 35 (well below CF Workers 50 limit)
  const [ghResults, rssResults, podcastResults, hnResult] = await Promise.all([
    Promise.all(GITHUB_RELEASE_TARGETS.map((t) => fetchGithubReleases(t, windowStartMs, env))),
    Promise.all(RSS_FEED_TARGETS.map((t) => fetchRssFeed(t, windowStartMs))),
    Promise.all(PODCAST_FEED_TARGETS.map((t) => fetchPodcastFeed(t, podcastWindowStartMs))),
    fetchHackerNews(windowStartMs),
  ]);

  const candidates: RawCandidate[] = [];
  const audits: SourceAudit[] = [];

  for (const r of [...ghResults, ...rssResults, ...podcastResults, hnResult]) {
    candidates.push(...r.candidates);
    audits.push(r.audit);
  }

  // Disclose platforms that block unauthenticated Worker egress without wasting subrequests
  audits.push(
    {
      name: "Reddit (r/ClaudeAI, r/ClaudeCode, r/OpenAI, r/LocalLLaMA)",
      url: "https://www.reddit.com/r/ClaudeAI/",
      status: "blocked",
      httpStatus: 403,
      itemsFound: 0,
      note: "Reddit blocks unauthenticated cloud/Cloudflare Worker IPs (403).",
    },
    {
      name: "X (Twitter)",
      url: "https://x.com/",
      status: "blocked",
      itemsFound: 0,
      note: "Direct unauthenticated crawling of X is unsupported; vendor updates covered via RSS, GitHub & HN.",
    }
  );

  return { candidates, audits };
}
