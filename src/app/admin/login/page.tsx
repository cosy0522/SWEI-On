"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ArrowLeft, ShieldCheck } from "lucide-react";

const TEST_ACCOUNTS = [
  { role: "SUPER_ADMIN", label: "지정 최고관리자 (구글시트·학생이력)", email: "cosy0522jdh@gmail.com", pass: "Admin1234!", desc: "전체 권한 · 구글 스프레드시트 학생이력 DB 총괄" },
  { role: "SUPER_ADMIN", label: "최고관리자", email: "admin@swei-on.kr", pass: "Admin1234!", desc: "전체 권한 (승인·복원·백업·계정)" },
  { role: "APPROVER", label: "게시 승인자", email: "approver@swei-on.kr", pass: "Approve1234!", desc: "초안 검토 · 미리보기 · 게시 승인/반려" },
  { role: "EDITOR", label: "콘텐츠 편집자", email: "editor@swei-on.kr", pass: "Editor1234!", desc: "초안 작성 · 수정 · 승인 요청 전용" },
];

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("cosy0522jdh@gmail.com");
  const [password, setPassword] = useState("Admin1234!");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "로그인에 실패했습니다.");
      } else {
        router.push("/admin");
        router.refresh();
      }
    } catch {
      setError("서버와 연결하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(155deg, #0f2a52 0%, #124eaa 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        className="admin-card"
        style={{ width: "100%", maxWidth: 460, padding: "28px 28px 24px" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
          <img
            src="/brand/ai4ax-logo.png"
            alt="SWEI-On 로고"
            style={{ height: 42, width: "auto" }}
          />
          <div>
            <div style={{ fontSize: 19, fontWeight: 800, color: "#0f2a52" }}>
              SWEI-On CMS 관리자
            </div>
            <div style={{ fontSize: 12.5, color: "#4a5a75" }}>
              부산대학교 AI융합교육원 통합 관리 시스템
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <label htmlFor="admin-email" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 5 }}>
              관리자 이메일
            </label>
            <input
              id="admin-email"
              type="email"
              className="field-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="admin-pw" style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 5 }}>
              비밀번호
            </label>
            <input
              id="admin-pw"
              type="password"
              className="field-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error ? (
            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#c4361f" }}>{error}</p>
          ) : null}

          <button type="submit" className="btn-fill btn-accent" disabled={loading}>
            <Lock size={16} />
            {loading ? "인증 중..." : "관리자 로그인"}
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: "1px solid #e2e8f0",
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: "#475569", marginBottom: 8, display: "flex", alignItems: "center", gap: 5 }}>
            <ShieldCheck size={14} color="#124eaa" />
            역할별(RBAC) 빠른 테스트 계정 선택
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {TEST_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.pass);
                }}
                style={{
                  textAlign: "left",
                  padding: "8px 10px",
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  background: email === acc.email ? "#eff6ff" : "#f8fafc",
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0f172a" }}>
                  {acc.label} <span style={{ color: "#124eaa" }}>({acc.role})</span>
                </div>
                <div style={{ fontSize: 11.5, color: "#64748b" }}>
                  {acc.email} · {acc.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 16, textAlign: "center" }}>
          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              fontSize: 13,
              fontWeight: 600,
              color: "#4a5a75",
            }}
          >
            <ArrowLeft size={14} /> 일반 사용자 홈페이지로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}
