export const STUDENT_PROGRAMS = [
  "AI부트캠프(첨단산업)",
  "SW중심대학 AI전공 심화",
  "산학PBL 기업문제해결 트랙",
  "생성형AI·LLM 실무과정",
  "온디바이스AI·임베디드 트랙",
  "AI기초·융합 마이크로디그리",
] as const;

export const COMPLETION_STATUSES = [
  "우수수료",
  "이수완료",
  "수강중",
  "중도이탈",
] as const;

export const CAREER_STATUSES = [
  "취업완료",
  "인턴십참여",
  "대학원진학",
  "창업",
  "구직준비",
  "재학중",
] as const;

export const TOPCIT_LEVELS = [
  "수준5",
  "수준4",
  "수준3",
  "수준2",
  "수준1",
  "미응시",
] as const;

export const STUDENT_SHEET_HEADERS = [
  "학번",
  "성명",
  "단과대학",
  "학과",
  "학년",
  "이메일",
  "연락처",
  "이수과정",
  "기수",
  "수료상태",
  "수료일자",
  "역량점수",
  "TOPCIT등급",
  "마일스톤점수",
  "보유기술",
  "대표프로젝트",
  "수상장학이력",
  "진로현황",
  "소속기업_연구실",
  "인재추천동의",
  "비고",
] as const;

export interface ParsedStudentInput {
  studentNo: string;
  name: string;
  college: string;
  department: string;
  grade: string;
  email: string;
  phone: string;
  programName: string;
  cohort: string;
  completionStatus: string;
  completedAt: string;
  score: number;
  topcitLevel: string;
  milestonePoints: number;
  skills: string[];
  projectTitle: string;
  awardHistory: string;
  careerStatus: string;
  companyOrLab: string;
  talentRecommendConsent: boolean;
  memo: string;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  const m = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9-_]{25,}$/.test(trimmed)) return trimmed;
  return "";
}

export function buildGoogleSheetCsvUrl(
  spreadsheetUrl: string,
  sheetName?: string
): { ok: true; url: string; spreadsheetId: string } | { ok: false; error: string } {
  const raw = spreadsheetUrl.trim();
  if (!raw) {
    return { ok: false, error: "구글 스프레드시트 URL을 입력해주세요." };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    const id = extractSpreadsheetId(raw);
    if (!id) {
      return { ok: false, error: "유효한 구글 스프레드시트 URL 또는 시트 ID 형식이 아닙니다." };
    }
    const qs = sheetName?.trim()
      ? `&sheet=${encodeURIComponent(sheetName.trim())}`
      : "";
    return {
      ok: true,
      spreadsheetId: id,
      url: `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv${qs}`,
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "docs.google.com" && host !== "sheets.googleapis.com") {
    return {
      ok: false,
      error: "보안 정책상 docs.google.com 구글 스프레드시트 URL만 연동할 수 있습니다.",
    };
  }

  // Already a published CSV URL (e.g. /spreadsheets/d/e/.../pub?output=csv)
  if (raw.includes("output=csv") || raw.includes("format=csv") || raw.includes("tqx=out:csv")) {
    return { ok: true, url: raw, spreadsheetId: extractSpreadsheetId(raw) };
  }

  const id = extractSpreadsheetId(raw);
  if (!id) {
    return { ok: false, error: "URL에서 스프레드시트 ID를 추출할 수 없습니다." };
  }

  const gidMatch = raw.match(/[#?&]gid=(\d+)/);
  if (sheetName?.trim()) {
    return {
      ok: true,
      spreadsheetId: id,
      url: `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(
        sheetName.trim()
      )}`,
    };
  }
  if (gidMatch) {
    return {
      ok: true,
      spreadsheetId: id,
      url: `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gidMatch[1]}`,
    };
  }
  return {
    ok: true,
    spreadsheetId: id,
    url: `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv`,
  };
}

export function validateAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const u = new URL(trimmed);
    return (
      u.protocol === "https:" &&
      (u.hostname === "script.google.com" || u.hostname === "script.googleusercontent.com")
    );
  } catch {
    return false;
  }
}

export function parseDelimitedTable(rawText: string): Record<string, string>[] {
  const clean = rawText.replace(/^\uFEFF/, "").trim();
  if (!clean) return [];

  // Auto-detect TSV (Google Sheets Ctrl+C) vs CSV
  const firstLine = clean.split(/\r?\n/)[0] || "";
  const delimiter =
    (firstLine.match(/\t/g) || []).length >= (firstLine.match(/,/g) || []).length &&
    firstLine.includes("\t")
      ? "\t"
      : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  const records: Record<string, string>[] = [];

  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    if (cells.every((c) => !c.trim())) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = (cells[idx] ?? "").trim();
    });
    records.push(obj);
  }

  return records;
}

function pickField(row: Record<string, string>, keys: string[], fallback = ""): string {
  for (const k of keys) {
    if (row[k] !== undefined && String(row[k]).trim() !== "") {
      return String(row[k]).trim();
    }
  }
  // Fuzzy normalized match (ignore spaces/underscores/case)
  const normMap = new Map<string, string>();
  for (const [rk, rv] of Object.entries(row)) {
    normMap.set(rk.toLowerCase().replace(/[\s_-]+/g, ""), String(rv ?? "").trim());
  }
  for (const k of keys) {
    const val = normMap.get(k.toLowerCase().replace(/[\s_-]+/g, ""));
    if (val) return val;
  }
  return fallback;
}

function parseBool(v: string): boolean {
  const s = v.trim().toLowerCase();
  return ["y", "yes", "true", "1", "동의", "o", "예", "가능"].includes(s);
}

export function mapRowToStudentInput(row: Record<string, string>): ParsedStudentInput | null {
  const studentNo = pickField(row, ["학번", "studentNo", "student_no", "이수번호", "관리번호", "ID"]);
  const name = pickField(row, ["성명", "이름", "학생명", "name"]);
  if (!studentNo || !name) return null;

  const skillsRaw = pickField(row, ["보유기술", "기술스택", "skills", "스킬", "역량태그"]);
  const skills = skillsRaw
    ? skillsRaw
        .split(/[,;|/]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const scoreRaw = Number(pickField(row, ["역량점수", "평가점수", "점수", "score"], "85").replace(/[^0-9.]/g, ""));
  const milestoneRaw = Number(
    pickField(row, ["마일스톤점수", "마일스톤", "milestonePoints", "milestone"], "0").replace(/[^0-9.]/g, "")
  );

  return {
    studentNo,
    name,
    college: pickField(row, ["단과대학", "단과대", "college"], "정보의생명공학대학"),
    department: pickField(row, ["학과", "전공", "학과전공", "department", "major"], "정보컴퓨터공학부"),
    grade: pickField(row, ["학년", "과정", "grade"], "4학년"),
    email: pickField(row, ["이메일", "email", "메일"]),
    phone: pickField(row, ["연락처", "휴대폰", "전화번호", "phone"]),
    programName: pickField(row, ["이수과정", "교육과정", "트랙", "programName", "program"], "AI부트캠프(첨단산업)"),
    cohort: pickField(row, ["기수", "학기", "이수학기", "cohort"], "2026-2학기"),
    completionStatus: pickField(row, ["수료상태", "이수상태", "상태", "completionStatus", "status"], "이수완료"),
    completedAt: pickField(row, ["수료일자", "이수일", "완료일", "completedAt"]),
    score: Number.isFinite(scoreRaw) ? Math.min(100, Math.max(0, Math.round(scoreRaw))) : 85,
    topcitLevel: pickField(row, ["TOPCIT등급", "TOPCIT", "인증등급", "topcitLevel"], "미응시"),
    milestonePoints: Number.isFinite(milestoneRaw) ? Math.max(0, Math.round(milestoneRaw)) : 0,
    skills,
    projectTitle: pickField(row, ["대표프로젝트", "프로젝트", "캡스톤과제", "projectTitle"]),
    awardHistory: pickField(row, ["수상장학이력", "수상이력", "장학이력", "awardHistory"]),
    careerStatus: pickField(row, ["진로현황", "취업현황", "진로", "careerStatus"], "재학중"),
    companyOrLab: pickField(row, ["소속기업_연구실", "취업기업", "소속기업", "연구실", "companyOrLab"]),
    talentRecommendConsent: parseBool(
      pickField(row, ["인재추천동의", "추천동의", "기업추천동의", "talentRecommendConsent"], "N")
    ),
    memo: pickField(row, ["비고", "메모", "memo"]),
  };
}

export function studentsToCsv(
  students: {
    studentNo: string;
    name: string;
    college: string;
    department: string;
    grade: string;
    email: string;
    phone: string;
    programName: string;
    cohort: string;
    completionStatus: string;
    completedAt: string;
    score: number;
    topcitLevel: string;
    milestonePoints: number;
    skills: string[];
    projectTitle: string;
    awardHistory: string;
    careerStatus: string;
    companyOrLab: string;
    talentRecommendConsent: boolean;
    memo: string;
  }[]
): string {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    STUDENT_SHEET_HEADERS.map(esc).join(","),
    ...students.map((s) =>
      [
        s.studentNo,
        s.name,
        s.college,
        s.department,
        s.grade,
        s.email,
        s.phone,
        s.programName,
        s.cohort,
        s.completionStatus,
        s.completedAt,
        s.score,
        s.topcitLevel,
        s.milestonePoints,
        s.skills.join("; "),
        s.projectTitle,
        s.awardHistory,
        s.careerStatus,
        s.companyOrLab,
        s.talentRecommendConsent ? "Y" : "N",
        s.memo,
      ]
        .map(esc)
        .join(",")
    ),
  ];
  return "\uFEFF" + lines.join("\n");
}

export function generateAppsScriptCode(opts: {
  apiBaseUrl: string;
  webhookSecret: string;
  sheetName: string;
  ownerEmail: string;
}): string {
  const base = opts.apiBaseUrl.replace(/\/+$/, "");
  const sheet = opts.sheetName || "교육이수생_이력DB";
  const secret = opts.webhookSecret || "YOUR_WEBHOOK_SECRET";
  const owner = opts.ownerEmail || "cosy0522jdh@gmail.com";

  return `/**
 * SWEI-On 학생이력관리시스템 ↔ Google Sheets 양방향 동기화 스크립트
 * 관리자 Google ID: ${owner}
 * 설치 방법: 구글 스프레드시트 > 확장 프로그램 > Apps Script 에 붙여넣고 저장 후 새로고침
 */
const SWEI_API_URL = "${base}/api/integrations/google-sheets/webhook";
const SWEI_SECRET = "${secret}";
const SHEET_NAME = "${sheet}";
const ADMIN_EMAIL = "${owner}";

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("SWEI-On 학생이력 연동")
    .addItem("1) 이 시트 → SWEI-On DB 전송 (Push)", "pushSheetToSweiOn")
    .addItem("2) SWEI-On DB → 이 시트 불러오기 (Pull)", "pullSweiOnToSheet")
    .addToUi();
}

function pushSheetToSweiOn() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getActiveSheet();
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    SpreadsheetApp.getUi().alert("전송할 학생 데이터가 없습니다.");
    return;
  }
  const headers = values[0].map(String);
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const obj = {};
    let hasValue = false;
    headers.forEach((h, idx) => {
      const val = values[i][idx] instanceof Date
        ? Utilities.formatDate(values[i][idx], "Asia/Seoul", "yyyy-MM-dd")
        : String(values[i][idx] ?? "").trim();
      if (val) hasValue = true;
      obj[h] = val;
    });
    if (hasValue) rows.push(obj);
  }
  const res = UrlFetchApp.fetch(SWEI_API_URL, {
    method: "post",
    contentType: "application/json",
    headers: { "x-swei-secret": SWEI_SECRET, "x-swei-actor": ADMIN_EMAIL },
    payload: JSON.stringify({ rows, sheetName: sheet.getName(), actorEmail: ADMIN_EMAIL }),
    muteHttpExceptions: true,
  });
  SpreadsheetApp.getUi().alert("SWEI-On 동기화 결과 (" + res.getResponseCode() + "):\\n" + res.getContentText());
}

function pullSweiOnToSheet() {
  const res = UrlFetchApp.fetch(SWEI_API_URL, {
    method: "get",
    headers: { "x-swei-secret": SWEI_SECRET },
    muteHttpExceptions: true,
  });
  const data = JSON.parse(res.getContentText());
  if (!data.headers || !data.rows) {
    SpreadsheetApp.getUi().alert("불러오기 실패: " + res.getContentText());
    return;
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, data.headers.length).setValues([data.headers]);
  if (data.rows.length > 0) {
    sheet.getRange(2, 1, data.rows.length, data.headers.length).setValues(data.rows);
  }
  SpreadsheetApp.getUi().alert("SWEI-On 학생이력 " + data.rows.length + "명 불러오기 완료!");
}

// SWEI-On 관리자 화면에서 [구글 시트로 Push] 시 호출되는 웹앱 엔드포인트
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.secret !== SWEI_SECRET) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: "Unauthorized" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(body.sheetName || SHEET_NAME) || ss.insertSheet(body.sheetName || SHEET_NAME);
    sheet.clearContents();
    sheet.getRange(1, 1, 1, body.headers.length).setValues([body.headers]);
    if (body.rows && body.rows.length > 0) {
      sheet.getRange(2, 1, body.rows.length, body.headers.length).setValues(body.rows);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, count: (body.rows || []).length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
}
