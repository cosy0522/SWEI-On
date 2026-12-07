export type ProposalType = "INTERNSHIP" | "INDUSTRY_PROJECT" | "HYBRID";
export type ProposalStatus = "PENDING" | "APPROVED" | "MATCHED" | "CLOSED" | "REJECTED";
export type RecommendationStatus = "PENDING" | "REVIEWING" | "RECOMMENDED" | "CLOSED";

export const PROPOSAL_TYPE_LABELS: Record<ProposalType, string> = {
  INTERNSHIP: "인턴십 프로그램",
  INDUSTRY_PROJECT: "기업문제해결형 산학프로젝트",
  HYBRID: "연계형 (프로젝트 + 인턴십)",
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  PENDING: "접수 검토중",
  APPROVED: "공개 모집중",
  MATCHED: "매칭 완료",
  CLOSED: "마감",
  REJECTED: "반려",
};

export const RECOMMENDATION_STATUS_LABELS: Record<RecommendationStatus, string> = {
  PENDING: "접수 완료",
  REVIEWING: "후보자 선발중",
  RECOMMENDED: "인재 추천완료",
  CLOSED: "종료",
};

export const PARTNER_INDUSTRIES = [
  "AI·SW·클라우드",
  "제조·스마트팩토리",
  "조선·해양·플랜트",
  "금융·핀테크",
  "헬스케어·바이오",
  "반도체·로보틱스·모빌리티",
  "물류·항만·유통",
  "에너지·환경·공공",
  "콘텐츠·교육·기타",
] as const;

export const COMPANY_SIZES = [
  "대기업",
  "중견기업",
  "중소·벤처기업",
  "스타트업·벤처",
  "공공·연구기관",
] as const;

export const WORK_MODES = [
  "현장근무",
  "하이브리드",
  "원격·비대면",
  "캠퍼스 산학멘토링",
] as const;

export const PROPOSAL_COMPENSATIONS = [
  "유급(인건비 지급)",
  "장학금·활동비 지원",
  "학점연계(무급)",
  "협의 후 결정",
] as const;

export const TALENT_COMPENSATIONS = [
  "유급(인건비·급여 지급)",
  "인턴수당 + 정규직 전환우대",
  "협의 후 결정",
] as const;

export const AI_PROGRAM_OPTIONS = [
  "무관 (전체 AI 교육 이수생)",
  "AI부트캠프(첨단산업)",
  "SW중심대학 AI전공 심화",
  "산학PBL 기업문제해결 트랙",
  "생성형AI·LLM 실무과정",
  "온디바이스AI·임베디드 트랙",
] as const;

export const AI_SKILL_PRESETS = [
  "생성형AI·LLM",
  "RAG",
  "컴퓨터비전",
  "데이터분석·ML",
  "PyTorch",
  "온디바이스AI",
  "FastAPI",
  "MLOps·클라우드",
  "시계열분석",
  "임베디드·로보틱스",
  "풀스택(Next.js/React)",
  "SQL·데이터엔지니어링",
] as const;

export interface PublicPartnerProposal {
  id: string;
  proposalType: ProposalType;
  companyName: string;
  companyWebsite: string;
  industry: string;
  companySize: string;
  title: string;
  topicSummary: string;
  requiredSkills: string[];
  headcount: string;
  duration: string;
  workMode: string;
  compensationType: string;
  compensationDetail: string;
  status: ProposalStatus;
  interestCount: number;
  createdAt: string;
}

export interface AdminPartnerProposal extends PublicPartnerProposal {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  adminNote: string;
  isPublic: boolean;
  updatedAt: string;
}

export interface PublicTalentProfile {
  id: string;
  codeName: string;
  headline: string;
  completedProgram: string;
  major: string;
  skills: string[];
  projectSummary: string;
  awardOrCert: string;
  availableFrom: string;
  desiredRole: string;
  isActive: boolean;
}

export interface AdminTalentRecommendation {
  id: string;
  companyName: string;
  companyWebsite: string;
  industry: string;
  positionTitle: string;
  targetProgram: string;
  requiredSkills: string;
  headcount: string;
  duration: string;
  compensationType: string;
  compensationDetail: string;
  preferredTalentIds: string[];
  jobDescription: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  status: RecommendationStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface PartnersHubPayload {
  proposals: PublicPartnerProposal[];
  talents: PublicTalentProfile[];
  stats: {
    openProposals: number;
    totalProposals: number;
    activeTalents: number;
    totalRecommendations: number;
    paidRatio: number;
  };
}

export function safeJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function normalizeWebsiteUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
