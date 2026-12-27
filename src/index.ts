import { buildDailyEdition } from "./pipeline";
import { SEED_EDITION } from "./seed";
import { COMMUNITY_SKILLS } from "./skills";
import { collectAllSources } from "./sources";
import type { DailyEdition, EditionIndexEntry, Env } from "./types";
import { buildRssXml, buildScriptableCode, buildWidgetPayload } from "./widget";

const LATEST_KEY = "edition:latest";
const INDEX_KEY = "editions:index";
const MAX_ARCHIVE_DAYS = 30;

function jsonResponse(data: unknown, status = 200, cacheControl = "public, max-age=120"): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": cacheControl,
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Token",
    },
  });
}

function editionKey(dateStr: string): string {
  return `edition:${dateStr}`;
}

export async function runDailyUpdate(env: Env, now = new Date()): Promise<DailyEdition> {
  const windowHours = Math.max(1, Number(env.WINDOW_HOURS || "24") || 24);
  const windowEnd = now;
  const windowStart = new Date(windowEnd.getTime() - windowHours * 3600 * 1000);

  const { candidates, audits } = await collectAllSources(windowStart.getTime(), env);
  const edition = await buildDailyEdition(candidates, audits, windowStart, windowEnd, env);

  if (env.NEWS_KV) {
    await env.NEWS_KV.put(LATEST_KEY, JSON.stringify(edition));
    await env.NEWS_KV.put(editionKey(edition.editionDate), JSON.stringify(edition), {
      expirationTtl: 60 * 60 * 24 * 60, // Keep daily snapshots for 60 days
    });

    const existingRaw = await env.NEWS_KV.get(INDEX_KEY);
    const existing: EditionIndexEntry[] = existingRaw ? (JSON.parse(existingRaw) as EditionIndexEntry[]) : [];
    const entry: EditionIndexEntry = {
      editionDate: edition.editionDate,
      generatedAt: edition.generatedAt,
      totalItems: edition.stats.totalItems,
      p0Count: edition.stats.p0Count,
      sourceMode: edition.sourceMode,
    };

    const updatedIndex = [
      entry,
      ...existing.filter((e) => e.editionDate !== entry.editionDate),
    ].slice(0, MAX_ARCHIVE_DAYS);

    await env.NEWS_KV.put(INDEX_KEY, JSON.stringify(updatedIndex));
  }

  return edition;
}

async function getEdition(env: Env, dateParam?: string | null): Promise<DailyEdition> {
  if (env.NEWS_KV) {
    const key = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? editionKey(dateParam) : LATEST_KEY;
    const raw = await env.NEWS_KV.get(key);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyEdition;
      return {
        ...parsed,
        communitySkills: parsed.communitySkills?.length ? parsed.communitySkills : COMMUNITY_SKILLS,
      };
    }
  }
  return SEED_EDITION;
}

async function getEditionsIndex(env: Env): Promise<EditionIndexEntry[]> {
  if (env.NEWS_KV) {
    const raw = await env.NEWS_KV.get(INDEX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EditionIndexEntry[];
      if (parsed.length > 0) return parsed;
    }
  }
  return [
    {
      editionDate: SEED_EDITION.editionDate,
      generatedAt: SEED_EDITION.generatedAt,
      totalItems: SEED_EDITION.stats.totalItems,
      p0Count: SEED_EDITION.stats.p0Count,
      sourceMode: SEED_EDITION.sourceMode,
    },
  ];
}

function isAuthorizedRefresh(request: Request, env: Env): boolean {
  // If ADMIN_TOKEN is not configured (e.g., local dev), allow manual refresh.
  // In production, set `wrangler secret put ADMIN_TOKEN` to protect POST /api/refresh.
  if (!env.ADMIN_TOKEN) return true;
  const headerToken =
    request.headers.get("X-Admin-Token") ||
    request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ||
    "";
  return headerToken.length > 0 && headerToken === env.ADMIN_TOKEN;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      return jsonResponse({ ok: true }, 204, "no-store");
    }

    if (url.pathname === "/api/health" && request.method === "GET") {
      const latest = await getEdition(env);
      return jsonResponse(
        {
          status: "ok",
          latestEditionDate: latest.editionDate,
          generatedAt: latest.generatedAt,
          sourceMode: latest.sourceMode,
          cronSchedule: env.CRON_SCHEDULE_LABEL || "Daily at 14:00 UTC (06:00 PT)",
          kvConfigured: Boolean(env.NEWS_KV),
          refreshProtected: Boolean(env.ADMIN_TOKEN),
          aiEnrichmentEnabled: Boolean(env.OPENAI_API_KEY || env.ANTHROPIC_API_KEY),
        },
        200,
        "no-store"
      );
    }

    if (url.pathname === "/api/editions" && request.method === "GET") {
      const editions = await getEditionsIndex(env);
      return jsonResponse({ editions }, 200, "public, max-age=120");
    }

    if ((url.pathname === "/api/news" || url.pathname === "/api/feed.json") && request.method === "GET") {
      const dateParam = url.searchParams.get("date");
      const edition = await getEdition(env, dateParam);
      return jsonResponse(edition, 200, "public, max-age=120");
    }

    if (url.pathname === "/api/widget" && request.method === "GET") {
      const edition = await getEdition(env);
      const payload = buildWidgetPayload(
        edition,
        url.origin,
        url.searchParams.get("category"),
        url.searchParams.get("limit")
      );
      return jsonResponse(payload, 200, "public, max-age=120");
    }

    if ((url.pathname === "/rss.xml" || url.pathname === "/api/rss.xml") && request.method === "GET") {
      const edition = await getEdition(env);
      const xml = buildRssXml(edition, url.origin, url.searchParams.get("category"));
      return new Response(xml, {
        status: 200,
        headers: {
          "Content-Type": "application/rss+xml; charset=utf-8",
          "Cache-Control": "public, max-age=300",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    if (
      (url.pathname === "/scriptable.js" || url.pathname === "/api/widget/scriptable.js") &&
      request.method === "GET"
    ) {
      const code = buildScriptableCode(url.origin);
      return new Response(code, {
        status: 200,
        headers: {
          "Content-Type": "text/javascript; charset=utf-8",
          "Cache-Control": "public, max-age=300",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    if (url.pathname === "/api/refresh" && request.method === "POST") {
      if (!isAuthorizedRefresh(request, env)) {
        return jsonResponse({ error: "Unauthorized. Provide valid X-Admin-Token header." }, 401, "no-store");
      }
      const edition = await runDailyUpdate(env);
      return jsonResponse({ ok: true, edition }, 200, "no-store");
    }

    // Serve static webapp assets via Cloudflare Workers Assets binding
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runDailyUpdate(env));
  },
} satisfies ExportedHandler<Env>;
