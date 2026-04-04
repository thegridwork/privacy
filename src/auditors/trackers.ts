import type { Tracker, CategoryScore, PrivacyIssue } from "../types.js";

interface TrackerPattern {
  name: string;
  vendor: string;
  category: Tracker["category"];
  patterns: RegExp[];
  gdprConcern: string;
}

const TRACKER_PATTERNS: TrackerPattern[] = [
  // Analytics
  { name: "Google Analytics (GA4)", vendor: "Google", category: "analytics",
    patterns: [/gtag\s*\(/i, /googletagmanager\.com/i, /G-[A-Z0-9]{6,}/i, /google-analytics\.com\/g\//i],
    gdprConcern: "Transfers data to US servers. Requires consent under GDPR. Multiple EU DPAs have ruled GA non-compliant without adequate safeguards." },
  { name: "Google Analytics (UA)", vendor: "Google", category: "analytics",
    patterns: [/UA-\d{4,}-\d{1,}/i, /google-analytics\.com\/analytics/i],
    gdprConcern: "Legacy analytics — same transfer concerns as GA4. Several EU DPAs have issued enforcement actions." },
  { name: "Google Tag Manager", vendor: "Google", category: "analytics",
    patterns: [/googletagmanager\.com\/gtm\.js/i, /GTM-[A-Z0-9]{6,}/i],
    gdprConcern: "Container can load any third-party script. All loaded scripts need individual consent assessment." },
  { name: "Hotjar", vendor: "Hotjar", category: "analytics",
    patterns: [/hotjar\.com/i, /static\.hotjar\.com/i, /hj\s*\(\s*['"]init['"]/i],
    gdprConcern: "Session recording and heatmaps. Captures user behavior data including mouse movements and clicks." },
  { name: "Mixpanel", vendor: "Mixpanel", category: "analytics",
    patterns: [/mixpanel\.com/i, /cdn\.mxpnl\.com/i, /mixpanel\.init/i],
    gdprConcern: "User behavior analytics with individual tracking. Requires consent." },
  { name: "Amplitude", vendor: "Amplitude", category: "analytics",
    patterns: [/amplitude\.com/i, /cdn\.amplitude\.com/i],
    gdprConcern: "Product analytics tracking individual user behavior." },
  { name: "Segment", vendor: "Twilio", category: "analytics",
    patterns: [/cdn\.segment\.com/i, /segment\.io/i, /analytics\.js/i],
    gdprConcern: "Data pipeline that can forward to multiple third parties. Each destination needs consent." },
  { name: "Plausible", vendor: "Plausible", category: "analytics",
    patterns: [/plausible\.io\/js/i],
    gdprConcern: "Privacy-friendly analytics. No cookies, no personal data. Generally considered GDPR-compliant without consent." },
  { name: "Fathom", vendor: "Fathom", category: "analytics",
    patterns: [/usefathom\.com/i, /cdn\.usefathom\.com/i],
    gdprConcern: "Privacy-friendly analytics. No cookies. Generally GDPR-compliant without consent." },
  { name: "PostHog", vendor: "PostHog", category: "analytics",
    patterns: [/posthog\.com/i, /app\.posthog\.com/i, /posthog\.init/i],
    gdprConcern: "Product analytics. Self-hosted option available. Cloud version transfers data externally." },
  { name: "Heap", vendor: "Heap", category: "analytics",
    patterns: [/heap-\d+\.js/i, /heapanalytics\.com/i, /cdn\.heapanalytics\.com/i],
    gdprConcern: "Auto-captures all user interactions. Broad data collection requires explicit consent." },
  { name: "Matomo", vendor: "Matomo", category: "analytics",
    patterns: [/matomo\.js/i, /matomo\.php/i, /piwik\.js/i],
    gdprConcern: "Self-hosted option is privacy-friendly. Cloud version needs consent assessment." },

  // Advertising
  { name: "Google Ads", vendor: "Google", category: "advertising",
    patterns: [/googlesyndication\.com/i, /googleadservices\.com/i, /adservice\.google/i, /pagead2\.googlesyndication/i],
    gdprConcern: "Advertising tracker. Requires explicit consent. Profiles users across sites." },
  { name: "Facebook Pixel", vendor: "Meta", category: "advertising",
    patterns: [/connect\.facebook\.net\/en_US\/fbevents/i, /facebook\.com\/tr/i, /fbq\s*\(\s*['"]init/i],
    gdprConcern: "Cross-site tracking for ad targeting. Multiple GDPR enforcement actions. Requires explicit consent." },
  { name: "Meta Pixel", vendor: "Meta", category: "advertising",
    patterns: [/connect\.facebook\.net/i, /facebook\.net\/signals/i],
    gdprConcern: "Same as Facebook Pixel. Cross-site tracking requires consent." },
  { name: "TikTok Pixel", vendor: "TikTok", category: "advertising",
    patterns: [/analytics\.tiktok\.com/i, /ttq\.load/i],
    gdprConcern: "Advertising tracker with data transfer to China. High GDPR concern." },
  { name: "LinkedIn Insight", vendor: "LinkedIn", category: "advertising",
    patterns: [/snap\.licdn\.com/i, /linkedin\.com\/px/i, /dc\.ads\.linkedin\.com/i],
    gdprConcern: "B2B advertising tracker. Cross-site profiling requires consent." },
  { name: "Twitter/X Pixel", vendor: "X Corp", category: "advertising",
    patterns: [/static\.ads-twitter\.com/i, /t\.co\/i\/adsct/i, /analytics\.twitter\.com/i],
    gdprConcern: "Advertising tracker. Requires consent for cross-site tracking." },
  { name: "Pinterest Tag", vendor: "Pinterest", category: "advertising",
    patterns: [/pintrk/i, /ct\.pinterest\.com/i],
    gdprConcern: "Conversion tracking. Requires consent." },
  { name: "Criteo", vendor: "Criteo", category: "advertising",
    patterns: [/static\.criteo\.net/i, /dis\.criteo\.com/i],
    gdprConcern: "Retargeting tracker. Extensive cross-site profiling requires explicit consent." },
  { name: "DoubleClick", vendor: "Google", category: "advertising",
    patterns: [/doubleclick\.net/i, /ad\.doubleclick/i],
    gdprConcern: "Google's ad serving platform. Cross-site tracking requires consent." },

  // Social
  { name: "Facebook SDK", vendor: "Meta", category: "social",
    patterns: [/connect\.facebook\.net\/.*\/sdk\.js/i, /facebook\.com\/plugins/i],
    gdprConcern: "Social plugin that tracks users even without interaction. Requires consent." },
  { name: "Twitter Widgets", vendor: "X Corp", category: "social",
    patterns: [/platform\.twitter\.com\/widgets/i],
    gdprConcern: "Embedded content can track visitors. Consider privacy-friendly embed alternatives." },
  { name: "YouTube Embed", vendor: "Google", category: "social",
    patterns: [/youtube\.com\/embed/i, /youtube-nocookie\.com/i],
    gdprConcern: "Standard embeds set cookies. Use youtube-nocookie.com domain for privacy mode." },

  // Fingerprinting
  { name: "FingerprintJS", vendor: "FingerprintJS", category: "fingerprinting",
    patterns: [/fingerprintjs/i, /fpjs\.io/i, /cdn\.jsdelivr\.net.*fingerprint/i],
    gdprConcern: "Browser fingerprinting collects device characteristics to identify users without cookies. Treated as personal data under GDPR." },

  // Functional (generally lower concern)
  { name: "reCAPTCHA", vendor: "Google", category: "functional",
    patterns: [/recaptcha/i, /google\.com\/recaptcha/i],
    gdprConcern: "Loads Google scripts and may set cookies. Can be classified as necessary but transfers data to Google." },
  { name: "hCaptcha", vendor: "hCaptcha", category: "functional",
    patterns: [/hcaptcha\.com/i, /js\.hcaptcha\.com/i],
    gdprConcern: "Privacy-focused captcha alternative. Still loads external scripts." },
  { name: "Cloudflare", vendor: "Cloudflare", category: "functional",
    patterns: [/cdnjs\.cloudflare\.com/i, /challenges\.cloudflare\.com/i],
    gdprConcern: "CDN/security service. Generally classified as necessary/functional." },
  { name: "Intercom", vendor: "Intercom", category: "functional",
    patterns: [/widget\.intercom\.io/i, /intercom\.com/i, /Intercom\s*\(/i],
    gdprConcern: "Chat widget that tracks user behavior. Requires consent for non-essential tracking features." },
  { name: "Drift", vendor: "Drift", category: "functional",
    patterns: [/drift\.com/i, /js\.driftt\.com/i],
    gdprConcern: "Chat/marketing widget. Tracks visitor behavior beyond chat functionality." },
  { name: "Zendesk", vendor: "Zendesk", category: "functional",
    patterns: [/zdassets\.com/i, /zendesk\.com/i, /zopim\.com/i],
    gdprConcern: "Support widget. Check if analytics features are enabled — those require consent." },

  // ── Additional Analytics ──
  { name: "Clarity", vendor: "Microsoft", category: "analytics",
    patterns: [/clarity\.ms/i, /microsoft\.com\/clarity/i],
    gdprConcern: "Session recording and heatmaps. Captures detailed user behavior data. Requires consent." },
  { name: "Pendo", vendor: "Pendo", category: "analytics",
    patterns: [/pendo\.io/i, /cdn\.pendo\.io/i, /pendo\.initialize/i],
    gdprConcern: "Product analytics with session replay. Tracks individual user journeys. Requires consent." },
  { name: "FullStory", vendor: "FullStory", category: "analytics",
    patterns: [/fullstory\.com/i, /rs\.fullstory\.com/i, /FS\.identify/i],
    gdprConcern: "Session replay capturing all user interactions including keystrokes. High privacy concern." },
  { name: "Snowplow", vendor: "Snowplow", category: "analytics",
    patterns: [/snowplow/i, /sp\.js/i, /collector\.\w+\.com.*\/i\/tp2/i],
    gdprConcern: "Behavioral data pipeline. Self-hosted option available. Cloud version needs consent assessment." },
  { name: "Rudderstack", vendor: "Rudderstack", category: "analytics",
    patterns: [/rudderstack\.com/i, /cdn\.rudderlabs\.com/i, /rudderanalytics/i],
    gdprConcern: "Customer data platform. Routes data to multiple destinations — each needs consent review." },
  { name: "Mouseflow", vendor: "Mouseflow", category: "analytics",
    patterns: [/mouseflow\.com/i, /cdn\.mouseflow\.com/i],
    gdprConcern: "Session recording. Captures mouse movements, clicks, scroll behavior. Requires consent." },
  { name: "Lucky Orange", vendor: "Lucky Orange", category: "analytics",
    patterns: [/luckyorange\.com/i, /cdn\.luckyorange\.com/i],
    gdprConcern: "Session recording and heatmaps. Captures user behavior data." },
  { name: "Clicky", vendor: "Clicky", category: "analytics",
    patterns: [/static\.getclicky\.com/i, /clicky\.com\/js/i],
    gdprConcern: "Real-time analytics. Tracks individual visitors with IP-based identification." },

  // ── Additional Advertising ──
  { name: "Snapchat Pixel", vendor: "Snap", category: "advertising",
    patterns: [/sc-static\.net\/scevent/i, /snaptr\s*\(/i],
    gdprConcern: "Advertising conversion tracker. Cross-site tracking requires explicit consent." },
  { name: "Reddit Pixel", vendor: "Reddit", category: "advertising",
    patterns: [/alb\.reddit\.com/i, /rdt\s*\(/i],
    gdprConcern: "Advertising tracker for Reddit ads. Cross-site tracking requires consent." },
  { name: "Taboola", vendor: "Taboola", category: "advertising",
    patterns: [/cdn\.taboola\.com/i, /trc\.taboola\.com/i],
    gdprConcern: "Content recommendation and native advertising. Profiles users across sites." },
  { name: "Outbrain", vendor: "Outbrain", category: "advertising",
    patterns: [/outbrain\.com/i, /widgets\.outbrain\.com/i],
    gdprConcern: "Content discovery and native advertising platform. Cross-site profiling." },
  { name: "AdRoll", vendor: "AdRoll", category: "advertising",
    patterns: [/adroll\.com/i, /d\.adroll\.com/i],
    gdprConcern: "Retargeting and display advertising. Extensive cross-site tracking." },
  { name: "Google Ads Remarketing", vendor: "Google", category: "advertising",
    patterns: [/googleads\.g\.doubleclick\.net\/pagead\/viewthrough/i, /google\.com\/pagead\/conversion/i],
    gdprConcern: "Remarketing pixel. Tracks users across sites for ad retargeting. Requires explicit consent." },
  { name: "Bing Ads", vendor: "Microsoft", category: "advertising",
    patterns: [/bat\.bing\.com/i, /UET\s*tag/i],
    gdprConcern: "Microsoft advertising tracker. Cross-site conversion tracking requires consent." },

  // ── Additional Fingerprinting ──
  { name: "Canvas Fingerprinting", vendor: "Various", category: "fingerprinting",
    patterns: [/toDataURL\s*\(\s*["']image\/png["']\s*\)/i],
    gdprConcern: "Canvas fingerprinting technique. Generates a unique device identifier without cookies. Treated as personal data under GDPR." },

  // ── Additional Social ──
  { name: "Instagram Embed", vendor: "Meta", category: "social",
    patterns: [/instagram\.com\/embed/i, /cdninstagram\.com/i],
    gdprConcern: "Meta social embed. Can track visitors without interaction. Consider lazy-loading with consent." },
  { name: "LinkedIn SDK", vendor: "LinkedIn", category: "social",
    patterns: [/platform\.linkedin\.com/i, /linkedin\.com\/embed/i],
    gdprConcern: "LinkedIn embedded content tracks visitors. Requires consent for non-essential tracking." },
  { name: "TikTok Embed", vendor: "TikTok", category: "social",
    patterns: [/tiktok\.com\/embed/i, /tiktok\.com\/player/i],
    gdprConcern: "TikTok embedded content. Data transfer to China raises high GDPR concerns." },

  // ── Consent Management Platforms (detect but low concern) ──
  { name: "Google Consent Mode", vendor: "Google", category: "functional",
    patterns: [/consent\s*,\s*['"]default['"]/i, /consent\s*,\s*['"]update['"]/i, /consentMode/i],
    gdprConcern: "Google's consent framework. Signals consent state to Google services. Check that it properly blocks tags before consent." },
  { name: "Usercentrics", vendor: "Usercentrics", category: "functional",
    patterns: [/usercentrics\.eu/i, /usercentrics\.com/i],
    gdprConcern: "Consent management platform. Generally beneficial for compliance. Verify it properly blocks scripts." },
  { name: "LiveChat", vendor: "LiveChat", category: "functional",
    patterns: [/livechatinc\.com/i, /cdn\.livechat/i],
    gdprConcern: "Live chat widget. Check if session tracking features extend beyond necessary chat functionality." },
  { name: "Crisp", vendor: "Crisp", category: "functional",
    patterns: [/crisp\.chat/i, /client\.crisp\.chat/i],
    gdprConcern: "Chat widget with visitor tracking. EU-based company. Review data processing scope." },
  { name: "Hubspot", vendor: "HubSpot", category: "analytics",
    patterns: [/js\.hs-scripts\.com/i, /js\.hsforms\.net/i, /js\.hs-analytics\.net/i, /hubspot\.com/i],
    gdprConcern: "Marketing analytics and CRM tracking. Profiles individual visitors. Requires consent for analytics features." },
];

const PRIVACY_FRIENDLY = new Set(["Plausible", "Fathom"]);

export function auditTrackers(html: string): { trackers: Tracker[]; score: CategoryScore } {
  const trackers: Tracker[] = [];
  const issues: PrivacyIssue[] = [];
  const seen = new Set<string>();

  for (const tp of TRACKER_PATTERNS) {
    for (const pattern of tp.patterns) {
      if (pattern.test(html) && !seen.has(tp.name)) {
        seen.add(tp.name);
        const match = html.match(pattern);
        trackers.push({
          name: tp.name,
          vendor: tp.vendor,
          category: tp.category,
          evidence: match ? match[0].slice(0, 100) : "",
          gdprConcern: tp.gdprConcern,
        });
        break;
      }
    }
  }

  // Score based on tracker presence and types
  const adTrackers = trackers.filter(t => t.category === "advertising");
  const analyticsTrackers = trackers.filter(t => t.category === "analytics" && !PRIVACY_FRIENDLY.has(t.name));
  const fingerprinters = trackers.filter(t => t.category === "fingerprinting");
  const socialTrackers = trackers.filter(t => t.category === "social");

  if (fingerprinters.length > 0) {
    issues.push({
      severity: "critical", category: "Trackers", regulation: "GDPR",
      message: `Browser fingerprinting detected (${fingerprinters.map(t => t.name).join(", ")}). Fingerprinting is classified as personal data processing under GDPR.`,
      fix: "Remove fingerprinting scripts or ensure explicit informed consent before loading.",
      article: "Article 5(1)(a) — Lawfulness, fairness, transparency",
    });
  }

  if (adTrackers.length > 0) {
    issues.push({
      severity: "critical", category: "Trackers", regulation: "GDPR",
      message: `${adTrackers.length} advertising tracker${adTrackers.length > 1 ? "s" : ""} detected: ${adTrackers.map(t => t.name).join(", ")}. These require explicit opt-in consent before loading.`,
      fix: "Block advertising scripts until user actively consents. Do not pre-load.",
      article: "Article 6 — Lawfulness of processing",
    });
  }

  if (analyticsTrackers.length > 0) {
    const gaPresent = analyticsTrackers.some(t => t.name.includes("Google Analytics"));
    if (gaPresent) {
      issues.push({
        severity: "major", category: "Trackers", regulation: "GDPR",
        message: "Google Analytics detected. Multiple EU DPAs (Austria, France, Italy, Denmark) have ruled GA non-compliant. Consider privacy-friendly alternatives.",
        fix: "Switch to Plausible, Fathom, or self-hosted Matomo. If keeping GA, ensure consent + IP anonymization + data processing agreement.",
        article: "Chapter V — Transfers to third countries",
      });
    } else {
      issues.push({
        severity: "minor", category: "Trackers", regulation: "GDPR",
        message: `${analyticsTrackers.length} analytics tracker${analyticsTrackers.length > 1 ? "s" : ""} detected. Require consent if they process personal data or set non-essential cookies.`,
        fix: "Ensure consent is obtained before loading analytics scripts.",
      });
    }
  }

  if (socialTrackers.length > 0) {
    issues.push({
      severity: "major", category: "Trackers", regulation: "GDPR",
      message: `${socialTrackers.length} social media tracker${socialTrackers.length > 1 ? "s" : ""} detected: ${socialTrackers.map(t => t.name).join(", ")}. These track visitors even without interaction.`,
      fix: "Use privacy-friendly embed alternatives (e.g., youtube-nocookie.com) or load only after consent.",
      article: "ePrivacy Directive Article 5(3)",
    });
  }

  if (trackers.length === 0) {
    issues.push({
      severity: "info", category: "Trackers", regulation: "General",
      message: "No third-party trackers detected. Good privacy hygiene.",
      fix: "No action needed.",
    });
  }

  // Scoring
  const deductions = issues.filter(i => i.severity === "critical").length * 20
    + issues.filter(i => i.severity === "major").length * 10
    + issues.filter(i => i.severity === "minor").length * 4;
  const score = Math.max(0, Math.min(100, 100 - deductions));
  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 50 ? "D" : "F";

  return {
    trackers,
    score: {
      score, grade, issues,
      summary: trackers.length === 0
        ? "No third-party trackers detected."
        : `${trackers.length} tracker${trackers.length > 1 ? "s" : ""} found: ${adTrackers.length} advertising, ${analyticsTrackers.length} analytics, ${socialTrackers.length} social, ${fingerprinters.length} fingerprinting.`,
    },
  };
}
