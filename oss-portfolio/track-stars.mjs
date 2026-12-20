#!/usr/bin/env node
/**
 * Daily public GitHub star & PR tracker for yokelyaooooo's multi-track OSS portfolio.
 * Uses public unauthenticated GitHub REST API — ZERO credentials or PAT stored on disk.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORTFOLIO_PATH = join(ROOT, "portfolio.json");
const LEDGER_PATH = join(ROOT, "ledger.json");
const REPORTS_DIR = join(ROOT, "reports");

const HEADERS = {
  "User-Agent": "yokelyaooooo-oss-portfolio-tracker",
  Accept: "application/vnd.github+json",
};

async function ghGet(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
  return res.json();
}

function readJson(p, fallback) {
  if (!existsSync(p)) return fallback;
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    return fallback;
  }
}

function todayKey(date = new Date()) {
  // Use Asia/Shanghai local date (UTC+8)
  const sh = new Date(date.getTime() + 8 * 3600 * 1000);
  return sh.toISOString().slice(0, 10);
}

function daysBetween(isoA, isoB) {
  const ms = Math.abs(new Date(isoB).getTime() - new Date(isoA).getTime());
  return Math.floor(ms / (24 * 3600 * 1000));
}

function computeReflectionAdvice(item, prev, staleDays, config) {
  if (!item.published) {
    return { action: "PENDING_PUBLISH", note: "Repo not yet live on GitHub — finish build, QA, and push v0.1.0." };
  }
  if (item.ciConclusion === "failure") {
    return { action: "FIX_CI", note: "Latest CI run failed — inspect failing runner and patch immediately." };
  }
  if (item.openPrs > 0 || item.openIssues > 0) {
    return {
      action: "TRIAGE_COMMUNITY",
      note: `${item.openPrs} open PR(s) and ${item.openIssues} open issue(s) — review, run tests, and merge/reply today.`,
    };
  }
  const delta = prev ? item.stars - prev.stars : 0;
  if (delta > 0) {
    return {
      action: "GROWING",
      note: `Gained +${delta} star(s)! Double down: respond to community feedback, cut next minor release, or post an update thread.`,
    };
  }
  if (staleDays >= config.staleDaysBeforePivot && item.stars <= 2) {
    return {
      action: "PIVOT_OR_NEW",
      note: `Stagnant ${staleDays}d at ${item.stars} stars — re-evaluate README positioning/distribution, pivot the core hook, or launch a fresh tool in ${item.trackLabel}.`,
    };
  }
  if (staleDays >= config.staleDaysBeforeReflect) {
    return {
      action: "REFLECT_UPDATE",
      note: `No star growth in ${staleDays}d — tighten the 1-line hook, verify instant npx UX, record a sharper GIF, or publish a v0.x feature release.`,
    };
  }
  return {
    action: "LAUNCH_MONITOR",
    note: "Newly launched — distribute via Show HN / X / Reddit / V2EX / awesome-lists and monitor tomorrow's delta.",
  };
}

async function main() {
  const config = readJson(PORTFOLIO_PATH, null);
  if (!config) throw new Error(`Missing ${PORTFOLIO_PATH}`);
  const ledger = readJson(LEDGER_PATH, { snapshots: [] });

  const nowIso = new Date().toISOString();
  const dateStr = todayKey();
  const prevSnap = ledger.snapshots.length > 0 ? ledger.snapshots[ledger.snapshots.length - 1] : null;
  const prevByName = new Map((prevSnap?.repos ?? []).map((r) => [r.name, r]));

  const rows = [];
  let totalStars = 0;
  let totalForks = 0;
  let totalPrs = 0;
  let totalIssues = 0;

  for (const repoCfg of config.repos) {
    const base = `https://api.github.com/repos/${config.owner}/${repoCfg.name}`;
    let data = null;
    let errorMsg = null;
    try {
      data = await ghGet(base);
    } catch (err) {
      errorMsg = err instanceof Error ? err.message : String(err);
    }

    if (!data) {
      rows.push({
        name: repoCfg.name,
        track: repoCfg.track,
        trackLabel: repoCfg.trackLabel,
        tagline: repoCfg.tagline,
        published: false,
        stars: 0,
        forks: 0,
        openPrs: 0,
        openIssues: 0,
        ciConclusion: "none",
        pushedAt: null,
        error: errorMsg,
        deltaStars: 0,
        staleDays: 0,
        advice: { action: errorMsg ? "API_ERROR" : "PENDING_PUBLISH", note: errorMsg ?? "Not published yet." },
      });
      continue;
    }

    let openPrs = 0;
    let ciConclusion = "unknown";
    try {
      const prs = await ghGet(`${base}/pulls?state=open&per_page=10`);
      openPrs = Array.isArray(prs) ? prs.length : 0;
      const runs = await ghGet(`${base}/actions/runs?per_page=1`);
      ciConclusion = runs?.workflow_runs?.[0]?.conclusion ?? runs?.workflow_runs?.[0]?.status ?? "none";
    } catch {
      // Keep public stats even if secondary endpoints hit rate limit
    }

    const openIssues = Math.max(0, Number(data.open_issues_count ?? 0) - openPrs);
    const stars = Number(data.stargazers_count ?? 0);
    const forks = Number(data.forks_count ?? 0);
    const prev = prevByName.get(repoCfg.name);
    const deltaStars = prev ? stars - prev.stars : 0;

    // Count consecutive days with no star growth
    let lastGainDate = prev?.lastGainDate ?? repoCfg.createdAt ?? dateStr;
    if (deltaStars > 0) lastGainDate = dateStr;
    const staleDays = deltaStars > 0 ? 0 : daysBetween(lastGainDate, dateStr);

    const item = {
      name: repoCfg.name,
      track: repoCfg.track,
      trackLabel: repoCfg.trackLabel,
      tagline: repoCfg.tagline,
      url: data.html_url,
      published: true,
      stars,
      forks,
      openPrs,
      openIssues,
      ciConclusion,
      pushedAt: data.pushed_at,
      deltaStars,
      lastGainDate,
      staleDays,
    };
    item.advice = computeReflectionAdvice(item, prev, staleDays, config);
    rows.push(item);

    totalStars += stars;
    totalForks += forks;
    totalPrs += openPrs;
    totalIssues += openIssues;
  }

  const prevTotal = prevSnap?.totalStars ?? 0;
  const totalDelta = prevSnap ? totalStars - prevTotal : 0;
  const pct = ((totalStars / config.targetTotalStars) * 100).toFixed(2);

  const snapshot = {
    date: dateStr,
    timestamp: nowIso,
    totalStars,
    totalDelta,
    totalForks,
    totalPrs,
    totalIssues,
    targetTotalStars: config.targetTotalStars,
    repos: rows,
  };

  // Replace same-day snapshot cleanly instead of duplicating
  const existingIdx = ledger.snapshots.findIndex((s) => s.date === dateStr);
  if (existingIdx >= 0) ledger.snapshots[existingIdx] = snapshot;
  else ledger.snapshots.push(snapshot);
  // Keep latest 180 days
  if (ledger.snapshots.length > 180) ledger.snapshots = ledger.snapshots.slice(-180);

  mkdirSync(REPORTS_DIR, { recursive: true });
  writeFileSync(LEDGER_PATH, `${JSON.stringify(ledger, null, 2)}\n`, "utf8");

  const lines = [
    `# OSS Portfolio Daily Star Report — ${dateStr}`,
    "",
    `> **Total Stars:** **${totalStars}** / ${config.targetTotalStars.toLocaleString("en-US")} (${pct}%) · **Daily Δ:** ${totalDelta >= 0 ? "+" : ""}${totalDelta} · **Forks:** ${totalForks} · **Open PRs:** ${totalPrs} · **Open Issues:** ${totalIssues}`,
    "",
    "| Repo | Track | Stars | Δ | Stale | Forks | PRs | Issues | CI | Action |",
    "| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |",
    ...rows.map((r) => {
      const link = r.url ? `[${r.name}](${r.url})` : r.name;
      const d = r.deltaStars >= 0 ? `+${r.deltaStars}` : String(r.deltaStars);
      return `| ${link} | ${r.trackLabel} | **${r.stars}** | ${d} | ${r.staleDays}d | ${r.forks} | ${r.openPrs} | ${r.openIssues} | \`${r.ciConclusion}\` | \`${r.advice.action}\` |`;
    }),
    "",
    "## Daily Reflection & Next Actions",
    "",
    ...rows.map((r) => `- **${r.name}** (${r.trackLabel}) — \`${r.advice.action}\`: ${r.advice.note}`),
    "",
    "## Track Coverage",
    "",
    "- **学习 (Learning):** `fsrsdeck`",
    "- **生活 (Life):** `billxray`",
    "- **办公 (Office):** `deckxray`",
    "- **开发 (Dev):** `ctxpulse`, `prstoryboard`",
    "- **科研 (Research):** `bibxray`",
    "",
    `_Generated at ${nowIso} via public GitHub REST API (zero stored secrets)._`,
  ];

  const md = `${lines.join("\n")}\n`;
  const dailyPath = join(REPORTS_DIR, `${dateStr}.md`);
  writeFileSync(dailyPath, md, "utf8");
  writeFileSync(join(REPORTS_DIR, "LATEST.md"), md, "utf8");

  console.log(`Updated ${resolve(dailyPath)}`);
  console.log(`Total Stars: ${totalStars} / ${config.targetTotalStars} (${pct}%) | Daily Δ: ${totalDelta >= 0 ? "+" : ""}${totalDelta} | PRs: ${totalPrs} | Issues: ${totalIssues}`);
  for (const r of rows) {
    console.log(`  - ${r.name.padEnd(14)} ${String(r.stars).padStart(4)}★  PR:${r.openPrs}  CI:${r.ciConclusion.padEnd(8)}  ${r.advice.action}`);
  }
}

main().catch((err) => {
  console.error("track-stars error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
