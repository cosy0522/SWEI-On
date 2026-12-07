import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import {
  buildGoogleSheetCsvUrl,
  extractSpreadsheetId,
  mapRowToStudentInput,
  parseDelimitedTable,
  STUDENT_SHEET_HEADERS,
  validateAppsScriptUrl,
  type ParsedStudentInput,
} from "@/lib/google-sheets";
import { safeJsonArray } from "@/lib/partners-types";

export const dynamic = "force-dynamic";

async function upsertStudentInputs(items: ParsedStudentInput[]) {
  let inserted = 0;
  let updated = 0;
  const now = new Date();

  for (const s of items) {
    const existing = await prisma.studentRecord.findUnique({
      where: { studentNo: s.studentNo },
      select: { id: true },
    });

    const data = {
      name: s.name,
      college: s.college,
      department: s.department,
      grade: s.grade,
      email: s.email,
      phone: s.phone,
      programName: s.programName,
      cohort: s.cohort,
      completionStatus: s.completionStatus,
      completedAt: s.completedAt,
      score: s.score,
      topcitLevel: s.topcitLevel,
      milestonePoints: s.milestonePoints,
      skillsJson: JSON.stringify(s.skills),
      projectTitle: s.projectTitle,
      awardHistory: s.awardHistory,
      careerStatus: s.careerStatus,
      companyOrLab: s.companyOrLab,
      talentRecommendConsent: s.talentRecommendConsent,
      memo: s.memo,
      sheetRowKey: `ROW-${s.studentNo}`,
      syncedAt: now,
    };

    if (existing) {
      await prisma.studentRecord.update({ where: { id: existing.id }, data });
      updated++;
    } else {
      await prisma.studentRecord.create({
        data: { studentNo: s.studentNo, ...data },
      });
      inserted++;
    }
  }

  return { inserted, updated };
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = await req.json();
    const action = String(body.action || "");

    const currentConfig = await prisma.googleSheetsSyncConfig.upsert({
      where: { key: "students" },
      update: {},
      create: {
        key: "students",
        ownerEmail: "cosy0522jdh@gmail.com",
        sheetName: "교육이수생_이력DB",
        webhookSecret: `swei_gs_${crypto.randomBytes(12).toString("hex")}`,
      },
    });

    // 1. Save Google Sheets Config
    if (action === "save_config") {
      const ownerEmail = String(body.ownerEmail || currentConfig.ownerEmail || "cosy0522jdh@gmail.com").trim();
      const spreadsheetUrl = String(body.spreadsheetUrl ?? currentConfig.spreadsheetUrl).trim();
      const sheetName = String(body.sheetName || currentConfig.sheetName || "교육이수생_이력DB").trim();
      const appsScriptWebhookUrl = String(
        body.appsScriptWebhookUrl ?? currentConfig.appsScriptWebhookUrl
      ).trim();

      if (appsScriptWebhookUrl && !validateAppsScriptUrl(appsScriptWebhookUrl)) {
        return NextResponse.json(
          { error: "Apps Script 웹앱 URL은 https://script.google.com/... 형식이어야 합니다." },
          { status: 400 }
        );
      }

      const saved = await prisma.googleSheetsSyncConfig.update({
        where: { key: "students" },
        data: {
          ownerEmail,
          spreadsheetUrl,
          spreadsheetId: extractSpreadsheetId(spreadsheetUrl),
          sheetName,
          appsScriptWebhookUrl,
          autoSyncEnabled: Boolean(body.autoSyncEnabled),
        },
      });

      await recordAuditLog({
        actor: auth.user,
        action: "UPDATE_DRAFT",
        targetType: "GOOGLE_SHEETS_CONFIG",
        targetId: "students",
        summary: `구글 스프레드시트 연동 설정 저장 (관리자: ${ownerEmail}, 시트: ${sheetName})`,
      });

      return NextResponse.json({ ok: true, syncConfig: saved });
    }

    // 2. Rotate Webhook Secret
    if (action === "rotate_secret") {
      const newSecret = `swei_gs_${crypto.randomBytes(12).toString("hex")}`;
      const saved = await prisma.googleSheetsSyncConfig.update({
        where: { key: "students" },
        data: { webhookSecret: newSecret },
      });
      return NextResponse.json({ ok: true, webhookSecret: saved.webhookSecret });
    }

    // 3. Pull from Google Sheets URL directly (CSV export)
    if (action === "pull_sheet") {
      const targetUrl = String(body.spreadsheetUrl || currentConfig.spreadsheetUrl || "").trim();
      const targetSheet = String(body.sheetName || currentConfig.sheetName || "").trim();

      const built = buildGoogleSheetCsvUrl(targetUrl, targetSheet);
      if (!built.ok) {
        return NextResponse.json({ error: built.error }, { status: 400 });
      }

      const res = await fetch(built.url, {
        headers: { "User-Agent": "SWEI-On-Sheets-Sync/1.0" },
        cache: "no-store",
      });

      if (!res.ok) {
        const errMsg = `구글 시트 응답 오류 (HTTP ${res.status}). 시트 공유 설정을 '링크가 있는 모든 사용자 보기 가능' 또는 '웹에 게시(CSV)'로 확인하세요.`;
        await prisma.googleSheetsSyncConfig.update({
          where: { key: "students" },
          data: { lastSyncAt: new Date(), lastSyncStatus: "ERROR", lastSyncSummary: errMsg },
        });
        await prisma.syncHistoryLog.create({
          data: {
            direction: "PULL_FROM_SHEET",
            status: "ERROR",
            summary: errMsg,
            actorEmail: auth.user.email,
          },
        });
        return NextResponse.json({ error: errMsg }, { status: 502 });
      }

      const text = await res.text();
      if (text.trim().startsWith("<!DOCTYPE") || text.trim().startsWith("<html")) {
        const errMsg =
          "구글 로그인 페이지가 반환되었습니다. 구글 시트를 [공유 > 링크가 있는 모든 사용자(뷰어)]로 설정하거나 Apps Script 웹훅 방식을 사용해주세요.";
        await prisma.googleSheetsSyncConfig.update({
          where: { key: "students" },
          data: { lastSyncAt: new Date(), lastSyncStatus: "ERROR", lastSyncSummary: errMsg },
        });
        return NextResponse.json({ error: errMsg }, { status: 403 });
      }

      const rawRows = parseDelimitedTable(text);
      const mapped = rawRows.map(mapRowToStudentInput).filter(Boolean) as ParsedStudentInput[];
      const skipped = rawRows.length - mapped.length;

      if (mapped.length === 0) {
        return NextResponse.json(
          { error: "유효한 학생 행을 찾지 못했습니다. 첫 행에 '학번', '성명' 헤더가 포함되어 있는지 확인하세요." },
          { status: 400 }
        );
      }

      const { inserted, updated } = await upsertStudentInputs(mapped);
      const summary = `구글 시트 가져오기 완료: 신규 ${inserted}명 · 갱신 ${updated}명 (건너뜀 ${skipped}건)`;

      await prisma.googleSheetsSyncConfig.update({
        where: { key: "students" },
        data: {
          spreadsheetUrl: targetUrl,
          spreadsheetId: built.spreadsheetId,
          sheetName: targetSheet || currentConfig.sheetName,
          lastSyncAt: new Date(),
          lastSyncStatus: "SUCCESS",
          lastSyncSummary: summary,
        },
      });

      await prisma.syncHistoryLog.create({
        data: {
          direction: "PULL_FROM_SHEET",
          status: "SUCCESS",
          insertedCount: inserted,
          updatedCount: updated,
          skippedCount: skipped,
          summary,
          actorEmail: auth.user.email,
        },
      });

      await recordAuditLog({
        actor: auth.user,
        action: "CREATE",
        targetType: "GOOGLE_SHEETS_SYNC",
        targetId: built.spreadsheetId || "sheet",
        summary,
      });

      return NextResponse.json({ ok: true, inserted, updated, skipped, summary });
    }

    // 4. Push SWEI-On DB -> Google Sheets via Apps Script Web App URL
    if (action === "push_sheet") {
      const gasUrl = String(body.appsScriptWebhookUrl || currentConfig.appsScriptWebhookUrl || "").trim();
      if (!gasUrl || !validateAppsScriptUrl(gasUrl)) {
        return NextResponse.json(
          { error: "유효한 Google Apps Script 웹앱 URL(https://script.google.com/...)을 먼저 등록해주세요." },
          { status: 400 }
        );
      }

      const students = await prisma.studentRecord.findMany({
        orderBy: [{ cohort: "desc" }, { studentNo: "asc" }],
      });

      const rows = students.map((s) => [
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
        safeJsonArray(s.skillsJson).join("; "),
        s.projectTitle,
        s.awardHistory,
        s.careerStatus,
        s.companyOrLab,
        s.talentRecommendConsent ? "Y" : "N",
        s.memo,
      ]);

      const pushRes = await fetch(gasUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: currentConfig.webhookSecret,
          sheetName: currentConfig.sheetName,
          headers: Array.from(STUDENT_SHEET_HEADERS),
          rows,
        }),
      });

      const respText = await pushRes.text();
      if (!pushRes.ok) {
        const errMsg = `Apps Script Push 실패 (HTTP ${pushRes.status}): ${respText.slice(0, 140)}`;
        await prisma.syncHistoryLog.create({
          data: {
            direction: "PUSH_TO_SHEET",
            status: "ERROR",
            summary: errMsg,
            actorEmail: auth.user.email,
          },
        });
        return NextResponse.json({ error: errMsg }, { status: 502 });
      }

      const summary = `구글 스프레드시트로 학생이력 ${rows.length}명 내보내기(Push) 완료`;
      await prisma.googleSheetsSyncConfig.update({
        where: { key: "students" },
        data: { lastSyncAt: new Date(), lastSyncStatus: "SUCCESS", lastSyncSummary: summary },
      });
      await prisma.syncHistoryLog.create({
        data: {
          direction: "PUSH_TO_SHEET",
          status: "SUCCESS",
          updatedCount: rows.length,
          summary,
          actorEmail: auth.user.email,
        },
      });

      return NextResponse.json({ ok: true, count: rows.length, summary });
    }

    // 5. Paste CSV / Google Sheets TSV Import
    if (action === "import_text") {
      const rawText = String(body.rawText || "");
      const rawRows = parseDelimitedTable(rawText);
      const mapped = rawRows.map(mapRowToStudentInput).filter(Boolean) as ParsedStudentInput[];
      const skipped = rawRows.length - mapped.length;

      if (mapped.length === 0) {
        return NextResponse.json(
          { error: "유효한 학생 데이터가 없습니다. 첫 줄에 '학번', '성명' 헤더를 포함해 붙여넣어주세요." },
          { status: 400 }
        );
      }

      const { inserted, updated } = await upsertStudentInputs(mapped);
      const summary = `시트 복사/CSV 일괄 반영: 신규 ${inserted}명 · 갱신 ${updated}명 (건너뜀 ${skipped}건)`;

      await prisma.googleSheetsSyncConfig.update({
        where: { key: "students" },
        data: { lastSyncAt: new Date(), lastSyncStatus: "SUCCESS", lastSyncSummary: summary },
      });
      await prisma.syncHistoryLog.create({
        data: {
          direction: "CSV_IMPORT",
          status: "SUCCESS",
          insertedCount: inserted,
          updatedCount: updated,
          skippedCount: skipped,
          summary,
          actorEmail: auth.user.email,
        },
      });

      return NextResponse.json({ ok: true, inserted, updated, skipped, summary });
    }

    // 6. Sync consenting graduates -> B2B2C /partners Anonymized TalentProfile Pool
    if (action === "sync_talents") {
      const consenting = await prisma.studentRecord.findMany({
        where: {
          talentRecommendConsent: true,
          completionStatus: { in: ["우수수료", "이수완료"] },
        },
        orderBy: [{ score: "desc" }],
      });

      let synced = 0;
      for (const s of consenting) {
        const codeName = `PNU-STU-${s.studentNo.slice(-5)}`;
        const skills = safeJsonArray(s.skillsJson);
        const desiredRole = skills.some((k) => /RAG|LLM|LangChain|OpenAI/i.test(k))
          ? "생성형 AI / LLM 엔지니어"
          : skills.some((k) => /YOLO|OpenCV|TensorRT|비전/i.test(k))
            ? "컴퓨터비전 / 엣지 AI 엔지니어"
            : skills.some((k) => /Kubernetes|MLOps|Docker|AWS/i.test(k))
              ? "MLOps / AI 백엔드 엔지니어"
              : "AI / 데이터 엔지니어";

        await prisma.talentProfile.upsert({
          where: { codeName },
          update: {
            headline: `${s.projectTitle || `${s.programName} 프로젝트 수행`} (${s.completionStatus})`,
            completedProgram: s.programName,
            major: `${s.department} ${s.grade}`,
            skillsJson: s.skillsJson,
            projectSummary: s.projectTitle || `${s.programName} 실무 프로젝트 이수 (역량점수 ${s.score}점)`,
            awardOrCert: [s.awardHistory, s.topcitLevel !== "미응시" ? `TOPCIT ${s.topcitLevel}` : ""]
              .filter(Boolean)
              .join(" · "),
            availableFrom: s.careerStatus === "취업완료" ? "경력·산학자문 연계" : "협의 후 즉시 가능",
            desiredRole,
            isActive: s.careerStatus !== "취업완료",
          },
          create: {
            codeName,
            headline: `${s.projectTitle || `${s.programName} 프로젝트 수행`} (${s.completionStatus})`,
            completedProgram: s.programName,
            major: `${s.department} ${s.grade}`,
            skillsJson: s.skillsJson,
            projectSummary: s.projectTitle || `${s.programName} 실무 프로젝트 이수 (역량점수 ${s.score}점)`,
            awardOrCert: [s.awardHistory, s.topcitLevel !== "미응시" ? `TOPCIT ${s.topcitLevel}` : ""]
              .filter(Boolean)
              .join(" · "),
            availableFrom: s.careerStatus === "취업완료" ? "경력·산학자문 연계" : "협의 후 즉시 가능",
            desiredRole,
            isActive: s.careerStatus !== "취업완료",
          },
        });
        synced++;
      }

      const summary = `인재추천 동의 이수생 ${synced}명을 B2B2C 인재 풀(/partners)에 익명 코드로 동기화 완료`;
      await recordAuditLog({
        actor: auth.user,
        action: "CREATE",
        targetType: "TALENT_POOL_SYNC",
        targetId: "partners",
        summary,
      });

      return NextResponse.json({ ok: true, synced, summary });
    }

    return NextResponse.json({ error: "지원하지 않는 동기화 작업입니다." }, { status: 400 });
  } catch (err) {
    console.error("[POST /api/admin/students/sync]", err);
    return NextResponse.json({ error: "동기화 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}
