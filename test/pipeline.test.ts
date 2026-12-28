import { describe, expect, it } from "vitest";
import worker from "../src/index";
import {
  buildMokrisDailyData,
  isAllowedMokrisUrl,
  MOKRIS_ALLOWED_SITES,
  SEED_MOKRIS_DATA,
  selectTop5Candidates,
} from "../src/mokris";
import { buildDailyEdition, classifyCandidate, deduplicateCandidates } from "../src/pipeline";
import { formatDuration, parseRssOrAtom } from "../src/sources";
import type { RawCandidate } from "../src/types";

describe("RSS / Atom & Podcast parsing", () => {
  it("parses Atom entries with href links and CDATA summaries", () => {
    const atom = `<?xml version="1.0" encoding="utf-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title><![CDATA[Claude iOS Purchases Incident Resolved]]></title>
          <link href="https://status.claude.com/incidents/123" />
          <updated>2026-12-09T01:57:00Z</updated>
          <summary><![CDATA[<p>Resolved upstream issue.</p>]]></summary>
        </entry>
      </feed>`;
    const parsed = parseRssOrAtom(atom);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe("Claude iOS Purchases Incident Resolved");
    expect(parsed[0].link).toBe("https://status.claude.com/incidents/123");
    expect(parsed[0].summary).toBe("Resolved upstream issue.");
  });

  it("parses podcast RSS audio enclosure URLs and itunes:duration", () => {
    const rss = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
        <channel>
          <item>
            <title>Inside Agentic Coding &#x2014; 2026</title>
            <link>https://latent.space/p/agentic-2026</link>
            <pubDate>Tue, 08 Dec 2026 16:00:00 GMT</pubDate>
            <description><![CDATA[<p>Deep dive into coding agents.</p>]]></description>
            <enclosure url="https://cdn.example.com/ep123.mp3" type="audio/mpeg" length="42000" />
            <itunes:duration>4320</itunes:duration>
          </item>
        </channel>
      </rss>`;
    const parsed = parseRssOrAtom(rss);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].title).toBe("Inside Agentic Coding — 2026");
    expect(parsed[0].audioUrl).toBe("https://cdn.example.com/ep123.mp3");
    expect(parsed[0].duration).toBe("1h 12m");
    expect(formatDuration("00:54:10")).toBe("54m");
  });

  it("strips XML-escaped HTML tags from GitHub Atom release content cleanly", () => {
    const ghAtom = `<?xml version="1.0" encoding="UTF-8"?>
      <feed xmlns="http://www.w3.org/2005/Atom">
        <entry>
          <title>v2.19.0</title>
          <link href="https://github.com/anthropics/anthropic-sdk-python/releases/tag/v2.19.0" />
          <updated>2026-12-09T18:49:00Z</updated>
          <content type="html">&lt;h3&gt;Features&lt;/h3&gt;&lt;ul&gt;&lt;li&gt;&lt;p&gt;&lt;strong&gt;api:&lt;/strong&gt; add &lt;code&gt;async_tools&lt;/code&gt;&lt;/p&gt;&lt;/li&gt;&lt;li&gt;&lt;p&gt;&lt;strong&gt;api:&lt;/strong&gt; add cryptanalysis refusal&lt;/p&gt;&lt;/li&gt;&lt;/ul&gt;</content>
        </entry>
      </feed>`;
    const parsed = parseRssOrAtom(ghAtom);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].summary).not.toContain("<");
    expect(parsed[0].summary).not.toContain(">");
    expect(parsed[0].summary).toContain("Features: api: add async_tools");
    expect(parsed[0].summary).toContain("api: add cryptanalysis refusal");
  });
});

describe("Deduplication & Classification", () => {
  it("deduplicates by canonical URL and prefers official over community", () => {
    const items: RawCandidate[] = [
      {
        sourceName: "Hacker News",
        sourceKind: "hacker_news",
        trust: "community",
        defaultCategory: "community",
        product: "HN",
        title: "Claude Code 2.1.340 is out",
        summary: "Community discussion",
        url: "https://github.com/anthropics/claude-code/releases?utm_source=hn",
        publishedAt: "2026-12-09T01:00:00Z",
      },
      {
        sourceName: "GitHub: anthropics/claude-code",
        sourceKind: "github_release",
        trust: "official",
        defaultCategory: "anthropic",
        product: "Claude Code v2.1.340",
        title: "Claude Code v2.1.340 Released",
        summary: "Official release notes with breaking self-hosted runner change",
        url: "https://github.com/anthropics/claude-code/releases",
        publishedAt: "2026-12-08T22:05:00Z",
      },
    ];
    const deduped = deduplicateCandidates(items);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].trust).toBe("official");
  });

  it("collapses near-duplicate community headlines covering the same story", () => {
    const items: RawCandidate[] = [
      {
        sourceName: "Hacker News",
        sourceKind: "hacker_news",
        trust: "community",
        defaultCategory: "community",
        product: "HN",
        title: "Anthropic bans using Claude to crack encryption systems",
        summary: "Story A",
        url: "https://example.com/a",
        publishedAt: "2026-12-09T10:00:00Z",
        score: 120,
      },
      {
        sourceName: "Hacker News",
        sourceKind: "hacker_news",
        trust: "community",
        defaultCategory: "community",
        product: "HN",
        title: "Anthropic tries to block Claude from being used to crack encryption systems",
        summary: "Story B",
        url: "https://example.com/b",
        publishedAt: "2026-12-09T11:00:00Z",
        score: 40,
      },
    ];
    const deduped = deduplicateCandidates(items);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].url).toBe("https://example.com/a");
  });

  it("classifies security/breaking DevOps bulletins as P0 devops", () => {
    const res = classifyCandidate({
      sourceName: "HashiCorp Security Bulletins",
      sourceKind: "rss",
      trust: "official",
      defaultCategory: "devops",
      product: "HashiCorp / Terraform / Vault",
      title: "HCSEC-2026-64: CI Compromise restricts Terraform releases",
      summary: "Pause automated Terraform upgrades due to CI compromise.",
      url: "https://discuss.hashicorp.com/t/hcsec-2026-64/78844",
      publishedAt: "2026-12-08T20:00:00Z",
    });
    expect(res.category).toBe("devops");
    expect(res.priority).toBe("P0");
  });

  it("explicitly reports quiet categories when no updates exist in window", async () => {
    const end = new Date("2026-12-09T15:00:00Z");
    const start = new Date("2026-12-08T15:00:00Z");
    const edition = await buildDailyEdition([], [], start, end, {});
    expect(edition.items).toHaveLength(1); // Executive summary only
    expect(edition.quietAreas.length).toBeGreaterThanOrEqual(5);
  });
});

describe("Cloudflare Worker API endpoints", () => {
  const dummyCtx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;

  it("serves seeded edition and communitySkills from GET /api/news when KV is empty", async () => {
    const res = await worker.fetch(new Request("https://example.workers.dev/api/news"), {}, dummyCtx);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      editionDate: string;
      items: unknown[];
      communitySkills: Array<{ repo: string }>;
    };
    expect(json.editionDate).toBe("2026-12-09");
    expect(json.items.length).toBeGreaterThan(10);
    expect(json.communitySkills.some((s) => s.repo === "obra/superpowers")).toBe(true);
  });

  it("serves health metadata from GET /api/health", async () => {
    const res = await worker.fetch(new Request("https://example.workers.dev/api/health"), {}, dummyCtx);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { status: string; latestEditionDate: string };
    expect(json.status).toBe("ok");
    expect(json.latestEditionDate).toBe("2026-12-09");
  });

  it("enforces ADMIN_TOKEN on POST /api/refresh when configured", async () => {
    const res = await worker.fetch(
      new Request("https://example.workers.dev/api/refresh", { method: "POST" }),
      { ADMIN_TOKEN: "super-secret" },
      dummyCtx
    );
    expect(res.status).toBe(401);
  });

  it("serves compact widget JSON from GET /api/widget with category filtering", async () => {
    const res = await worker.fetch(
      new Request("https://example.workers.dev/api/widget?category=anthropic&limit=3"),
      {},
      dummyCtx
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      category: string;
      items: Array<{ category: string; appUrl: string }>;
    };
    expect(json.category).toBe("anthropic");
    expect(json.items.length).toBeGreaterThan(0);
    expect(json.items.length).toBeLessThanOrEqual(3);
    expect(json.items.every((i) => i.category === "anthropic")).toBe(true);
    expect(json.items[0].appUrl).toContain("https://example.workers.dev/?cat=anthropic#card-");
  });

  it("serves valid RSS 2.0 XML from GET /rss.xml", async () => {
    const res = await worker.fetch(new Request("https://example.workers.dev/rss.xml"), {}, dummyCtx);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/rss+xml");
    const xml = await res.text();
    expect(xml).toContain("<rss version=\"2.0\"");
    expect(xml).toContain("<channel>");
    expect(xml).toContain("<item>");
    expect(xml).toContain("https://example.workers.dev/rss.xml");
  });

  it("serves syntactically valid Scriptable widget JS from GET /scriptable.js", async () => {
    const res = await worker.fetch(new Request("https://example.workers.dev/scriptable.js"), {}, dummyCtx);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/javascript");
    const code = await res.text();
    expect(code).toContain('const BASE_URL = "https://example.workers.dev";');
    expect(code).toContain("Script.setWidget(widget)");
    // Wrap top-level await in async function to verify clean JS syntax
    expect(() => new Function(`return async () => {\n${code}\n}`)).not.toThrow();
  });

  it("serves Top 5 + Thai Mokris video idea from GET /data.json and GET /api/widget?category=top5", async () => {
    const res = await worker.fetch(new Request("https://example.workers.dev/data.json"), {}, dummyCtx);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      windowHours: number;
      maxStories: number;
      stories: Array<{ domain: string; url: string }>;
      mokrisVideoIdea: { titleTh: string; beatsTh: string[] };
    };
    expect(json.windowHours).toBe(48);
    expect(json.maxStories).toBe(5);
    expect(json.stories.length).toBeLessThanOrEqual(5);
    expect(json.stories.every((s) => isAllowedMokrisUrl(s.url))).toBe(true);
    expect(json.mokrisVideoIdea.titleTh.length).toBeGreaterThan(5);
    expect(json.mokrisVideoIdea.beatsTh.length).toBeGreaterThanOrEqual(3);

    const wRes = await worker.fetch(
      new Request("https://example.workers.dev/api/widget?category=top5"),
      {},
      dummyCtx
    );
    expect(wRes.status).toBe(200);
    const wJson = (await wRes.json()) as { category: string; items: unknown[] };
    expect(wJson.category).toBe("mokris");
    expect(wJson.items.length).toBeGreaterThan(0);
  });
});

describe("Top 5 (48h) + 7 Allowed Sites + Thai Mokris Atomic Pipeline", () => {
  it("enforces the exact 7 allowed domains", () => {
    expect(MOKRIS_ALLOWED_SITES).toHaveLength(7);
    expect(isAllowedMokrisUrl("https://www.bleepingcomputer.com/news/security/test/")).toBe(true);
    expect(isAllowedMokrisUrl("https://thenewstack.io/kubernetes-agent-update/")).toBe(true);
    expect(isAllowedMokrisUrl("https://techcrunch.com/2026/12/26/ai-agents/")).toBe(true);
    expect(isAllowedMokrisUrl("https://thehackernews.com/2026/12/cve-alert.html")).toBe(true);
    expect(isAllowedMokrisUrl("https://arstechnica.com/ai/2026/12/test/")).toBe(true);
    expect(isAllowedMokrisUrl("https://www.infoq.com/news/2026/12/types/")).toBe(true);
    expect(isAllowedMokrisUrl("https://www.techradar.com/pro/ai-jobs")).toBe(true);
    expect(isAllowedMokrisUrl("https://medium.com/random-blog/ai-post")).toBe(false);
    expect(isAllowedMokrisUrl("https://evil-bleepingcomputer.com/news")).toBe(false);
  });

  it("skips yesterday's stories and detects 2-outlet corroboration", () => {
    const yesterday = SEED_MOKRIS_DATA;
    const prevUrl = yesterday.stories[0].url;
    const { selected, skippedFromYesterdayCount } = selectTop5Candidates(
      [
        {
          title: yesterday.stories[0].title,
          summary: "Duplicate from yesterday",
          url: prevUrl,
          canonicalUrl: prevUrl,
          domain: "infoq.com",
          sourceName: "InfoQ",
          publishedAt: "2026-12-26T15:00:00Z",
          publishedMs: Date.parse("2026-12-26T15:00:00Z"),
          track: "coding_agents",
        },
        {
          title: "Kubernetes zero-day vulnerability hits cloud clusters",
          summary: "Major K8s CVE discovered",
          url: "https://www.bleepingcomputer.com/news/security/k8s-zero-day",
          canonicalUrl: "https://www.bleepingcomputer.com/news/security/k8s-zero-day",
          domain: "bleepingcomputer.com",
          sourceName: "BleepingComputer",
          publishedAt: "2026-12-26T16:00:00Z",
          publishedMs: Date.parse("2026-12-26T16:00:00Z"),
          track: "cloud_k8s_security",
        },
        {
          title: "Kubernetes zero-day vulnerability impacts enterprise cloud clusters",
          summary: "Corroborated by second outlet",
          url: "https://thehackernews.com/2026/12/k8s-zero-day.html",
          canonicalUrl: "https://thehackernews.com/2026/12/k8s-zero-day.html",
          domain: "thehackernews.com",
          sourceName: "The Hacker News",
          publishedAt: "2026-12-26T15:30:00Z",
          publishedMs: Date.parse("2026-12-26T15:30:00Z"),
          track: "cloud_k8s_security",
        },
      ],
      yesterday
    );

    expect(skippedFromYesterdayCount).toBe(1);
    expect(selected).toHaveLength(1);
    expect(selected[0].corroboratedOutlets).toEqual(["BleepingComputer", "The Hacker News"]);
  });

  it("writes nothing and preserves the previous issue if ANY allowed source fails", async () => {
    const failingFetcher = async (url: string) => {
      if (url.includes("techradar.com")) {
        return new Response("Upstream error", { status: 503 });
      }
      return new Response("<rss><channel></channel></rss>", { status: 200 });
    };

    const result = await buildMokrisDailyData(
      {},
      SEED_MOKRIS_DATA,
      new Date("2026-12-26T18:00:00Z"),
      failingFetcher
    );
    expect(result.updated).toBe(false);
    expect(result.keptPrevious).toBe(true);
    expect(result.failedSources.length).toBe(1);
    expect(result.data.issueDate).toBe(SEED_MOKRIS_DATA.issueDate);
  });

  it("confirms stories on their own page and generates a Thai Mokris video idea when all 7 feeds succeed", async () => {
    const now = new Date("2026-12-26T18:00:00Z");
    const mockFetcher = async (url: string) => {
      if (url.includes("thenewstack.io/feed")) {
        return new Response(
          `<?xml version="1.0"?><rss version="2.0"><channel><item>
            <title>Claude Code and Codex agents reshape Kubernetes DevOps workflows</title>
            <link>https://thenewstack.io/claude-code-codex-k8s-2026/</link>
            <pubDate>Sat, 26 Dec 2026 14:00:00 GMT</pubDate>
            <description>Coding agents automate cluster triage.</description>
          </item></channel></rss>`,
          { status: 200 }
        );
      }
      if (url === "https://thenewstack.io/claude-code-codex-k8s-2026") {
        return new Response(
          "<html><head><title>Claude Code and Codex agents reshape Kubernetes DevOps workflows</title></head><body>Full article about Claude Code and Kubernetes agents.</body></html>",
          { status: 200 }
        );
      }
      return new Response("<rss><channel></channel></rss>", { status: 200 });
    };

    const result = await buildMokrisDailyData({}, null, now, mockFetcher);
    expect(result.updated).toBe(true);
    expect(result.keptPrevious).toBe(false);
    expect(result.data.stories).toHaveLength(1);
    expect(result.data.stories[0].confirmationMethod).toBe("own_page");
    expect(result.data.mokrisVideoIdea.titleTh).toContain("Coding Agent");
  });
});

describe("Cloudflare Zero Trust Access & Security", () => {
  const dummyCtx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;

  function toBase64Url(input: Uint8Array | string): string {
    const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  it("blocks unauthenticated requests with 403 when Zero Trust ACCESS_TEAM_DOMAIN + ACCESS_AUD are configured", async () => {
    const ztEnv = {
      ACCESS_TEAM_DOMAIN: "mokris.cloudflareaccess.com",
      ACCESS_AUD: "aud-test-12345",
    };

    const apiRes = await worker.fetch(new Request("https://example.workers.dev/api/news"), ztEnv, dummyCtx);
    expect(apiRes.status).toBe(403);
    expect(apiRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(apiRes.headers.get("X-Frame-Options")).toBe("DENY");
    expect(apiRes.headers.get("Cache-Control")).toBe("private, no-store");

    const rootRes = await worker.fetch(new Request("https://example.workers.dev/"), ztEnv, dummyCtx);
    expect(rootRes.status).toBe(403);
  });

  it("verifies a valid RS256 Cloudflare Access JWT and allows widget token bypass on /api/widget", async () => {
    const { authorizeRequest } = await import("../src/security");
    const keyPair = (await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"]
    )) as CryptoKeyPair;
    const exported = (await crypto.subtle.exportKey("jwk", keyPair.publicKey)) as JsonWebKey;
    const publicJwk = { ...exported, kid: "test-kid-1" };

    const nowSec = Math.floor(Date.now() / 1000);
    const header = toBase64Url(JSON.stringify({ alg: "RS256", kid: "test-kid-1", typ: "JWT" }));
    const payload = toBase64Url(
      JSON.stringify({
        aud: ["aud-test-12345"],
        iss: "https://mokris.cloudflareaccess.com",
        exp: nowSec + 300,
        email: "owner@example.com",
      })
    );
    const sigBuf = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      keyPair.privateKey,
      new TextEncoder().encode(`${header}.${payload}`)
    );
    const validJwt = `${header}.${payload}.${toBase64Url(new Uint8Array(sigBuf))}`;

    const ztEnv = {
      ACCESS_TEAM_DOMAIN: "mokris.cloudflareaccess.com",
      ACCESS_AUD: "aud-test-12345",
      WIDGET_TOKEN: "my-secret-widget-token",
    };

    const okAuth = await authorizeRequest(
      new Request("https://example.workers.dev/api/news", {
        headers: { "Cf-Access-Jwt-Assertion": validJwt },
      }),
      ztEnv,
      { nowSec, jwksKeys: [publicJwk] }
    );
    expect(okAuth.allowed).toBe(true);
    expect(okAuth.accessIdentity).toBe("owner@example.com");

    // Wrong audience should fail
    const badAudAuth = await authorizeRequest(
      new Request("https://example.workers.dev/api/news", {
        headers: { "Cf-Access-Jwt-Assertion": validJwt },
      }),
      { ...ztEnv, ACCESS_AUD: "different-aud" },
      { nowSec, jwksKeys: [publicJwk] }
    );
    expect(badAudAuth.allowed).toBe(false);
    expect(badAudAuth.status).toBe(403);

    // Valid WIDGET_TOKEN unlocks /api/widget even under Zero Trust
    const widgetRes = await worker.fetch(
      new Request("https://example.workers.dev/api/widget?token=my-secret-widget-token"),
      ztEnv,
      dummyCtx
    );
    expect(widgetRes.status).toBe(200);
    expect(widgetRes.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
