import * as cheerio from "cheerio";
import type { CategoryScore, PrivacyIssue } from "../types.js";

export function auditPolicy(html: string, url: string): CategoryScore {
  const $ = cheerio.load(html);
  const issues: PrivacyIssue[] = [];

  // Find privacy policy link
  const links = $("a");
  let policyUrl: string | null = null;
  let policyText = "";

  links.each((_, el) => {
    const href = $(el).attr("href") || "";
    const text = $(el).text().toLowerCase();
    if (
      text.includes("privacy") ||
      href.includes("privacy") ||
      text.includes("datenschutz") ||
      text.includes("politique de confidentialit")
    ) {
      policyUrl = href;
      policyText = text;
    }
  });

  const bodyText = $("body").text().toLowerCase();

  if (!policyUrl) {
    issues.push({
      severity: "critical", category: "Privacy Policy", regulation: "GDPR",
      message: "No privacy policy link found on the page. GDPR requires a clearly accessible privacy policy.",
      fix: "Add a link to your privacy policy in the footer of every page.",
      article: "Article 13 — Information to be provided",
    });
  } else {
    issues.push({
      severity: "info", category: "Privacy Policy", regulation: "GDPR",
      message: `Privacy policy link found: "${policyText.trim().slice(0, 50)}"`,
      fix: "Ensure the policy is regularly updated and covers all required disclosures.",
    });
  }

  // Check page content for key GDPR/CCPA disclosures
  // (Only meaningful if privacy policy content is on the same page)
  const mentionsGDPR = /gdpr|general data protection|regulation\s*2016\/679/i.test(bodyText);
  const mentionsCCPA = /ccpa|california consumer privacy|california privacy rights|cpra/i.test(bodyText);
  const mentionsRights = /right to access|right to erasure|right to rectification|data subject rights|your rights/i.test(bodyText);
  const mentionsRetention = /retention|how long|data retention|storage period/i.test(bodyText);
  const mentionsThirdParties = /third part|data processor|sub-processor|service provider.*data/i.test(bodyText);
  const mentionsContact = /data protection officer|dpo|privacy@|contact.*privacy|privacy.*contact/i.test(bodyText);
  const mentionsDNS = /do not sell|opt.out of sale|do not share/i.test(bodyText);

  // CCPA specific
  if (!mentionsDNS) {
    issues.push({
      severity: "major", category: "Privacy Policy", regulation: "CCPA",
      message: "No 'Do Not Sell/Share My Personal Information' language detected. Required for CCPA/CPRA compliance if serving California residents.",
      fix: "Add a 'Do Not Sell or Share My Personal Information' link if you sell personal data or share it for cross-context behavioral advertising.",
      article: "CCPA §1798.120 / CPRA §1798.135",
    });
  }

  // Check for data processing specifics (only flag if there's substantial content suggesting this is a policy page)
  const isLikelyPolicyPage = bodyText.includes("privacy policy") || bodyText.includes("data protection");

  if (isLikelyPolicyPage) {
    if (!mentionsRights) {
      issues.push({
        severity: "major", category: "Privacy Policy", regulation: "GDPR",
        message: "Privacy content detected but no mention of data subject rights (access, erasure, rectification).",
        fix: "Add a section on data subject rights: right to access, rectification, erasure, restriction, portability, and objection.",
        article: "Articles 15-22 — Rights of the data subject",
      });
    }
    if (!mentionsRetention) {
      issues.push({
        severity: "minor", category: "Privacy Policy", regulation: "GDPR",
        message: "No data retention period mentioned.",
        fix: "Specify how long each category of personal data is retained and the criteria for determining retention.",
        article: "Article 13(2)(a) — Storage period",
      });
    }
    if (!mentionsThirdParties) {
      issues.push({
        severity: "minor", category: "Privacy Policy", regulation: "GDPR",
        message: "No mention of third-party data processors or service providers.",
        fix: "List categories of recipients or specific third parties that receive personal data.",
        article: "Article 13(1)(e) — Recipients of personal data",
      });
    }
    if (!mentionsContact) {
      issues.push({
        severity: "minor", category: "Privacy Policy", regulation: "GDPR",
        message: "No DPO or privacy contact information detected.",
        fix: "Provide contact details for your Data Protection Officer or privacy contact.",
        article: "Article 13(1)(b) — DPO contact details",
      });
    }
  }

  const deductions = issues.filter(i => i.severity === "critical").length * 20
    + issues.filter(i => i.severity === "major").length * 10
    + issues.filter(i => i.severity === "minor").length * 4;
  const score = Math.max(0, Math.min(100, 100 - deductions));
  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 50 ? "D" : "F";

  return {
    score, grade, issues,
    summary: policyUrl
      ? `Privacy policy link found.${mentionsGDPR ? " GDPR referenced." : ""}${mentionsCCPA ? " CCPA referenced." : ""}`
      : "No privacy policy link detected on the page.",
  };
}
