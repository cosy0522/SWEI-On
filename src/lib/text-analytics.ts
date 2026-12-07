export interface KeywordItem {
  word: string;
  count: number;
  weight: number; // 0..1 normalized
  matchedIds: string[];
}

const STOPWORDS = new Set([
  "안내", "모집", "공고", "참가자", "참여", "참여학생", "학생", "재학생", "대상",
  "신청", "접수", "진행", "개최", "선발", "운영", "지원", "관련", "확인", "원문",
  "첨부", "첨부파일", "서류", "제출", "기간", "일정", "시간", "방법", "기준",
  "가능", "누구나", "전체", "모든", "기타", "추가", "신규", "예정", "완료",
  "학년도", "학기", "겨울", "여름", "동계", "하계", "계절학기", "계절수업",
  "부산대", "부산대학교", "교육원", "사업단", "센터", "팀", "부서", "학과",
  "위한", "통한", "대한", "있는", "하는", "되는", "및", "등", "또는", "경우",
  "이상", "이하", "이내", "까지", "부터", "에서", "으로", "에게", "합니다", "입니다",
  "있습니다", "바랍니다", "하세요", "주세요", "참조", "필독", "공지", "공지사항",
  "예시", "승인대기", "테스트", "추후", "세부", "내용", "자격", "홈페이지",
  "온라인", "프로그램", "과정", "사업", "분야", "활동", "제공", "부여",
  "학년", "학부", "만원", "이용", "이수", "기반", "현장", "실전", "실무", "인정", "서비스", "교육",
]);

const SPECIAL_PHRASES: [RegExp, string][] = [
  [/마에스트로/g, "마에스트로"],
  [/인공지능/g, "AI"],
  [/생성형\s*AI/gi, "생성형AI"],
  [/온디바이스\s*AI/gi, "온디바이스AI"],
  [/클라우드\s*AI/gi, "클라우드AI"],
  [/피지컬\s*AI/gi, "피지컬AI"],
  [/AI\s*융합/gi, "AI융합"],
  [/AI\s*반도체/gi, "AI반도체"],
  [/AI\s*역량평가/gi, "AI역량평가"],
  [/SW\s*중심대학/gi, "SW중심대학"],
  [/현장\s*실습/g, "현장실습"],
  [/단기\s*인턴십/g, "단기인턴십"],
  [/채용\s*연계형?/g, "채용연계"],
  [/문제\s*해결/g, "문제해결"],
  [/딥러닝/g, "딥러닝"],
  [/부트\s*캠프/g, "부트캠프"],
  [/마이크로\s*디그리/g, "마이크로디그리"],
  [/교수\s*계획표/g, "교수계획표"],
  [/훈련\s*장려금/g, "훈련장려금"],
  [/비교과\s*마일리지/g, "마일리지"],
  [/마일스톤\s*장학/g, "마일스톤장학"],
  [/장학생|장학금/g, "장학금"],
  [/경진\s*대회/g, "경진대회"],
  [/해커톤/g, "해커톤"],
  [/인턴십/g, "인턴십"],
  [/멘토링/g, "멘토링"],
  [/포트폴리오/g, "포트폴리오"],
  [/데이터/g, "데이터"],
  [/클라우드/g, "클라우드"],
  [/반도체/g, "반도체"],
  [/스타트업|창업/g, "창업"],
];

function stripKoreanParticles(token: string): string {
  if (!/^[가-힣]+$/.test(token) || token.length < 3) return token;
  return token.replace(/(에서는|으로는|에게는|에서|으로|에게|까지|부터|에도|에는|은|는|이|가|을|를|의|와|과|도|로|만|들)$/, "");
}

export function extractTokensFromText(text: string): string[] {
  let normalized = String(text || "");
  const phraseHits: string[] = [];

  for (const [regex, canonical] of SPECIAL_PHRASES) {
    const matches = normalized.match(regex);
    if (matches) {
      for (let i = 0; i < matches.length; i++) {
        phraseHits.push(canonical);
      }
      normalized = normalized.replace(regex, " ");
    }
  }

  const rawTokens = normalized.match(/[A-Za-z][A-Za-z0-9+#-]{1,18}|[가-힣]{2,12}/g) || [];
  const cleaned: string[] = [...phraseHits];

  for (const raw of rawTokens) {
    let tok = raw.trim();
    if (/^[a-zA-Z]/.test(tok)) {
      tok = tok.length <= 4 ? tok.toUpperCase() : tok;
      if (/^(HTTPS?|WWW|COM|KR|DO|BBS|PNU|SWEDU|PDF|HWP|PNG|JPG)$/i.test(tok)) continue;
    } else {
      tok = stripKoreanParticles(tok);
    }
    if (tok.length < 2) continue;
    if (/^\d+$/.test(tok)) continue;
    if (STOPWORDS.has(tok) || STOPWORDS.has(tok.toLowerCase())) continue;
    cleaned.push(tok);
  }

  return cleaned;
}

export function buildWordCloudData(
  docs: { id: string; text: string }[],
  maxWords = 45
): KeywordItem[] {
  const counts = new Map<string, { count: number; ids: Set<string> }>();

  for (const doc of docs) {
    const tokens = extractTokensFromText(doc.text);
    for (const tok of tokens) {
      const cur = counts.get(tok) || { count: 0, ids: new Set<string>() };
      cur.count += 1;
      cur.ids.add(doc.id);
      counts.set(tok, cur);
    }
  }

  const sorted = Array.from(counts.entries())
    .map(([word, info]) => ({
      word,
      count: info.count,
      matchedIds: Array.from(info.ids),
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, maxWords);

  const maxCount = sorted[0]?.count || 1;
  const minCount = sorted[sorted.length - 1]?.count || 1;
  const span = Math.max(1, maxCount - minCount);

  return sorted.map((item) => ({
    ...item,
    weight: Number(((item.count - minCount) / span).toFixed(3)),
  }));
}
