#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { fetchPage } from "./fetcher.js";
import { auditTrackers } from "./auditors/trackers.js";
import { auditConsent } from "./auditors/consent.js";
import { auditPolicy } from "./auditors/policy.js";
import { auditDataCollection } from "./auditors/datacollection.js";
import type { PrivacyAuditResult, PrivacyIssue } from "./types.js";

const server = new McpServer({
  name: "@gridwork/privacy",
  version: "1.0.0",
});

function scoreToGrade(score: number): string {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 50) return "D";
  return "F";
}

// ── Tool: Full privacy audit ──
server.tool(
  "audit_privacy",
  "Run a comprehensive privacy audit on a website. Detects trackers (Google Analytics, Facebook Pixel, etc.), analyzes cookie consent mechanisms, checks privacy policy compliance, and reviews data collection forms. Evaluates against GDPR, CCPA, and ePrivacy Directive.",
  {
    url: z.string().describe("The URL to audit (e.g., https://example.com)"),
    format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
  },
  async ({ url, format }) => {
    try {
      const page = await fetchPage(url);
      const { trackers, score: trackerScore } = auditTrackers(page.html);
      const consentScore = auditConsent(page.html);
      const policyScore = auditPolicy(page.html, page.url);
      const dataScore = auditDataCollection(page.html);

      const overallScore = Math.round(
        consentScore.score * 0.30 +
        trackerScore.score * 0.30 +
        policyScore.score * 0.25 +
        dataScore.score * 0.15
      );

      const allIssues = [
        ...consentScore.issues,
        ...trackerScore.issues,
        ...policyScore.issues,
        ...dataScore.issues,
      ];

      const topPriorities = allIssues
        .filter(i => i.severity === "critical" || i.severity === "major")
        .sort((a, b) => {
          const order = { critical: 0, major: 1, minor: 2, info: 3 };
          return order[a.severity] - order[b.severity];
        })
        .slice(0, 10);

      const gdprIssues = allIssues.filter(i => i.regulation === "GDPR" && (i.severity === "critical" || i.severity === "major"));
      const ccpaIssues = allIssues.filter(i => i.regulation === "CCPA" && (i.severity === "critical" || i.severity === "major"));

      const result: PrivacyAuditResult = {
        url: page.url,
        timestamp: new Date().toISOString(),
        overallScore,
        overallGrade: scoreToGrade(overallScore),
        consent: consentScore,
        trackers: trackerScore,
        policy: policyScore,
        dataCollection: dataScore,
        trackerList: trackers,
        totalTrackers: trackers.length,
        gdprStatus: gdprIssues.length === 0 ? "compliant" : gdprIssues.length <= 2 ? "partial" : "non-compliant",
        ccpaStatus: ccpaIssues.length === 0 ? "compliant" : "partial",
        topPriorities,
        summary: `${trackers.length} tracker${trackers.length !== 1 ? "s" : ""} detected. Score: ${overallScore}/100 (${scoreToGrade(overallScore)}).`,
      };

      if (format === "json") {
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      }

      return { content: [{ type: "text", text: formatMarkdown(result) }] };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return { content: [{ type: "text", text: `Privacy audit failed: ${msg}` }], isError: true };
    }
  }
);

// ── Tool: Quick tracker scan ──
server.tool(
  "scan_trackers",
  "Quick scan to detect third-party trackers on a website. Lists all advertising, analytics, social, and fingerprinting trackers found with GDPR concerns for each.",
  {
    url: z.string().describe("The URL to scan"),
  },
  async ({ url }) => {
    try {
      const page = await fetchPage(url);
      const { trackers } = auditTrackers(page.html);

      const lines = [
        `## Tracker Scan: ${page.url}`,
        ``,
        `**Trackers found:** ${trackers.length}`,
        ``,
      ];

      if (trackers.length === 0) {
        lines.push("No third-party trackers detected.");
      } else {
        const categories = ["advertising", "analytics", "social", "fingerprinting", "functional", "unknown"] as const;
        for (const cat of categories) {
          const catTrackers = trackers.filter(t => t.category === cat);
          if (catTrackers.length === 0) continue;
          lines.push(`### ${cat.charAt(0).toUpperCase() + cat.slice(1)} (${catTrackers.length})`);
          lines.push(``);
          for (const t of catTrackers) {
            lines.push(`- **${t.name}** (${t.vendor})`);
            lines.push(`  ${t.gdprConcern}`);
          }
          lines.push(``);
        }
      }

      lines.push(`*Gridwork Privacy Scanner — thegridwork.space*`);
      return { content: [{ type: "text", text: lines.join("\n") }] };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return { content: [{ type: "text", text: `Scan failed: ${msg}` }], isError: true };
    }
  }
);

// ── Tool: Consent check ──
server.tool(
  "check_consent",
  "Check if a website's cookie consent mechanism meets GDPR and ePrivacy requirements. Detects CMP platforms, reject options, pre-checked boxes, and cookie walls.",
  {
    url: z.string().describe("The URL to check"),
  },
  async ({ url }) => {
    try {
      const page = await fetchPage(url);
      const result = auditConsent(page.html);

      const lines = [
        `## Consent Check: ${page.url}`,
        ``,
        `**Score:** ${result.score}/100 (${result.grade})`,
        `**Summary:** ${result.summary}`,
        ``,
      ];

      if (result.issues.length > 0) {
        lines.push(`### Findings`);
        lines.push(``);
        for (const issue of result.issues) {
          const sev = issue.severity.toUpperCase();
          lines.push(`- **[${sev}]** ${issue.message}`);
          lines.push(`  Fix: ${issue.fix}`);
          if (issue.article) lines.push(`  Reference: ${issue.article}`);
        }
      }

      return { content: [{ type: "text", text: lines.join("\n") }] };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return { content: [{ type: "text", text: `Check failed: ${msg}` }], isError: true };
    }
  }
);

// ── Tool: Compare privacy of two sites ──
server.tool(
  "compare_privacy",
  "Compare privacy practices of two websites side by side. Shows trackers, consent compliance, and overall scores for both.",
  {
    url_a: z.string().describe("First URL to compare"),
    url_b: z.string().describe("Second URL to compare"),
  },
  async ({ url_a, url_b }) => {
    try {
      const [pageA, pageB] = await Promise.all([fetchPage(url_a), fetchPage(url_b)]);
      const { trackers: tA, score: sA } = auditTrackers(pageA.html);
      const { trackers: tB, score: sB } = auditTrackers(pageB.html);
      const cA = auditConsent(pageA.html);
      const cB = auditConsent(pageB.html);
      const pA = auditPolicy(pageA.html, pageA.url);
      const pB = auditPolicy(pageB.html, pageB.url);

      const scoreA = Math.round(cA.score * 0.30 + sA.score * 0.30 + pA.score * 0.25 + 85 * 0.15);
      const scoreB = Math.round(cB.score * 0.30 + sB.score * 0.30 + pB.score * 0.25 + 85 * 0.15);

      const lines = [
        `## Privacy Comparison`,
        ``,
        `| Metric | ${pageA.url} | ${pageB.url} |`,
        `|--------|------------|------------|`,
        `| Overall Score | ${scoreA}/100 (${scoreToGrade(scoreA)}) | ${scoreB}/100 (${scoreToGrade(scoreB)}) |`,
        `| Trackers | ${tA.length} | ${tB.length} |`,
        `| Ad Trackers | ${tA.filter(t => t.category === "advertising").length} | ${tB.filter(t => t.category === "advertising").length} |`,
        `| Consent Score | ${cA.score}/100 | ${cB.score}/100 |`,
        `| Policy Score | ${pA.score}/100 | ${pB.score}/100 |`,
        ``,
        `### ${pageA.url} trackers`,
        tA.length > 0 ? tA.map(t => `- ${t.name} (${t.category})`).join("\n") : "None detected",
        ``,
        `### ${pageB.url} trackers`,
        tB.length > 0 ? tB.map(t => `- ${t.name} (${t.category})`).join("\n") : "None detected",
        ``,
        `*Gridwork Privacy Scanner — thegridwork.space*`,
      ];

      return { content: [{ type: "text", text: lines.join("\n") }] };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      return { content: [{ type: "text", text: `Comparison failed: ${msg}` }], isError: true };
    }
  }
);

// ── Markdown formatter ──
function formatMarkdown(result: PrivacyAuditResult): string {
  const lines = [
    `## Privacy Audit: ${result.url}`,
    ``,
    `**Score:** ${result.overallScore}/100 (${result.overallGrade})`,
    `**Trackers found:** ${result.totalTrackers}`,
    `**GDPR status:** ${result.gdprStatus}`,
    `**CCPA status:** ${result.ccpaStatus}`,
    `**Scanned:** ${result.timestamp.split("T")[0]}`,
    ``,
    `---`,
    ``,
  ];

  // Scores table
  lines.push(`### Scores`);
  lines.push(``);
  lines.push(`| Category | Score | Grade |`);
  lines.push(`|----------|-------|-------|`);
  lines.push(`| Consent (30%) | ${result.consent.score}/100 | ${result.consent.grade} |`);
  lines.push(`| Trackers (30%) | ${result.trackers.score}/100 | ${result.trackers.grade} |`);
  lines.push(`| Privacy Policy (25%) | ${result.policy.score}/100 | ${result.policy.grade} |`);
  lines.push(`| Data Collection (15%) | ${result.dataCollection.score}/100 | ${result.dataCollection.grade} |`);
  lines.push(``);

  // Top priorities
  if (result.topPriorities.length > 0) {
    lines.push(`### Top priorities`);
    lines.push(``);
    for (const issue of result.topPriorities) {
      lines.push(`- **[${issue.severity.toUpperCase()}]** ${issue.message}`);
      lines.push(`  Fix: ${issue.fix}`);
      if (issue.article) lines.push(`  ${issue.article}`);
    }
    lines.push(``);
  }

  // Tracker list
  if (result.trackerList.length > 0) {
    lines.push(`### Trackers detected (${result.trackerList.length})`);
    lines.push(``);
    for (const t of result.trackerList) {
      lines.push(`- **${t.name}** (${t.vendor}) — ${t.category}`);
    }
    lines.push(``);
  }

  // Category details
  const sections = [
    { name: "Consent", data: result.consent },
    { name: "Trackers", data: result.trackers },
    { name: "Privacy Policy", data: result.policy },
    { name: "Data Collection", data: result.dataCollection },
  ];

  for (const section of sections) {
    lines.push(`### ${section.name} — ${section.data.grade} (${section.data.score}/100)`);
    lines.push(section.data.summary);
    lines.push(``);
    for (const issue of section.data.issues) {
      if (issue.severity === "info") continue;
      lines.push(`- **[${issue.severity.toUpperCase()}]** ${issue.message}`);
      lines.push(`  Fix: ${issue.fix}`);
    }
    lines.push(``);
  }

  lines.push(`---`);
  lines.push(`*Gridwork Privacy Scanner — thegridwork.space*`);
  lines.push(`*Note: This scan analyzes the page HTML returned by the server. JavaScript-rendered content, dynamic consent banners loaded via CMP scripts, and cookies set at runtime may not be fully captured.*`);

  return lines.join("\n");
}

// ── Start server ──
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Server failed to start:", error);
  process.exit(1);
});
