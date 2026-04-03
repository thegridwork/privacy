import * as cheerio from "cheerio";
import type { CategoryScore, PrivacyIssue } from "../types.js";

export function auditDataCollection(html: string): CategoryScore {
  const $ = cheerio.load(html);
  const issues: PrivacyIssue[] = [];

  // Find forms and analyze what they collect
  const forms = $("form");
  const inputs = $("input, textarea, select");

  const sensitiveFields: string[] = [];
  const allFields: string[] = [];

  inputs.each((_, el) => {
    const type = ($(el).attr("type") || "text").toLowerCase();
    const name = ($(el).attr("name") || $(el).attr("id") || $(el).attr("placeholder") || "").toLowerCase();
    const autocomplete = ($(el).attr("autocomplete") || "").toLowerCase();

    if (type === "hidden" || type === "submit" || type === "button") return;

    allFields.push(name || type);

    // Detect sensitive data fields
    if (/ssn|social.?security|national.?id|passport/i.test(name)) {
      sensitiveFields.push("government ID / SSN");
    }
    if (/card.?number|cc.?num|credit.?card|cvv|cvc|expir/i.test(name) || type === "tel" && /card/i.test(name)) {
      sensitiveFields.push("payment card data");
    }
    if (/health|medical|diagnosis|prescription|allerg/i.test(name)) {
      sensitiveFields.push("health data");
    }
    if (/race|ethnic|religion|political|sexual|biometric/i.test(name)) {
      sensitiveFields.push("special category data (Art. 9)");
    }
    if (/dob|birth.?date|date.?of.?birth|age/i.test(name) || autocomplete === "bday") {
      sensitiveFields.push("date of birth");
    }
  });

  // Check for email collection without context
  const emailInputs = $('input[type="email"], input[name*="email"], input[placeholder*="email"]');
  const hasEmailCollection = emailInputs.length > 0;

  // Check for password fields (login forms)
  const hasPasswordField = $('input[type="password"]').length > 0;

  // Check for file upload (potential for personal data)
  const hasFileUpload = $('input[type="file"]').length > 0;

  // Issues
  if (sensitiveFields.length > 0) {
    const unique = [...new Set(sensitiveFields)];
    issues.push({
      severity: "critical", category: "Data Collection", regulation: "GDPR",
      message: `Sensitive data collection detected: ${unique.join(", ")}. Special categories of data require explicit consent and additional safeguards.`,
      fix: "Ensure explicit consent for sensitive data. Implement data minimization — only collect what's strictly necessary. Document lawful basis.",
      article: "Article 9 — Processing of special categories",
    });
  }

  if (forms.length > 0 && allFields.length > 0) {
    // Check for data minimization
    if (allFields.length > 10) {
      issues.push({
        severity: "minor", category: "Data Collection", regulation: "GDPR",
        message: `${allFields.length} form fields detected. Review for data minimization — GDPR requires collecting only data that is adequate, relevant, and limited to what is necessary.`,
        fix: "Audit each field: is it strictly necessary for the stated purpose? Remove optional fields or clearly mark them as optional.",
        article: "Article 5(1)(c) — Data minimisation",
      });
    }

    // Check for HTTPS on forms
    const formActions = forms.map((_, el) => $(el).attr("action") || "").get();
    const insecureActions = formActions.filter(a => a.startsWith("http://"));
    if (insecureActions.length > 0) {
      issues.push({
        severity: "critical", category: "Data Collection", regulation: "GDPR",
        message: "Form submits data over insecure HTTP connection. Personal data must be protected in transit.",
        fix: "Ensure all form actions use HTTPS. Implement HSTS headers.",
        article: "Article 32 — Security of processing",
      });
    }
  }

  if (hasEmailCollection) {
    issues.push({
      severity: "info", category: "Data Collection", regulation: "GDPR",
      message: "Email collection form detected. Ensure you have a lawful basis and inform users of the purpose.",
      fix: "Display purpose of collection near the form. Link to privacy policy. Record consent if used for marketing.",
    });
  }

  if (hasFileUpload) {
    issues.push({
      severity: "minor", category: "Data Collection", regulation: "GDPR",
      message: "File upload detected. Uploaded files may contain personal data or metadata (EXIF data, document properties).",
      fix: "Strip metadata from uploaded files. Inform users what data is extracted and retained. Set retention periods.",
      article: "Article 5(1)(e) — Storage limitation",
    });
  }

  if (forms.length === 0) {
    issues.push({
      severity: "info", category: "Data Collection", regulation: "General",
      message: "No data collection forms detected on this page.",
      fix: "No action needed.",
    });
  }

  const deductions = issues.filter(i => i.severity === "critical").length * 20
    + issues.filter(i => i.severity === "major").length * 10
    + issues.filter(i => i.severity === "minor").length * 4;
  const score = Math.max(0, Math.min(100, 100 - deductions));
  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 50 ? "D" : "F";

  return {
    score, grade, issues,
    summary: forms.length > 0
      ? `${forms.length} form${forms.length > 1 ? "s" : ""} detected with ${allFields.length} input field${allFields.length > 1 ? "s" : ""}.${sensitiveFields.length > 0 ? ` Sensitive data: ${[...new Set(sensitiveFields)].join(", ")}.` : ""}`
      : "No data collection forms detected.",
  };
}
