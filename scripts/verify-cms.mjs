// Automated end-to-end CMS RBAC, Draft->Preview->Approval->Rollback & Backup verification script
const BASE = process.env.BASE_URL || "http://localhost:3000";

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

class Client {
  constructor(name) {
    this.name = name;
    this.cookie = "";
  }
  async req(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    if (this.cookie) headers["Cookie"] = this.cookie;
    if (opts.body && !(opts.body instanceof FormData) && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    const res = await fetch(`${BASE}${path}`, {
      ...opts,
      headers,
      redirect: "manual",
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      const m = setCookie.match(/swei_admin_session=[^;]+/);
      if (m) this.cookie = m[0];
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, json, text };
  }
}

async function main() {
  console.log(`Running SWEI-On CMS E2E verification against ${BASE}...`);

  const anon = new Client("anon");
  const editor = new Client("editor");
  const approver = new Client("approver");
  const superAdmin = new Client("superAdmin");

  // 1. Public bootstrap works & preview is protected for anonymous
  const pub0 = await anon.req("/api/public/bootstrap");
  assert(pub0.status === 200 && pub0.json.notices.length >= 10, "Public bootstrap loads live notices & config");
  const origSlogan = pub0.json.config.theme.slogan;
  const origVersion = pub0.json.configVersion;

  const anonPreview = await anon.req("/api/public/bootstrap?preview=1");
  assert(anonPreview.status === 401, "Anonymous preview access blocked (401)");

  // 2. Login as EDITOR
  const eLogin = await editor.req("/api/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "editor@swei-on.kr", password: "Editor1234!" }),
  });
  assert(eLogin.status === 200 && eLogin.json.user.role === "EDITOR", "EDITOR login succeeded");

  // 3. EDITOR edits site config draft
  const cfgGet = await editor.req("/api/admin/config");
  assert(cfgGet.status === 200, "EDITOR can fetch current site config");
  const editedDraft = structuredClone(cfgGet.json.draft);
  const testSlogan = "AI4AX 검증 테스트 슬로건 vNext";
  editedDraft.theme.slogan = testSlogan;

  const saveDraft = await editor.req("/api/admin/config", {
    method: "PUT",
    body: JSON.stringify({ draft: editedDraft, summary: "자동 검증 슬로건 변경 초안" }),
  });
  assert(saveDraft.status === 200 && saveDraft.json.draftStatus === "DRAFT", "EDITOR saved config draft");

  // 4. Verify live is unchanged while preview reflects draft
  const pubStillOld = await anon.req("/api/public/bootstrap");
  assert(pubStillOld.json.config.theme.slogan === origSlogan, "Live site stays unchanged while in DRAFT");

  const editorPreview = await editor.req("/api/public/bootstrap?preview=1");
  assert(editorPreview.status === 200 && editorPreview.json.config.theme.slogan === testSlogan, "Preview mode reflects DRAFT changes");

  // 5. RBAC Check: EDITOR cannot approve directly or access backup/users
  const editorTryApprove = await editor.req("/api/admin/config/workflow", {
    method: "POST",
    body: JSON.stringify({ action: "approve", summary: "불법 승인 시도" }),
  });
  assert(editorTryApprove.status === 403, "RBAC enforced: EDITOR blocked from publishing (403)");

  const editorTryBackup = await editor.req("/api/admin/backup");
  assert(editorTryBackup.status === 403, "RBAC enforced: EDITOR blocked from backup export (403)");

  // 6. EDITOR submits for approval
  const submitRes = await editor.req("/api/admin/config/workflow", {
    method: "POST",
    body: JSON.stringify({ action: "submit", summary: "슬로건 변경 검토 요청" }),
  });
  assert(submitRes.status === 200 && submitRes.json.draftStatus === "PENDING_REVIEW", "EDITOR submitted draft to PENDING_REVIEW");

  // 7. APPROVER logs in and approves
  const aLogin = await approver.req("/api/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "approver@swei-on.kr", password: "Approve1234!" }),
  });
  assert(aLogin.status === 200 && aLogin.json.user.role === "APPROVER", "APPROVER login succeeded");

  const approveRes = await approver.req("/api/admin/config/workflow", {
    method: "POST",
    body: JSON.stringify({ action: "approve", summary: "자동 검증 승인 반영" }),
  });
  assert(approveRes.status === 200 && approveRes.json.version === origVersion + 1, "APPROVER published draft to live & bumped revision");

  const pubUpdated = await anon.req("/api/public/bootstrap");
  assert(pubUpdated.json.config.theme.slogan === testSlogan, "Live site now serves approved change");

  // 8. SUPER_ADMIN checks revisions, rolls back to v1, and verifies backup export
  const sLogin = await superAdmin.req("/api/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: "admin@swei-on.kr", password: "Admin1234!" }),
  });
  assert(sLogin.status === 200 && sLogin.json.user.role === "SUPER_ADMIN", "SUPER_ADMIN login succeeded");

  const revs = await superAdmin.req("/api/admin/revisions");
  const v1 = revs.json.revisions.find((r) => r.version === 1);
  assert(Boolean(v1), "Revision v1 snapshot exists in DB");

  const rb = await superAdmin.req(`/api/admin/revisions/${v1.id}/rollback`, {
    method: "POST",
    body: JSON.stringify({ mode: "publish" }),
  });
  assert(rb.status === 200 && rb.json.mode === "published", "SUPER_ADMIN rolled back live site to v1");

  const pubRestored = await anon.req("/api/public/bootstrap");
  assert(pubRestored.json.config.theme.slogan === origSlogan, "Live site restored to original v1 slogan");

  const backupRes = await superAdmin.req("/api/admin/backup");
  assert(backupRes.status === 200 && backupRes.json && backupRes.json.schemaVersion === "1.0", "SUPER_ADMIN JSON backup export verified");

  // 9. Public feedback & Q&A submission
  const fbRes = await anon.req("/api/public/feedback", {
    method: "POST",
    body: JSON.stringify({ kind: "praise", message: "SWEI-On 자동 검증 테스트 피드백입니다." }),
  });
  assert(fbRes.status === 201 && fbRes.json.ok === true, "Public feedback API verified");

  console.log("\nALL CMS E2E CHECKS PASSED!");
}

main().catch((err) => {
  console.error("\nVERIFICATION FAILED:", err);
  process.exit(1);
});
