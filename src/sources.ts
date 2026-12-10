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
    repo: "anthropics/anthropic-sdk-typescript",
    product: "Anthropic TypeScript SDK",
    category: "anthropic",
    installCmd: (tag) => `npm install @anthropic-ai/sdk@${tag.replace(/^v/, "")}`,
  },
  {
    repo: "openai/codex",
    product: "OpenAI Codex CLI",
    category: "openai",
    installCmd: (tag) => `npm install -g @openai/codex@${tag.replace(/^rust-v|^v/, "")}`,
  },
  {
    repo: "openai/openai-node",
    product: "OpenAI Node SDK",
    category: "openai",
    installCmd: (tag) => `npm install openai@${tag.replace(/^v/, "")}`,
  },
  {
    repo: "openai/openai-python",
    product: "OpenAI Python SDK",
    category: "openai",
    installCmd: (tag) => `pip install -U openai==${tag.replace(/^v/, "")}`,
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
    repo: "modelcontextprotocol/servers",
    product: "MCP Reference Servers",
    category: "mcp",
  },
  {
    repo: "modelcontextprotocol/inspector",
    product: "MCP Inspector",
    category: "mcp",
    installCmd: () => "npx @modelcontextprotocol/inspector --version",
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
    keywordFilter: /\b(ai|llm|claude|openai|codex|mcp|agent|prompt injection|terraform|hashicorp|kubernetes|github|ci\/cd|supply chain|cryptography)\b/i,
  },
];

const HN_QUERIES = [
  { query: "Claude Code", category: "community" as CategoryId, minPoints: 10 },
  { query: "OpenAI Codex", category: "community" as CategoryId, minPoints: 10 },
  { query: "Anthropic Claude", category: "community" as CategoryId, minPoints: 20 },
  { query: "Model Context Protocol MCP", category: "mcp" as CategoryId, minPoints: 10 },
  { query: "Show HN Claude OR Codex OR MCP", category: "community" as CategoryId, minPoints: 5 },
  { query: "Kubernetes OR Terraform AI", category: "devops" as CategoryId, minPoints: 15 },
];

const REDDIT_SUBREDDITS = ["ClaudeAI", "ClaudeCode", "OpenAI", "LocalLLaMA"];

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function stripHtml(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseRssOrAtom(xml: string): Array<{ title: string; link: string; summary: string; publishedAt: string }> {
  const entries: Array<{ title: string; link: string; summary: string; publishedAt: string }> = [];

  const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
  for (const block of blocks.slice(0, 15)) {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? stripHtml(titleMatch[1]) : "";

    let link = "";
    const atomLink = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*\/?>/i);
    const rssLink = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    if (atomLink) link = atomLink[1].trim();
    else if (rssLink) link = stripHtml(rssLink[1]);

    const dateMatch = block.match(/<(pubDate|published|updated)[^>]*>([\s\S]*?)<\/\1>/i);
    const rawDate = dateMatch ? stripHtml(dateMatch[2]) : "";
    const parsedDate = rawDate ? new Date(rawDate) : null;
    if (!title || !link || !parsedDate || Number.isNaN(parsedDate.getTime())) continue;

    const descMatch = block.match(/<(description|summary|content)[^>]*>([\s\S]*?)<\/\1>/i);
    const summary = descMatch ? stripHtml(descMatch[2]).slice(0, 750) : title;

    entries.push({
      title,
      link,
      summary,
      publishedAt: parsedDate.toISOString(),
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
          note: `Atom feed HTTP ${res.status}`,
        },
      };
    }

    const xml = await res.text();
    const entries = parseRssOrAtom(xml).filter((e) => Date.parse(e.publishedAt) >= windowStartMs);

    const candidates: RawCandidate[] = [];
    for (const entry of entries) {
      const tag = extractTagFromGithubUrl(entry.link, entry.title);
      const isPre = /(alpha|beta|rc|pre)/i.test(tag);
      // Skip noisy repeated alpha cuts if we already have multiple pre-releases from same repo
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
  // Without GITHUB_TOKEN, shared Cloudflare Worker IPs hit api.github.com 60 req/hr limit quickly.
  // Use GitHub's public releases.atom feed directly (no API rate limit); use JSON API when GITHUB_TOKEN is set.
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
      const condensed = cleanBody
        .split("\n")
        .map((l) => l.replace(/^[\s*-]+/, "").trim())
        .filter((l) => l.length > 0 && !l.startsWith("Full Changelog:"))
        .slice(0, 8)
        .join(" • ")
        .slice(0, 750);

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

async function fetchRedditSubreddit(
  sub: string,
  windowStartMs: number
): Promise<{ candidates: RawCandidate[]; audit: SourceAudit }> {
  const url = `https://www.reddit.com/r/${sub}/new.json?limit=15`;
  try {
    const res = await fetchWithTimeout(url, {
      headers: { "User-Agent": "ai-news-scroll-worker/1.0 (daily developer digest)" },
    });
    if (!res.ok) {
      return {
        candidates: [],
        audit: {
          name: `Reddit: r/${sub}`,
          url: `https://www.reddit.com/r/${sub}/`,
          status: res.status === 403 || res.status === 429 ? "blocked" : "error",
          httpStatus: res.status,
          itemsFound: 0,
          note: res.status === 403 ? "Reddit blocks unauthenticated cloud/Worker IPs" : `HTTP ${res.status}`,
        },
      };
    }

    const json = (await res.json()) as {
      data?: {
        children?: Array<{
          data?: {
            title?: string;
            selftext?: string;
            permalink?: string;
            created_utc?: number;
            ups?: number;
            num_comments?: number;
          };
        }>;
      };
    };

    const candidates: RawCandidate[] = [];
    for (const child of json.data?.children ?? []) {
      const post = child.data;
      if (!post?.title || !post.permalink || !post.created_utc) continue;
      const pubMs = post.created_utc * 1000;
      if (pubMs < windowStartMs || (post.ups ?? 0) < 25) continue;

      const text = (post.selftext || "").replace(/\s+/g, " ").trim().slice(0, 420);
      candidates.push({
        sourceName: `Reddit: r/${sub}`,
        sourceKind: "reddit",
        trust: "community",
        defaultCategory: "community",
        product: `r/${sub}`,
        title: post.title,
        summary: text || `High-engagement community post on r/${sub} (${post.ups ?? 0} upvotes, ${post.num_comments ?? 0} comments).`,
        url: `https://www.reddit.com${post.permalink}`,
        publishedAt: new Date(pubMs).toISOString(),
        score: post.ups ?? 0,
        extraTags: [`r/${sub}`, "Community"],
      });
    }

    return {
      candidates,
      audit: {
        name: `Reddit: r/${sub}`,
        url: `https://www.reddit.com/r/${sub}/`,
        status: "ok",
        httpStatus: res.status,
        itemsFound: candidates.length,
      },
    };
  } catch (err) {
    return {
      candidates: [],
      audit: {
        name: `Reddit: r/${sub}`,
        url: `https://www.reddit.com/r/${sub}/`,
        status: "blocked",
        itemsFound: 0,
        note: err instanceof Error ? err.message : "Blocked or unreachable from Worker",
      },
    };
  }
}

export async function collectAllSources(
  windowStartMs: number,
  env: Env
): Promise<{ candidates: RawCandidate[]; audits: SourceAudit[] }> {
  const [ghResults, rssResults, hnResult, redditResults] = await Promise.all([
    Promise.all(GITHUB_RELEASE_TARGETS.map((t) => fetchGithubReleases(t, windowStartMs, env))),
    Promise.all(RSS_FEED_TARGETS.map((t) => fetchRssFeed(t, windowStartMs))),
    fetchHackerNews(windowStartMs),
    Promise.all(REDDIT_SUBREDDITS.map((s) => fetchRedditSubreddit(s, windowStartMs))),
  ]);

  const candidates: RawCandidate[] = [];
  const audits: SourceAudit[] = [];

  for (const r of [...ghResults, ...rssResults, hnResult, ...redditResults]) {
    candidates.push(...r.candidates);
    audits.push(r.audit);
  }

  audits.push({
    name: "X (Twitter)",
    url: "https://x.com/",
    status: "blocked",
    itemsFound: 0,
    note: "Direct unauthenticated crawling of X is unsupported; vendor X announcements are covered via official RSS, GitHub, and HN.",
  });

  return { candidates, audits };
}
