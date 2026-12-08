export type EducationLevel = 'fundamental' | 'medio' | 'superior';
export type SummarySize = 'short' | 'medium' | 'detailed';
export type LanguageTone = 'simple' | 'academic';
export type SourceType = 'text' | 'photos' | 'document';
export type PlanType = 'free' | 'premium';
export type SubscriptionStatus = 'inactive' | 'active' | 'past_due' | 'canceled';
export type AbntFont = 'Arial' | 'Times New Roman';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  plan: PlanType;
  subscriptionStatus: SubscriptionStatus;
  educationLevel?: EducationLevel;
  summariesCount: number;
  worksCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SummaryData {
  id: string;
  ownerId: string;
  title: string;
  introduction: string;
  keyPoints: string[];
  development: string;
  conclusion: string;
  keywords: string[];
  sourceType: SourceType;
  sourceSnippet?: string;
  sizeOption: SummarySize;
  toneOption: LanguageTone;
  levelOption: EducationLevel;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolworkSection {
  heading: string;
  content: string;
}

export interface SchoolworkConcept {
  term: string;
  explanation: string;
}

export interface SchoolworkData {
  id: string;
  ownerId: string;
  title: string;
  studentName: string;
  institutionName: string;
  teacherName: string;
  subject: string;
  topic: string;
  city: string;
  year: string;
  levelOption: EducationLevel;
  abntFormatted: boolean;
  fontFamily: AbntFont;
  introduction: string;
  sections: SchoolworkSection[];
  keyConcepts: SchoolworkConcept[];
  conclusion: string;
  references: string[];
  sourceSummaryId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolworkFormInput {
  studentName: string;
  institutionName: string;
  teacherName: string;
  subject: string;
  topic: string;
  city: string;
  year: string;
  levelOption: EducationLevel;
  abntFormatted: boolean;
  fontFamily: AbntFont;
  sourceContent: string;
  sourceSummaryId?: string;
}

export interface PlanLimits {
  maxSummariesPerMonth: number;
  maxWorksPerMonth: number;
  maxInputChars: number;
  maxPhotosPerRequest: number;
  maxHistoryVisible: number;
}

export const PLAN_LIMITS: Record<PlanType, PlanLimits> = {
  free: {
    maxSummariesPerMonth: 8,
    maxWorksPerMonth: 3,
    maxInputChars: 35000,
    maxPhotosPerRequest: 6,
    maxHistoryVisible: 15,
  },
  premium: {
    maxSummariesPerMonth: 200,
    maxWorksPerMonth: 100,
    maxInputChars: 120000,
    maxPhotosPerRequest: 12,
    maxHistoryVisible: 500,
  },
};
