# SWEI-On Technical Reference & Version-Up Blueprint

> **문서 목적**: `SWEI-On`(부산대학교 AI융합교육원 통합 탐색 & CMS 플랫폼)을 v1.0에서 v2.0, v3.0으로 지속 확장·고도화할 때 개발자와 AI 에이전트가 즉시 아키텍처·스키마·API·디자인 토큰·확장 포인트를 파악할 수 있도록 정리한 마스터 레퍼런스 문서입니다.

- **현재 버전**: `v1.0.0` (2026-12-05)
- **프로젝트 루트**: `C:\SWEI-On`
- **브랜드 자산**:
  - 원본 로고: `C:\SWEI-On\AI4AX.png`
  - 웹 최적화 반응형 로고: `public/brand/ai4ax-logo.png` (328×240, 투명 배경, 66KB)
  - 파비콘/앱 아이콘: `public/brand/ai4ax-icon.png` (128×128)
- **벤치마킹·원본 출처**:
  - UI/UX 레퍼런스: `https://hyon.kr/#mine` (분석 자료: `analysis/hyon-analysis-report.md`)
  - 도메인 콘텐츠 원본: `https://swedu.pusan.ac.kr/swedu/index.do` (부산대학교 AI융합교육원)

---

## 1. 아키텍처 & 디렉토리 맵

```text
C:\SWEI-On\
├── AI4AX.png                         # 원본 마스코트 로고 (보존)
├── REFERENCE.md                      # 본 문서 (버전업 마스터 레퍼런스)
├── README.md                         # 설치·실행·운영 배포 가이드
├── ADMIN_MANUAL.md                   # 비개발자용 CMS 관리자 매뉴얼
├── PROMPT_SWEI-On.md                 # 서비스 설계 마스터 프롬프트
├── prisma/
│   ├── schema.prisma                 # SQLite(로컬) ↔ PostgreSQL(운영) 공용 스키마
│   ├── seed.ts                       # 초기 3종 RBAC 계정 + AI융합교육원 도메인 시드
│   └── dev.db                        # 로컬 SQLite DB (Git 무시)
├── public/
│   ├── brand/                        # 웹 최적화 반응형 로고·아이콘
│   └── uploads/                      # CMS 업로드 파일 저장소 (운영 시 S3/Supabase 교체)
├── scripts/
│   └── verify-cms.mjs                # RBAC·초안·승인·롤백·백업 통합 자동 검증 스크립트
└── src/
    ├── lib/
    │   ├── prisma.ts                 # Prisma 싱글톤
    │   ├── cms-types.ts              # Zod 스키마 + 타입 + 단과대/트랙/게시판 상수
    │   ├── default-config.ts         # 기본 테마·메뉴·섹션·QuickMenu·교육사업·기관소개
    │   ├── auth.ts                   # scrypt 해싱 + HttpOnly 세션 + RBAC 미들웨어
    │   ├── audit.ts                  # 변경 감사 로그 기록 헬퍼
    │   ├── matching.ts               # 효온형 맞춤 매칭 스코어링·D-Day·혜택추출·구글캘린더
    │   ├── storage.ts                # 파일 업로드 검증 및 저장소 어댑터
    │   └── public-data.ts            # Live / Preview-Draft 통합 부트스트랩 로더
    ├── components/
    │   ├── public/                   # 일반 사용자 홈페이지 컴포넌트
    │   │   ├── BrandLogo.tsx         # PC·태블릿·스마트폰 반응형 AI4AX + SWEI:ON 로고
    │   │   ├── PublicApp.tsx         # 메인 SPA 오케스트레이터 + 테마 CSS 변수 주입
    │   │   ├── NoticeCard.tsx        # 티켓형 플레이스홀더 + 포스터 카드
    │   │   ├── NoticeDetailModal.tsx # 상세 히어로 + 요약바 + 캘린더 + 관련 공고
    │   │   ├── CalendarPanel.tsx     # 월간 마감 달력 + 학사/교육원 일정 오버레이
    │   │   ├── CommunityPanel.tsx    # 공지·자료실·Q&A·자유·홍보·포토갤러리
    │   │   └── ProgramsAndAbout.tsx  # 교육·사업 4대 영역 + 기관소개 + 의견 제보
    │   ├── analytics/
    │   │   └── AnalyticsWorkspace.tsx# 인터랙티브 워드클라우드·분포차트·직접텍스트 분석기
    │   ├── kms/
    │   │   └── KmsWorkspace.tsx      # 검색 지식정보제공(KMS)·기간별정리·주제별보고서 작성/다운로드
    │   ├── partners/
    │   │   └── PartnersWorkspace.tsx # B2B2C 기업 인턴십·산학협력 제안 & AI 이수생 인재추천 허브
    │   └── admin/                    # CMS 관리자 대시보드 컴포넌트
    │       ├── AdminDashboardApp.tsx # 관리자 레이아웃·사이드바·대시보드 KPI
    │       ├── AdminConfigEditors.tsx# 테마·섹션·메뉴·페이지 에디터 + 워크플로우 바
    │       ├── AdminContentEditors.tsx# 공고(CSV·RSS포함)·배너·게시판 CRUD + 업로드
    │       ├── AdminStudentsPanel.tsx# 교육이수생 학생이력 DB + 구글 스프레드시트 양방향 연동
    │       ├── AdminPartnersPanel.tsx# B2B2C 기업제안 승인·AI인재추천 요청·인재풀 관리
    │       └── AdminGovernancePanels.tsx# 승인함·이력/롤백·백업/복원·RBAC·의견함
    └── app/
        ├── page.tsx                  # 일반 사용자 라이브 홈페이지 (/)
        ├── kms/page.tsx              # 검색 지식정보제공(KMS) · 주제별 보고서 페이지 (/kms)
        ├── partners/page.tsx         # B2B2C 산학협력 제안 · AI 교육 이수생 추천 페이지 (/partners)
        ├── preview/page.tsx          # 관리자 초안 미리보기 (/preview, PC/태블릿/모바일 전환)
        ├── admin/page.tsx            # CMS 관리자 대시보드 (/admin)
        ├── admin/login/page.tsx      # CMS 전용 로그인 (/admin/login)
        └── api/
            ├── public/               # bootstrap, analytics(+학생이력시각화), kms/analyze, partners(+proposals,+recommendations), notices/[id]/engage|original, community, feedback
            ├── integrations/         # google-sheets/webhook (Apps Script 양방향 Push/Pull 웹훅)
            └── admin/                # auth, dashboard, config, workflow, revisions, rollback,
                                      # notices(+import, +sync-rss), banners, community, students(+sync), partners, upload, backup, users, audit, feedback
```

---

## 2. 데이터베이스 ERD 및 CMS 워크플로우 모델

```mermaid
erDiagram
    AdminUser ||--o{ AdminSession : "has"
    AdminUser ||--o{ ConfigRevision : "publishes"
    AdminUser ||--o{ AuditLog : "records"

    SiteConfigState {
        string key PK "main"
        int version "라이브 게시 버전"
        string publishedJson "실제 홈페이지 설정"
        string draftJson "관리자 편집 초안"
        string draftStatus "DRAFT|PENDING_REVIEW|PUBLISHED|REJECTED"
    }

    ConfigRevision {
        string id PK
        int version
        string summary
        string snapshotJson
        datetime createdAt
    }

    Notice {
        string id PK
        string slug UK
        string title
        string programType "SW중심대학|AI부트캠프|산학·가치확산"
        string subcategory
        string endDate
        string workflowStatus "DRAFT|PENDING_REVIEW|PUBLISHED|REJECTED"
        string draftPayloadJson "게시중 수정 시 초안 분리 보관"
    }

    Banner {
        string id PK
        string placement "HERO_PROMO|POPUP|FOOTER"
        string workflowStatus
        string draftPayloadJson
    }

    CommunityPost {
        string id PK
        string boardType "NOTICE|RESOURCES|QNA|FREE|GALLERY|PRESS"
        string answerContent "Q&A 공식 답변"
        string workflowStatus
    }
```

### RBAC 권한 매트릭스 (`src/lib/auth.ts`)
| 기능 영역 | `EDITOR` (편집자) | `APPROVER` (승인자) | `SUPER_ADMIN` (최고관리자) |
| :--- | :---: | :---: | :---: |
| 초안(Draft) 작성·수정 및 파일 업로드 | O | O | O |
| 실시간 미리보기 (`/preview`) | O | O | O |
| 게시 승인 요청 (`SUBMIT`) | O | O | O |
| 게시 승인(`APPROVE`) · 반려(`REJECT`) · 삭제 | X (`403`) | O | O |
| 이전 버전 초안 복원 (`rollback: draft`) | X (`403`) | O | O |
| 이전 버전 즉시 라이브 복원 (`rollback: publish`) | X (`403`) | X (`403`) | O |
| 전체 데이터 JSON 백업/복원 · 관리자 계정/권한 관리 | X (`403`) | X (`403`) | O |

---

## 3. 디자인 토큰 레지스트리 (`src/app/globals.css` & `PublicApp.tsx`)

관리자 페이지 `/admin` → `디자인 · 테마 · 로고`에서 변경한 값은 `SiteConfig.theme`에 저장되고, 클라이언트 부트스트랩 시 `:root` CSS 변수로 동적 바인딩됩니다.

| CSS 변수 | 기본값 | 용도 |
| :--- | :--- | :--- |
| `--bg` | `#EAF2FC` | 페이지 기본 캔버스 (아이스 블루) |
| `--panel` | `#DCE9F8` | 교차 레일·보조 섹션 배경 |
| `--surface` | `#FFFFFF` | 카드·모달·입력창 표면 |
| `--dark-bg` | `#0F2A52` | 맞춤 설정 히어로·상세 히어로·주요 버튼 |
| `--accent` | `#124EAA` | 로고 ON 필·활성 칩·섹션 강조 바 |
| `--spark` | `#F5B942` | `AI4AX.png` 꼬리 불꽃에서 추출한 골드 스파크 강조 |
| `--signal` | `#C4361F` | D-3 이하 마감 임박 경고 배지 |
| `--ink` / `--sub` | `#0F1F3A` / `#4A5A75` | 본문 및 보조 텍스트 |
| `--radius` / `--btn-radius` | `10px` / `6px` | 카드 및 버튼 둥글기 |

### 반응형 로고 브레이크포인트 (`BrandLogo.tsx` + `globals.css`)
- **Desktop (`> 1100px`)**: `AI4AX` 마스코트(`38px`) + `SWEI : [ON ●]` + `| 부산대 AI융합교육원`
- **Tablet (`721px ~ 1100px`)**: 마스코트(`38px`) + `SWEI : [ON ●]` (보조 기관명 숨김으로 탭 공간 확보)
- **Smartphone (`401px ~ 720px`)**: 마스코트(`29px`) + 컴팩트 `SWEI : [ON ●]` (`17px`), 상단 탭 숨김 → 하단 5탭 고정 바 활성화
- **Compact Phone (`<= 400px`)**: 마스코트(`25px`) + 초컴팩트 `SWEI [ON ●]` (`15px`, 콜론 생략)으로 우측 버튼과 충돌 제로 보장

---

## 4. 향후 버전업 로드맵 & 확장 가이드

### v1.1 → 운영 DB 및 클라우드 스토리지 전환 (무중단 마이그레이션)
1. **PostgreSQL / Supabase 전환**:
   - `prisma/schema.prisma`의 `datasource db { provider = "postgresql" }`로 변경
   - `.env`의 `DATABASE_URL`을 PostgreSQL/Supabase 연결 문자열로 설정 후 `npx prisma db push && npm run db:seed`
2. **클라우드 파일 스토리지 교체**:
   - `src/lib/storage.ts`의 `saveUploadedFile()` 내부 구현만 AWS S3 / Cloudflare R2 / Supabase Storage SDK 업로드로 교체하면 모든 관리자 업로드 UI가 코드 수정 없이 그대로 동작합니다.

### v2.0 → 학생 회원화 & 개인화 고도화 (효온 플러스 확장)
- **학생 OAuth 로그인**: NextAuth(Auth.js) 또는 Supabase Auth로 Google/Kakao + `@pusan.ac.kr` 웹메일 인증 추가
- **기기 간 동기화**: 현재 `localStorage` 기반 `swei-on-profile` / `swei-on-saved`를 DB `StudentProfile`, `UserCalendar` 테이블로 승격
- **팀원 모집 게시판**: 해커톤·경진대회(AWS X PNU, AI-X 등) 팀 빌딩·역할 정원·초대 링크 모듈 추가

### v3.0 → 자동 수집 파이프라인 & 알림 자동화
- **공고 자동 크롤러 워커**: `swedu.pusan.ac.kr`, `pusan.ac.kr`, `cse.pusan.ac.kr` 공지를 일 2회 수집하여 `Notice` 테이블에 `workflowStatus = "PENDING_REVIEW"` 초안으로 자동 적재 → 교육원 담당자가 `/admin` 승인함에서 1클릭 검토·게시
- **마감 리마인드 & 뉴스레터**: D-3 / D-1 마감 알림 이메일 또는 카카오 알림톡 스케줄러 연동
- **다국어(영문/중문) CMS 확장**: `SiteConfig`와 `Notice`에 `locale` 컬럼 또는 i18n JSON 필드 확장
