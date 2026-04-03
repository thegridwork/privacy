import * as cheerio from "cheerio";
import type { CategoryScore, PrivacyIssue } from "../types.js";

const CONSENT_KEYWORDS = [
  "cookie", "consent", "privacy", "gdpr", "accept all", "reject all",
  "manage preferences", "cookie settings", "cookie policy", "we use cookies",
  "this site uses cookies", "cookie notice", "cookie banner",
];

const REJECT_KEYWORDS = [
  "reject", "decline", "refuse", "deny", "no thanks", "only necessary",
  "only essential", "manage", "customize", "preferences",
];

const CMP_PLATFORMS = [
  { name: "OneTrust", pattern: /onetrust|optanon/i },
  { name: "Cookiebot", pattern: /cookiebot|Cookiebot/i },
  { name: "TrustArc", pattern: /trustarc|truste/i },
  { name: "CookieYes", pattern: /cookieyes/i },
  { name: "Termly", pattern: /termly\.io/i },
  { name: "Iubenda", pattern: /iubenda/i },
  { name: "Quantcast", pattern: /quantcast\.mgr/i },
  { name: "Didomi", pattern: /didomi/i },
  { name: "Osano", pattern: /osano/i },
  { name: "Complianz", pattern: /complianz/i },
];

export function auditConsent(html: string): CategoryScore {
  const $ = cheerio.load(html);
  const issues: PrivacyIssue[] = [];
  const bodyText = $("body").text().toLowerCase();
  const fullHtml = html.toLowerCase();

  // Detect CMP platform
  let cmpDetected: string | null = null;
  for (const cmp of CMP_PLATFORMS) {
    if (cmp.pattern.test(html)) {
      cmpDetected = cmp.name;
      break;
    }
  }

  // Detect consent banner
  const hasConsentBanner = CONSENT_KEYWORDS.some(kw => bodyText.includes(kw.toLowerCase()))
    || cmpDetected !== null;

  // Detect reject option
  const hasRejectOption = REJECT_KEYWORDS.some(kw => bodyText.includes(kw.toLowerCase()));

  // Detect pre-checked boxes
  const checkboxes = $('input[type="checkbox"]');
  let preCheckedNonEssential = false;
  checkboxes.each((_, el) => {
    const checked = $(el).attr("checked") !== undefined;
    const name = ($(el).attr("name") || $(el).attr("id") || "").toLowerCase();
    const isEssential = /essential|necessary|required|strictly/i.test(name);
    if (checked && !isEssential) {
      preCheckedNonEssential = true;
    }
  });

  // Check for cookie wall (blocking access without consent)
  const overlays = $('[class*="overlay"], [class*="modal"], [class*="backdrop"]');
  const hasPotentialCookieWall = overlays.length > 0 &&
    CONSENT_KEYWORDS.some(kw => overlays.text().toLowerCase().includes(kw));

  // Check for cookies being set before consent
  const setsTrackingBeforeConsent = (
    /gtag\s*\(|fbq\s*\(|_gaq\s*\.push/i.test(html) &&
    !/addEventListener.*consent|onConsent|afterConsent/i.test(html)
  );

  // Issues
  if (!hasConsentBanner) {
    issues.push({
      severity: "critical", category: "Consent", regulation: "ePrivacy",
      message: "No cookie consent mechanism detected. EU ePrivacy Directive requires informed consent before setting non-essential cookies.",
      fix: "Implement a cookie consent banner that loads before any non-essential scripts. Use a CMP like Cookiebot, OneTrust, or Osano.",
      article: "ePrivacy Directive Article 5(3)",
    });
  }

  if (hasConsentBanner && !hasRejectOption) {
    issues.push({
      severity: "critical", category: "Consent", regulation: "GDPR",
      message: "Consent banner detected but no visible reject/decline option. GDPR requires withdrawing consent to be as easy as giving it.",
      fix: "Add a clearly visible 'Reject All' or 'Only Necessary' button at the same prominence as 'Accept All'.",
      article: "Article 7(3) — Withdrawal of consent",
    });
  }

  if (preCheckedNonEssential) {
    issues.push({
      severity: "critical", category: "Consent", regulation: "GDPR",
      message: "Pre-checked consent boxes detected for non-essential cookies. The CJEU Planet49 ruling explicitly prohibits pre-ticked boxes.",
      fix: "Ensure all non-essential cookie categories are unchecked by default. Users must actively opt in.",
      article: "CJEU C-673/17 (Planet49)",
    });
  }

  if (hasPotentialCookieWall) {
    issues.push({
      severity: "major", category: "Consent", regulation: "GDPR",
      message: "Potential cookie wall detected — overlay may block content until consent is given. EDPB guidelines state cookie walls undermine freely given consent.",
      fix: "Allow users to access content without consenting to non-essential cookies. Offer a genuine choice.",
      article: "EDPB Guidelines 05/2020",
    });
  }

  if (setsTrackingBeforeConsent) {
    issues.push({
      severity: "critical", category: "Consent", regulation: "ePrivacy",
      message: "Tracking scripts appear to load before consent is given. Non-essential scripts must be blocked until the user consents.",
      fix: "Defer all analytics and advertising scripts. Load them only after consent callback fires.",
      article: "ePrivacy Directive Article 5(3)",
    });
  }

  if (hasConsentBanner && hasRejectOption && !preCheckedNonEssential && !setsTrackingBeforeConsent) {
    issues.push({
      severity: "info", category: "Consent", regulation: "General",
      message: `Consent mechanism detected${cmpDetected ? ` (${cmpDetected})` : ""}. Banner present with reject option. No pre-checked boxes found.`,
      fix: "Regularly test consent flow to ensure scripts are actually blocked until consent.",
    });
  }

  const deductions = issues.filter(i => i.severity === "critical").length * 20
    + issues.filter(i => i.severity === "major").length * 10
    + issues.filter(i => i.severity === "minor").length * 4;
  const score = Math.max(0, Math.min(100, 100 - deductions));
  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 50 ? "D" : "F";

  return {
    score, grade, issues,
    summary: hasConsentBanner
      ? `Consent banner detected${cmpDetected ? ` (${cmpDetected})` : ""}. ${hasRejectOption ? "Reject option available." : "No reject option found."}`
      : "No cookie consent mechanism detected.",
  };
}
