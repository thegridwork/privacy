export type Severity = "critical" | "major" | "minor" | "info";
export type ConsentStatus = "compliant" | "partial" | "non-compliant" | "not-found";

export interface Tracker {
  name: string;
  vendor: string;
  category: "analytics" | "advertising" | "social" | "functional" | "fingerprinting" | "unknown";
  evidence: string;
  gdprConcern: string;
}

export interface CookieConsentResult {
  bannerDetected: boolean;
  rejectOptionAvailable: boolean;
  granularChoices: boolean;
  preCheckedBoxes: boolean;
  cookieWall: boolean;
  issues: PrivacyIssue[];
}

export interface PrivacyPolicyResult {
  found: boolean;
  url: string | null;
  mentionsGDPR: boolean;
  mentionsCCPA: boolean;
  mentionsDataRights: boolean;
  mentionsRetention: boolean;
  mentionsThirdParties: boolean;
  mentionsContact: boolean;
  issues: PrivacyIssue[];
}

export interface PrivacyIssue {
  severity: Severity;
  category: string;
  regulation: "GDPR" | "CCPA" | "ePrivacy" | "General";
  message: string;
  fix: string;
  article?: string;
}

export interface CategoryScore {
  score: number;
  grade: string;
  issues: PrivacyIssue[];
  summary: string;
}

export interface PrivacyAuditResult {
  url: string;
  timestamp: string;
  overallScore: number;
  overallGrade: string;
  consent: CategoryScore;
  trackers: CategoryScore;
  policy: CategoryScore;
  dataCollection: CategoryScore;
  trackerList: Tracker[];
  totalTrackers: number;
  gdprStatus: ConsentStatus;
  ccpaStatus: ConsentStatus;
  topPriorities: PrivacyIssue[];
  summary: string;
}
