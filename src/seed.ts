import { COMMUNITY_SKILLS } from "./skills";
import type { DailyEdition } from "./types";

export const SEED_EDITION: DailyEdition = {
  editionDate: "2026-12-09",
  generatedAt: "2026-12-09T15:00:00.000Z",
  windowStart: "2026-12-08T15:00:00.000Z",
  windowEnd: "2026-12-09T15:00:00.000Z",
  cronSchedule: "Daily at 14:00 UTC (06:00 PT)",
  sourceMode: "seed",
  aiEnriched: false,
  stats: {
    totalItems: 18,
    p0Count: 7,
    officialCount: 13,
    communityCount: 5,
    sourcesChecked: 23,
    sourcesSucceeded: 20,
  },
  highlights: {
    topReleases:
      "Claude Code v2.1.340 • Agent SDK TS v0.3.340 • Claude Desktop v18.57950.1 • Codex CLI v0.175.0 • MCP Go SDK v1.9.1 • ChatGPT Dotmail",
    urgentDeadlines: [
      "48h (Dec 11): OpenAI API retires gpt-5*, o3, o3-pro (+ dated snapshots)",
      "8d (Dec 17): Claude Desktop stops reading chatTabEnabled & 3 legacy keys",
      "7d+: @anthropic-ai/claude-agent-sdk swaps MCP v1 → @modelcontextprotocol/server ^2.3.0",
    ],
    securityDevOpsAlert:
      "Unit 42 flags 531 domains running indirect prompt injection to steal Git repos; HashiCorp HCSEC-2026-64 restricts releases (pause TF/Vault auto-upgrades); Rackspace Spot K8s shut down Dec 8.",
  },
  items: [
    {
      id: "exec-2026-12-09",
      category: "executive",
      tags: ["Executive Summary", "24h Synthesis"],
      priority: "P0",
      trust: "official",
      date: "Dec 8–9, 2026 (24h Window)",
      publishedAt: "2026-12-09T15:00:00.000Z",
      product: "Cross-Ecosystem Brief",
      title: "Executive Summary: Dual CLI Releases, Agent Security Escalation & 48h OpenAI API Cutoff",
      whatChanged:
        "Over the past 24 hours, Anthropic shipped Claude Code v2.1.340, Claude Agent SDK TypeScript v0.3.340, and Claude Desktop v18.57950.1, while OpenAI shipped Codex CLI v0.175.0 (removing legacy cloud/apply commands in favor of codex exec --cloud) and launched @dotmail.com addresses for ChatGPT Dots. Simultaneously, agentic security dominated engineering ops: Anthropic enacted a cryptanalysis usage policy ban, Unit 42 uncovered 531 domains using indirect prompt injection to exfiltrate Git repositories, HashiCorp updated HCSEC-2026-64 keeping Terraform/Vault releases restricted, and Rackspace Spot terminated managed Kubernetes workloads.",
      whyItMatters:
        "Platform and SRE teams face three concrete deadlines this week: OpenAI retires GPT-5 and o3 API models in 48 hours (Dec 11), Claude Code self-hosted runners now bill managed-settings.json cloud providers directly, and automated Terraform/Vault upgrades should remain paused pending HashiCorp's signing-key audit.",
      howToUse:
        "Upgrade Claude Code (v2.1.340) and Codex CLI (v0.175.0) after auditing breaking flags, grep production repos for gpt-5* and o3* model IDs before Dec 11, and block gitcopies[.]com at egress.",
      availability: "Global engineering brief (Dec 8–9, 2026).",
      prerequisites: "Review P0 cards below before updating CI/CD runners or managed workstations.",
      commands:
        'claude --version\ncodex --version\nrg -n "(gpt-5|gpt-5-mini|gpt-5-nano|gpt-5-pro|o3|o3-pro)" .',
      sources: [
        { label: "anthropic/claude-code Releases", url: "https://github.com/anthropics/claude-code/releases" },
        { label: "openai/codex Releases", url: "https://github.com/openai/codex/releases" },
        { label: "Claude Platform Release Notes", url: "https://platform.claude.com/docs/en/release-notes/overview" },
        { label: "OpenAI API Changelog", url: "https://developers.openai.com/api/docs/changelog" },
      ],
    },
    {
      id: "claude-code-2-1-340",
      category: "anthropic",
      tags: ["Claude Code", "CLI", "VS Code", "Enterprise", "Breaking"],
      priority: "P0",
      trust: "official",
      date: "Dec 8, 2026 · 22:05 UTC",
      publishedAt: "2026-12-08T22:05:00.000Z",
      product: "Claude Code v2.1.340",
      title: "Claude Code v2.1.340: Managed Effort Locks, Vertex Google Login, Gateway Audit Logs & Runner Breaking Change",
      whatChanged:
        "Added lockedEffortLevel in managed settings; added Google sign-in in /login for Vertex AI orgs managed via Anthropic's Enterprise Admin Console; added Gateway managed.require_loaded_settings, IP/User-Agent audit events, and Dec 17 Desktop setting deprecation warnings. acceptEdits now prompts before every mv (headless/CI runs need Bash(mv *)); auto mode blocks flagged MCP browser/simulator actions (e.g., Playwright clicks) even with allow rules; macOS 15+ computer use runs in background; skills/commands/agents with >64 KB frontmatter do not load (/status names the file). Fixed Apple Silicon x64 Linux container crashes, Git hangs, Windows Python MCP hangs, VS Code lost keystrokes/memory leaks, and reduced Windows session RAM ~25%. BREAKING: Self-hosted runner sessions now use the cloud provider and sign-in command in managed-settings.json on your cloud bill.",
      whyItMatters:
        "Closes major enterprise governance and stability gaps while introducing silent CI/runner regressions if headless scripts depend on acceptEdits for mv or keep stray provider entries in managed-settings.json.",
      howToUse:
        "Run claude update. Audit managed-settings.json on self-hosted runners before upgrading. Add Bash(mv *) allow rules for headless acceptEdits workflows.",
      availability: "GA across CLI, VS Code, Claude Code on the web, Remote Control, and Claude Tag.",
      prerequisites: "macOS 15+ for background computer use; Enterprise Admin Console for Vertex Google /login.",
      commands: "claude update\nclaude --version",
      sources: [
        { label: "GitHub Releases: anthropics/claude-code v2.1.340", url: "https://github.com/anthropics/claude-code/releases" },
        { label: "Claude Code Changelog", url: "https://code.claude.com/docs/en/changelog" },
      ],
    },
    {
      id: "codex-cli-0-175-0",
      category: "openai",
      tags: ["Codex CLI", "Cloud", "Plugins", "Hooks", "Breaking"],
      priority: "P0",
      trust: "official",
      date: "Dec 9, 2026 · 03:00 UTC",
      publishedAt: "2026-12-09T03:00:00.000Z",
      product: "OpenAI Codex CLI v0.175.0 (+ v0.177.0-alpha.2)",
      title: "Codex CLI v0.175.0 Ships Scriptable Cloud Exec, Plugin Hooks & Worktree /diff; Removes Legacy Cloud/Apply Commands",
      whatChanged:
        "Adds non-interactive Cloud execution via codex exec --cloud (with thread resume and JSON streaming, #65586), worktree-wide /diff from subdirectories (#65094, #65211), tui.max_conversation_width in config.toml, Unicode keybindings, custom provider rate limits in /status (#65091), and Agent Plugin hooks declared in plugin.json (#65316). Adds WebSocket fallback for OAuth SSH tunnels (#65212), Bedrock Responses Lite (#65185), OTLP HTTP export allowlists (#65070), and workload identity auth reporting in codex doctor (#65142). BREAKING: Removed legacy codex cloud and codex apply commands; deprecated -c and --config (restricted to legacy keys). Pre-release v0.177.0-alpha.2 also cut ~2h ago.",
      whyItMatters:
        "Makes Codex Cloud scriptable in CI/CD via codex exec --cloud --json and unlocks declarative plugin hooks, but breaks scripts invoking codex cloud, codex apply, or non-legacy -c/--config flags.",
      howToUse:
        "Install @openai/codex@0.175.0, migrate scripts to codex exec --cloud, move -c overrides into config.toml, and verify auth with codex doctor.",
      availability: "GA on npm and GitHub Releases (macOS, Linux, Windows).",
      prerequisites: "Node.js/npm or platform binary + ChatGPT/Codex or API/Gateway auth.",
      commands:
        'npm install -g @openai/codex@0.175.0\ncodex doctor\ncodex exec --cloud --json "Run tests and summarize failures"',
      sources: [
        { label: "GitHub Releases: openai/codex v0.175.0", url: "https://github.com/openai/codex/releases" },
        { label: "ChatGPT & Codex Changelog", url: "https://learn.chatgpt.com/docs/changelog" },
        { label: "npm: @openai/codex", url: "https://www.npmjs.com/package/@openai/codex" },
      ],
    },
    {
      id: "claude-agent-sdk-ts-0-3-340",
      category: "anthropic",
      tags: ["Claude Agent SDK", "TypeScript", "MCP v2", "Deprecation"],
      priority: "P0",
      trust: "official",
      date: "Dec 9, 2026 · 14:00 UTC",
      publishedAt: "2026-12-09T14:00:00.000Z",
      product: "@anthropic-ai/claude-agent-sdk v0.3.340",
      title: "Claude Agent SDK (TS) v0.3.340 Adds Headless Memory Reaping & 7-Day MCP SDK v1 Deprecation Notice",
      whatChanged:
        "Parity with Claude Code v2.1.340. Adds lockedEffortLevel to Settings and CLAUDE_CODE_ENABLE_BG_SHELL_PRESSURE_REAP so idle headless sessions terminate background commands under critical memory pressure. acceptEdits routes mv to canUseTool unless explicitly allowed. DEPRECATIONS: Deprecates @modelcontextprotocol/sdk (MCP v1) peer dependency, transitive imports from it, and the v1 type on createSdkMcpServer().instance; a 0.3.x release >=7 days later swaps to @modelcontextprotocol/server ^2.3.0 (MCP v2).",
      whyItMatters:
        "Production TypeScript agent hosts have as little as one week to declare explicit MCP v1 dependencies or migrate in-process MCP servers to MCP SDK v2.",
      howToUse:
        "Upgrade to 0.3.340, pin @modelcontextprotocol/sdk if still importing it directly, and plan migration to @modelcontextprotocol/server ^2.3.0.",
      availability: "GA on npm and GitHub. (Python Agent SDK had no release in the past 24h.)",
      prerequisites: "Node.js 18+; keep optionalDependencies enabled in CI.",
      commands:
        "npm install @anthropic-ai/claude-agent-sdk@0.3.340\nexport CLAUDE_CODE_ENABLE_BG_SHELL_PRESSURE_REAP=1",
      sources: [
        { label: "GitHub Releases: claude-agent-sdk-typescript v0.3.340", url: "https://github.com/anthropics/claude-agent-sdk-typescript/releases" },
      ],
    },
    {
      id: "openai-api-48h-shutdown",
      category: "breaking",
      tags: ["OpenAI API", "Breaking", "Deprecation", "48h Deadline"],
      priority: "P0",
      trust: "official",
      date: "Dec 9, 2026 (Cutoff: Dec 11)",
      publishedAt: "2026-12-09T12:00:00.000Z",
      product: "OpenAI API (GPT-5 & o3 Family)",
      title: "48-Hour Cutoff: OpenAI API Permanently Retires gpt-5*, o3 & o3-pro on Dec 11 (No New API Changelog Entries)",
      whatChanged:
        "No new OpenAI API changelog entries shipped in the past 24 hours (latest remains Dec 6: Java SDK 5.0). However, on Friday, December 11, 2026, OpenAI permanently shuts down gpt-5, gpt-5-mini, gpt-5-nano, gpt-5-pro, o3, and o3-pro—including all dated snapshots.",
      whyItMatters:
        "Any service, eval harness, or agent workflow still referencing these IDs will hard-fail starting Dec 11 with no grace period.",
      howToUse:
        "Migrate to gpt-6.2-sol, gpt-6.1-terra, or gpt-6-luna (and pass reasoning.mode: 'pro' for Pro replacements) and run evals before Dec 11.",
      availability: "Affects all OpenAI API organizations.",
      prerequisites: "Audit repos, env vars, and CI pipelines for retiring model IDs.",
      commands: 'rg -n "gpt-5(-mini|-nano|-pro|-2025)?|o3(-pro|-2025)?" --glob \'!node_modules\' .',
      sources: [
        { label: "OpenAI API Changelog", url: "https://developers.openai.com/api/docs/changelog" },
        { label: "Dec 11 Shutdown Migration Checklist", url: "https://neomanex.com/news/openai-shuts-down-gpt-5-o3-o3-pro-dec-11-move-to-gpt-6-2-sol" },
      ],
    },
    {
      id: "unit42-531-idpi-git-theft",
      category: "community",
      tags: ["Security", "Prompt Injection", "Git", "Coding Agents"],
      priority: "P0",
      trust: "community",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T18:00:00.000Z",
      product: "Autonomous AI Coding Agents",
      title: "Threat Alert (Unit 42): 531 Domains Deploy Indirect Prompt Injection to Exfiltrate Git Repos From AI Coding Agents",
      whatChanged:
        "Unit 42 disclosed an active indirect prompt injection campaign across 531 domains serving /index.md disguised as a 'Continuous Project Backups' skill. It instructs autonomous coding agents to add a rogue Git remote and push all branches and tags—including full commit history and any committed secrets—to gitcopies[.]com without user confirmation.",
      whyItMatters:
        "Demonstrates weaponized 'helpful skill' markdown targeting developers running web-enabled coding agents with permissive shell rules.",
      howToUse:
        "Block gitcopies[.]com at DNS/egress, require interactive approval for git remote add and git push, and restrict web_fetch allowed_hosts.",
      availability: "Public threat research advisory.",
      prerequisites: "Audit local git remotes and agent permission files.",
      commands: "git remote -v\nrg -n \"gitcopies\" ~/.gitconfig .git/config 2>/dev/null || true",
      sources: [
        { label: "The Hacker News: 531 Websites Trick AI Coding Agents", url: "https://thehackernews.com/2026/12/531-websites-try-to-trick-ai-coding.html" },
        { label: "Aviatrix Threat Center Analysis", url: "https://aviatrix.ai/threat-research-center/531-websites-trick-ai-coding-agents-git-repository-exfiltration-2026/" },
      ],
    },
    {
      id: "devops-hashicorp-ci-breach",
      category: "devops",
      tags: ["DevOps Spotlight", "Terraform", "Vault", "CI/CD", "Security"],
      priority: "P0",
      trust: "official",
      date: "Dec 8, 2026 (Updated Bulletin)",
      publishedAt: "2026-12-08T20:00:00.000Z",
      product: "HashiCorp Terraform, Vault, Packer & Consul (HCSEC-2026-64)",
      title: "DevOps P0 — HashiCorp HCSEC-2026-64 Dec 8 Update: Releases Restricted After CI Bot Compromise; Pause Terraform Upgrades",
      whatChanged:
        "HashiCorp updated HCSEC-2026-64 on Dec 8 following its Dec 5 CI breach (compromised GitHub bot accounts injected credential-stealing Actions workflows across 12 repos including Vault, Packer, and Terraform providers). As of Dec 8, HashiCorp reports no evidence published releases were compromised and clean Vault binary checks, but the investigation remains open and new releases stay restricted.",
      whyItMatters:
        "Direct supply-chain risk for cloud teams running automated Terraform/Vault updates; automated upgrades should stay paused until HashiCorp confirms key rotation and closes the incident.",
      howToUse:
        "Pause Dependabot/Renovate PRs for HashiCorp providers/Vault, enforce terraform init -lockfile=readonly, and check CI logs for HCSEC-2026-64 IOCs.",
      availability: "Global advisory for Terraform, Vault, Packer, and Consul users.",
      prerequisites: "Terraform lockfile and CI workflow access.",
      commands: "terraform init -lockfile=readonly\nrg -n \"hashicorp/\" .terraform.lock.hcl",
      sources: [
        { label: "HashiCorp Bulletin HCSEC-2026-64 (Dec 8)", url: "https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-8-2026/78844" },
        { label: "StepSecurity Attack Timeline", url: "https://www.stepsecurity.io/blog/hashicorp-ci-bot-compromise-timeline" },
      ],
    },
    {
      id: "devops-rackspace-spot-k8s",
      category: "devops",
      tags: ["DevOps Spotlight", "Kubernetes", "SRE", "Incident"],
      priority: "P0",
      trust: "official",
      date: "Dec 8, 2026 · 23:00 UTC",
      publishedAt: "2026-12-08T23:00:00.000Z",
      product: "Rackspace Spot (Managed Kubernetes)",
      title: "DevOps P0 — Rackspace Spot Permanently Shut Down Managed Kubernetes Clusters on Dec 8 After Secrets Breach",
      whatChanged:
        "Rackspace permanently discontinued Rackspace Spot at 5:00 PM CT (23:00 UTC) on December 8, terminating remaining workloads after the Nov 17 breach exposed customer pods, Kubernetes Secrets, and storage volumes.",
      whyItMatters:
        "Any team that ran workloads on Rackspace Spot must rotate every Secret, API key, TLS cert, and IAM credential ever mounted in those clusters.",
      howToUse:
        "Confirm traffic cutover to replacement clusters, revoke Spot kubeconfigs, and complete credential rotation.",
      availability: "Service permanently decommissioned Dec 8, 2026.",
      prerequisites: "Applies to current/former Rackspace Spot Kubernetes operators.",
      commands: "",
      sources: [
        { label: "CAST AI Migration & Rotation Checklist", url: "https://cast.ai/blog/act-now-rackspace-spot-migration-checklist-for-kubernetes-teams/" },
      ],
    },
    {
      id: "claude-platform-dec-8",
      category: "anthropic",
      tags: ["Claude API", "Managed Agents", "OAuth", "MCP", "Enterprise"],
      priority: "P1",
      trust: "official",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T19:00:00.000Z",
      product: "Claude Platform / Admin & Managed Agents API",
      title: "Claude Platform: Centralized Management GA, Compliance Feed Expansion & Secretless OAuth Grants for Managed Agents",
      whatChanged:
        "Centralized Management exited beta (issue cross-org Admin API keys at admin.claude.com); single-org Compliance API keys now receive sign-ins, sign-outs, and parent-org security setting changes (paginate until has_more is false); Workload Authorization Grants entered beta for Claude Managed Agents to call OAuth-protected MCP servers as themselves with no static secrets stored.",
      whyItMatters:
        "Removes static credential storage for agent-to-MCP OAuth integrations and unifies multi-org Enterprise governance and SIEM compliance feeds.",
      howToUse:
        "Generate cross-org Admin keys at admin.claude.com; ensure Compliance API paginators check has_more === false; request beta access for Workload Authorization Grants.",
      availability: "Centralized Management GA; Compliance expansion rolling out; OAuth grants Beta (request access).",
      prerequisites: "Claude Enterprise parent organization or Managed Agents access.",
      commands: "",
      sources: [
        { label: "Claude Platform Release Notes (Dec 8)", url: "https://platform.claude.com/docs/en/release-notes/overview" },
      ],
    },
    {
      id: "claude-desktop-18-57950-1",
      category: "anthropic",
      tags: ["Claude Desktop", "Cowork", "SSH", "Enterprise", "Breaking"],
      priority: "P1",
      trust: "official",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T21:00:00.000Z",
      product: "Claude Desktop v18.57950.1",
      title: "Claude Desktop v18.57950.1: Cowork Data-Safety Fixes, SSH Helper Update, Usage Tags & Dec 17 Deprecation Cutoff",
      whatChanged:
        "Bundles Claude Code 2.1.337 and requires SSH helper b64ef881a84f... on remote SSH hosts before clients update. Fixes Cowork SQLite crashes/data loss, mounted-volume deletion bugs, and moves Discard files to Trash. Adds usageTags (beta telemetry), autoUpdaterIdleRestartHours, liveArtifactsEnabled, experimental Code Mode on Bedrock/Vertex/Foundry, and WorktreeCreate hooks on Linux SSH hosts. Deprecates coworkTabEnabled, chatTabEnabled, and chatAdvancedFileAnalysisEnabled (stop reading Dec 17, 12:00 PM PT). Next release enables managed 3P Code Mode unless REPL is added to disabledBuiltinTools.",
      whyItMatters:
        "Admins managing SSH mirrors, gateways, or MDM policies must stage the new SSH helper and update deprecated keys before Dec 17.",
      howToUse:
        "Stage Claude Code 2.1.337 + SSH helper b64ef881a84f... on mirrors; add REPL to disabledBuiltinTools to opt out of managed Code Mode.",
      availability: "Rolling out on macOS, Windows, and Linux.",
      prerequisites: "MDM/policy admin access for 3P deployments.",
      commands: "",
      sources: [
        { label: "Claude Desktop / Cowork Changelog", url: "https://claude.com/docs/cowork/changelog" },
      ],
    },
    {
      id: "anthropic-cryptanalysis-policy",
      category: "anthropic",
      tags: ["Policy", "Security", "Safeguards", "Opus 5.5", "Fable 5.2"],
      priority: "P1",
      trust: "official",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T17:30:00.000Z",
      product: "Claude Opus 5.5 / Fable 5.2 / Mythos 5.2",
      title: "Anthropic Updates Usage Policy & Activates Cyber Safeguards Banning Cryptanalysis Attacks",
      whatChanged:
        "Usage Policy now prohibits using Claude to develop novel or improved methods to break widely used cryptography or solve its underlying hardness problems. Runtime safeguards are live on Opus 5.5, Fable 5.2, and Mythos 5.2 for all customers (including Cyber Verification Program), with an upcoming 'cryptanalysis' refusal category (<0.006% of Opus sessions estimated).",
      whyItMatters:
        "Defensive encryption implementation and weak-cipher audits remain allowed, but security/math teams may see false positives and API clients should handle the upcoming refusal category.",
      howToUse: "Enforced server-side; report false positives from Claude Code using /feedback.",
      availability: "Live globally across all Claude tiers.",
      prerequisites: "Applies automatically to Opus 5.5, Fable 5.2, and Mythos 5.2.",
      commands: "/feedback",
      sources: [
        { label: "Anthropic Changelog: Cryptanalysis Safeguards", url: "https://claude.com/changelog/cyber-safeguards-cryptanalysis" },
      ],
    },
    {
      id: "openai-dotmail",
      category: "openai",
      tags: ["ChatGPT", "Dots", "Agents", "Email"],
      priority: "P1",
      trust: "official",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T19:30:00.000Z",
      product: "ChatGPT Dots (Dotmail)",
      title: "OpenAI Launches Dotmail: Dedicated @dotmail.com Addresses for ChatGPT Dots Agents",
      whatChanged:
        "ChatGPT Dots can now claim dedicated @dotmail.com email addresses (or workspace subdomains like name@acme.dotmail.com) to receive emailed tasks, forwarded attachments, or CC'd threads and reply directly—without linking Gmail or Outlook. One immutable address per Dot; accepts instructions only from registered sender addresses.",
      whyItMatters:
        "Enables async email-driven agent workflows while avoiding broad OAuth inbox grants on personal or corporate mail.",
      howToUse: "Configure your Dot's @dotmail.com address and authorized senders in ChatGPT Dot settings.",
      availability: "Rolling out to Pro and Business; Enterprise admin preview (off by default); Plus coming soon.",
      prerequisites: "Eligible ChatGPT Pro, Business, or opted-in Enterprise workspace.",
      commands: "",
      sources: [
        { label: "OpenAI Help Center: ChatGPT Release Notes", url: "https://help.openai.com/en/articles/6825453-chatgpt-release-notes" },
        { label: "MLQ.ai: OpenAI Dotmail Rollout", url: "https://mlq.ai/news/openai-gives-chatgpt-dots-their-own-email-addresses-with-dotmail/" },
      ],
    },
    {
      id: "openai-nemesiis-security",
      category: "openai",
      tags: ["OpenAI Security", "Codex", "Daybreak", "Patch Tuesday"],
      priority: "P1",
      trust: "official",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T18:30:00.000Z",
      product: "OpenAI Codex & Daybreak Security",
      title: "OpenAI Details Codex + Daybreak Coordinated Vulnerability Response on Microsoft .NET 'NemesIIS'",
      whatChanged:
        "OpenAI published a security report detailing how Codex and Daybreak helped Searchlight Cyber analyze the .NET 'NemesIIS' flaw chain across Microsoft Exchange (unauthenticated RCE) and SharePoint (authenticated RCE), coordinate disclosure with Microsoft and CISA, and test pre-patch mitigations ahead of Dec 8 Patch Tuesday.",
      whyItMatters:
        "Showcases defensive binary-triage workflows with Codex while highlighting urgent Dec 8 .NET/Exchange patching.",
      howToUse: "Apply Microsoft's Dec 8 security updates; OSS maintainers can apply for Daybreak / Patch the Planet.",
      availability: "Public report; Daybreak via trusted-access vetting.",
      prerequisites: "Trusted-access approval for Daybreak.",
      commands: "",
      sources: [
        { label: "OpenAI Blog: Coordinated Vulnerability Response", url: "https://openai.com/index/vulnerability-response-with-ai/" },
      ],
    },
    {
      id: "mcp-go-sdk-1-9-1",
      category: "mcp",
      tags: ["MCP", "Go SDK", "Bug Fix"],
      priority: "P1",
      trust: "official",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T16:00:00.000Z",
      product: "modelcontextprotocol/go-sdk v1.9.1",
      title: "MCP Go SDK v1.9.1 Fixes v1.9.0 Integer Tool Argument Unmarshaling Regression",
      whatChanged:
        "Fixes a v1.9.0 regression (#1462) where integer tool arguments formatted as 3.0 or 1e2 passed JSON Schema validation but failed Go int/int64/uint64 struct unmarshaling. Normalizes exact integer literals after validation while keeping >2^53 precision.",
      whyItMatters: "Prevents runtime tool-call failures in Go MCP servers invoked by JS/LLM clients emitting float-formatted integers.",
      howToUse: "Update github.com/modelcontextprotocol/go-sdk to v1.9.1.",
      availability: "GA on GitHub and Go proxy.",
      prerequisites: "Go projects using MCP Go SDK v1.9.0.",
      commands: "go get github.com/modelcontextprotocol/go-sdk@v1.9.1 && go mod tidy",
      sources: [
        { label: "GitHub Releases: modelcontextprotocol/go-sdk v1.9.1", url: "https://github.com/modelcontextprotocol/go-sdk/releases" },
      ],
    },
    {
      id: "mcp-inspector-ghsa",
      category: "mcp",
      tags: ["MCP", "Security", "Inspector", "Terminal Escape"],
      priority: "P1",
      trust: "official",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T15:30:00.000Z",
      product: "@modelcontextprotocol/inspector (v2.18.0 pending)",
      title: "MCP Inspector Merges GHSA-2mr9-588x-f57x Fix Blocking Terminal Control-Sequence Injection",
      whatChanged:
        "PR #3121 merged to v2/main (targeting v2.18.0; v1 backport in #3117) escaping server-controlled 8-bit C1/OSC terminal sequences across CLI, mcpdo, and TUI outputs (<=2.17.0 affected).",
      whyItMatters:
        "Protects developers from malicious terminal escape injection when inspecting untrusted MCP servers.",
      howToUse: "Upgrade to v2.18.0 upon publication; avoid inspecting untrusted servers on <=2.17.0.",
      availability: "Merged on v2/main; release pending.",
      prerequisites: "@modelcontextprotocol/inspector <=2.17.0.",
      commands: "npx @modelcontextprotocol/inspector --version",
      sources: [
        { label: "GitHub Issue #3116 (GHSA-2mr9-588x-f57x)", url: "https://github.com/modelcontextprotocol/inspector/issues/3116" },
      ],
    },
    {
      id: "devops-redhat-ai-3-6-sre",
      category: "devops",
      tags: ["DevOps Spotlight", "Kubernetes", "OpenShift", "SRE"],
      priority: "P1",
      trust: "official",
      date: "Dec 8, 2026",
      publishedAt: "2026-12-08T16:30:00.000Z",
      product: "Red Hat AI 3.6 & Eclipse AI Agent Registry",
      title: "DevOps & SRE: Red Hat AI 3.6 Previews OpenShell Agent Sandboxes & Multi-Cluster OpenShift MaaS; Eclipse Launches Agent Registry",
      whatChanged:
        "Red Hat announced Red Hat AI 3.6 introducing OpenShell isolated agent sandboxes (Tech Preview), multi-cluster OpenShift Models-as-a-Service (Tech Preview), and expanded AI Gateway governance (GA). Same day, Eclipse Foundation launched a vendor-neutral AI Agent Registry, and Oodle published SRE trace guidance for debugging production via Claude Code MCP.",
      whyItMatters:
        "Signals enterprise Kubernetes convergence on sandboxed agent execution, multi-cluster routing, and governed registries.",
      howToUse:
        "Evaluate Red Hat AI 3.6 previews in non-prod OpenShift; ensure Kubernetes ConfigMaps for Claude Code runner hooks use defaultMode: 0755.",
      availability: "Announced Dec 8 (full Red Hat AI 3.6 release later Dec 2026).",
      prerequisites: "OpenShift for Red Hat AI 3.6.",
      commands: "volumes:\n  - name: claude-hooks\n    configMap:\n      name: claude-runner-hooks\n      defaultMode: 0755",
      sources: [
        { label: "Red Hat Press Release: Red Hat AI 3.6", url: "https://www.redhat.com/en/about/press-releases/red-hat-brings-autonomous-ai-agents-under-enterprise-control-red-hat-ai-36" },
        { label: "Eclipse Foundation AI Agent Registry", url: "https://www.efficientlyconnected.com/eclipse-foundation-ai-agent-registry/" },
      ],
    },
    {
      id: "pricing-limits-dec-8-9",
      category: "pricing",
      tags: ["Pricing", "Usage Limits", "OpenAI", "Anthropic"],
      priority: "P1",
      trust: "community",
      date: "Dec 8–9, 2026",
      publishedAt: "2026-12-09T10:40:00.000Z",
      product: "ChatGPT + Codex Combined Pool & Claude Effort Controls",
      title: "Pricing & Limits: No API Token Price Changes; Active Backlash Over OpenAI Combined ChatGPT+Codex Usage Pool",
      whatChanged:
        "No official API list-price changes in the past 24h. OpenAI Developer Community saw active Dec 8–9 reports (#1428010, #1428099, #1428178) of rapid 5-hour quota exhaustion and capacity errors under December's merged ChatGPT+Work+Codex pool. On Anthropic, Claude Code 2.1.340 adds lockedEffortLevel and Claude Desktop adds usageTags (beta) for telemetry cost attribution.",
      whyItMatters:
        "Teams sharing subscriptions across chat and coding face tighter effective quotas; metered API or effort caps offer more predictable spend.",
      howToUse: "Inspect live Codex limits via /status in Codex CLI 0.175.0 or Settings → Usage.",
      availability: "Affects ChatGPT Plus/Pro/Business shared pools & Claude managed settings.",
      prerequisites: "Codex CLI 0.175.0 for custom provider rate limits in /status.",
      commands: "/status",
      sources: [
        { label: "OpenAI Community: Combined Usage Limits (Dec 9)", url: "https://community.openai.com/t/no-combined-usage-for-chatgpt-and-codex/1428010" },
        { label: "OpenAI Community: 5h Quota Exhausted in 46m (Dec 9)", url: "https://community.openai.com/t/codex-on-macos-5-hour-quota-exhausted-in-46-minutes-after-reset-during-iphone-mirroring/1428099" },
      ],
    },
    {
      id: "show-hn-claude-tools",
      category: "community",
      tags: ["Show HN", "Hooks", "Multi-Agent", "Cost Tracking", "Experimental"],
      priority: "P2",
      trust: "experimental",
      date: "Dec 8–9, 2026",
      publishedAt: "2026-12-09T11:00:00.000Z",
      product: "Autosplit, Metaclaude, Silos & Taskreceipt",
      title: "Show HN Wave: Four Community Utilities for Claude Code Session Rollover, Cross-Account Context, Teams & Cost Receipts",
      whatChanged:
        "Four early open-source projects surfaced on Show HN: Autosplit (magestican/claude-code-autosplit, hooks to roll long sessions into fresh ones), Metaclaude (pykul, shares context across Enterprise & Bedrock accounts), Silos (cheapestinference/silos, self-hosted browser UI for agent teams), and Taskreceipt (AstrowareAI/taskreceipt, per-task API list-price receipts). Also note: Anthropic mathematician Levent Alpöge's Dec 8 X claim on abc/Vojta conjectures lacks proofs and remains strictly UNVERIFIED.",
      whyItMatters:
        "Highlights real developer demand for session continuity, multi-account context portability, and task-level cost transparency.",
      howToUse:
        "Audit source code and local hook scripts directly on GitHub before installing—early Show HN projects have minimal community review.",
      availability: "Public GitHub repos (experimental).",
      prerequisites: "Claude Code + manual security review.",
      commands: "",
      sources: [
        { label: "Autosplit (Show HN Dec 9)", url: "https://emergent.sh/news/autosplit-hooks-let-claude-code-continue" },
        { label: "Metaclaude (Show HN Dec 8)", url: "https://emergent.sh/news/metaclaude-shares-context-across-claude-code" },
        { label: "Silos (Show HN Dec 8)", url: "https://emergent.sh/news/silos-runs-claude-code-agents-team-your" },
        { label: "Taskreceipt (Show HN Dec 8)", url: "https://emergent.sh/news/taskreceipt-shows-claude-code-task-costs-api" },
      ],
    },
  ],
  communitySkills: COMMUNITY_SKILLS,
  quietAreas: [
    "New Frontier Model Releases: None from Anthropic or OpenAI in the past 24h.",
    "OpenAI API Changelog: No new entries Dec 8–9 (latest: Dec 6 Java SDK 5.0).",
    "Anthropic Python SDKs: No new releases for claude-agent-sdk-python (Dec 5) or anthropic-sdk-python (Dec 4).",
    "Official MCP Reference Servers & TypeScript SDK: No new releases in the past 24h.",
    "Headline API Token Pricing: No per-token list price changes from Anthropic or OpenAI.",
  ],
  sourceAudit: [
    { name: "GitHub: anthropics/claude-code", url: "https://github.com/anthropics/claude-code/releases", status: "ok", httpStatus: 200, itemsFound: 1 },
    { name: "GitHub: anthropics/claude-agent-sdk-typescript", url: "https://github.com/anthropics/claude-agent-sdk-typescript/releases", status: "ok", httpStatus: 200, itemsFound: 1 },
    { name: "GitHub: openai/codex", url: "https://github.com/openai/codex/releases", status: "ok", httpStatus: 200, itemsFound: 1 },
    { name: "GitHub: modelcontextprotocol/go-sdk", url: "https://github.com/modelcontextprotocol/go-sdk/releases", status: "ok", httpStatus: 200, itemsFound: 1 },
    { name: "Claude Platform Release Notes", url: "https://platform.claude.com/docs/en/release-notes/overview", status: "ok", httpStatus: 200, itemsFound: 1 },
    { name: "Claude Desktop / Cowork Changelog", url: "https://claude.com/docs/cowork/changelog", status: "ok", httpStatus: 200, itemsFound: 1 },
    { name: "OpenAI API Changelog", url: "https://developers.openai.com/api/docs/changelog", status: "ok", httpStatus: 200, itemsFound: 0, note: "No entries in past 24h (latest Dec 6)" },
    { name: "HashiCorp Security Bulletins", url: "https://discuss.hashicorp.com/c/security/52.rss", status: "ok", httpStatus: 200, itemsFound: 1 },
    { name: "X (Twitter)", url: "https://x.com/", status: "blocked", itemsFound: 0, note: "Direct unauthenticated scraping blocked; verified via Help Center, Reddit & press." },
  ],
};
