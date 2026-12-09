# AI Dev Signal — Daily Auto-Updating Scroll Webapp (Cloudflare Workers)

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Krisadaporn/ai-news-scroll)

A daily auto-updating AI developer news scroll webapp running on **Cloudflare Workers** with **Cron Triggers**, **Workers KV** (30-day edition archive), and **Workers Static Assets**.

## Architecture

- **Frontend (`public/`)**: Responsive vertical **Scroll-Snap Deck** + **Briefing Newsletter** webapp with edition archive switcher, live search (`/`), verification/priority filters, light/dark themes (`T`), keyboard navigation (`J`/`K`/`B`/`M`/`V`), 1-click command copy, Markdown export, and transparent Source Audit panel.
- **Worker API (`src/index.ts`)**:
  - `GET /` — Static webapp via Cloudflare Workers Static Assets
  - `GET /api/news` (or `?date=YYYY-MM-DD`) — Latest or archived daily 24h edition
  - `GET /api/editions` — Rolling 30-day edition archive index
  - `GET /api/feed.json` — Raw JSON feed
  - `GET /api/health` — Worker status, cron schedule, and KV status
  - `POST /api/refresh` — Trigger an immediate live 24h sweep (protected by `ADMIN_TOKEN` when set)
- **Daily Cron Trigger (`0 14 * * *` — 14:00 UTC / 06:00 PT)**:
  - Polls GitHub Releases (`anthropics/claude-code`, `claude-agent-sdk-*`, `openai/codex`, `modelcontextprotocol/*`, official SDKs), official RSS/Atom feeds (OpenAI News, Claude Status, OpenAI Status, HashiCorp Security, Kubernetes Blog), Hacker News Algolia API, and Reddit.
  - Deduplicates, filters strictly to the past 24 hours, classifies by category/priority/verification status, logs blocked/inaccessible sources transparently, and explicitly lists quiet categories rather than adding filler.
  - Optional AI executive synthesis when `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` is configured as a Worker secret (zero-cost deterministic mode works out of the box without any LLM key).

---

## Link This GitHub Repo to Cloudflare Workers

### Option A: Native Cloudflare Workers Builds (Recommended — Zero Secrets Needed)
1. Click the **Deploy to Cloudflare Workers** button above, **or** open the [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Workers** → **Import a repository**.
2. Select **`Krisadaporn/ai-news-scroll`** (`main` branch).
3. Use these build settings:
   - **Build command:** `npm run typecheck && npm test`
   - **Deploy command:** `npx wrangler deploy`
   - **Root directory:** `/`
4. Click **Save and Deploy** — Wrangler 4 automatically provisions the `NEWS_KV` namespace, deploys the static webapp + API, and activates the daily `0 14 * * *` Cron Trigger. Every push to `main` auto-deploys.

### Option B: GitHub Actions Auto-Deploy (`.github/workflows/deploy.yml`)
1. In GitHub → **Settings → Secrets and variables → Actions**, add:
   - `CLOUDFLARE_API_TOKEN` (Workers Scripts: Edit + Workers KV Storage: Edit)
   - `CLOUDFLARE_ACCOUNT_ID`
2. Push to `main` (or trigger **Actions → Test & Deploy Cloudflare Worker → Run workflow**).

### Recommended Optional Worker Secrets
Set these in Cloudflare Dashboard (**Worker → Settings → Variables and Secrets**) or via CLI:

```bash
npx wrangler secret put ADMIN_TOKEN        # Protects POST /api/refresh
npx wrangler secret put GITHUB_TOKEN       # Raises GitHub API limit from 60/hr to 5,000/hr
# Optional: enable AI-written Executive Summary synthesis
# npx wrangler secret put OPENAI_API_KEY
# npx wrangler secret put ANTHROPIC_API_KEY
```

---

## Local Development & Testing

```bash
npm install
npm run typecheck
npm test
npm run dev
```

Trigger the daily cron locally while `npm run dev` is running:

```bash
npm run trigger-cron
```
