# SWEI-On · 부산대학교 AI융합교육원 통합 탐색 & CMS 플랫폼

`https://hyon.kr/#mine`(효온)의 탐색 UX·디자인 시스템을 벤치마킹하여 **부산대학교 AI융합교육원(`swedu.pusan.ac.kr`)**의 공고·교육·부트캠프·산학협력·커뮤니티 콘텐츠를 재구성하고, 비개발자도 직접 운영할 수 있는 **CMS 관리자 대시보드(`/admin`)**를 통합한 풀스택 웹 애플리케이션입니다.

## 주요 기능

### 1. 일반 사용자 홈페이지 (`/`)
- **반응형 `AI4AX` + `SWEI : [ON ●]` 로고**: 데스크톱, 태블릿, 스마트폰(`<=720px`, `<=400px`) 해상도에 맞춰 자동 크기 조절
- **내게 맞는 공고 (`#mine`)**: 과정·단과대·학과·학년·AI/SW 트랙 맞춤 설정 → 요약 대시보드 + TOP3 추천 프로그램 + 가로 스크롤 레일 + Quick Menu 8종 + News & Photo Gallery
- **전체 탐색 (`#all`)**: 실시간 다중 키워드 검색, 정렬(마감임박/최신/인기), 사업 구분, 하위분류 칩, 상세 필터 모달
- **마감 달력 (`#calendar`)**: 월간 마감 달력 + 부산대·교육원 학사일정 오버레이 + 저장 공고 필터
- **교육·사업 (`#programs`)**: AI교육(기본/융합/전공/온라인), AI부트캠프, 산학협력(취업/창업/인턴십), 가치확산 안내
- **커뮤니티 (`#community`)**: 공지사항, 자료실(파일 다운로드), Q&A(질문 작성·공식 답변), 자유게시판, 홍보자료, 포토갤러리
- **저장함 (`#saved`) & 교육원 소개 (`#about`)**: 북마크 관리, 구글 캘린더 원클릭 추가, 오류 제보·의견 보내기

### 2. CMS 관리자 시스템 (`/admin`, `/preview`)
- **인증 & 3단계 RBAC**: `SUPER_ADMIN`(최고관리자), `APPROVER`(승인자), `EDITOR`(편집자)
- **No-Code 편집기**: 색상·글꼴·로고·모서리 반경 테마 에디터, 홈 섹션 표시/순서 편집, 메뉴 관리, 기관 소개·Quick Menu 편집
- **콘텐츠·배너·게시판 관리**: 공고 CRUD + CSV 일괄 등록, 배너·프로모션 관리, 게시판 CRUD + Q&A 공식 답변 + 이미지/첨부파일 업로드
- **미리보기 & 게시 승인 워크플로우**: `DRAFT → PC/태블릿/모바일 미리보기(/preview) → PENDING_REVIEW → PUBLISHED / REJECTED`
- **변경 이력 · 버전 복원 · 데이터 백업**: Audit Log, 스냅샷 원클릭 롤백, 전체 JSON 백업 내보내기 및 트랜잭션 복원

### 3. 검색 지식정보제공(KMS) (`/kms`) & B2B2C 산학협력·인재추천 (`/partners`)
- **검색 지식정보제공 (KMS, `/kms`)**: 다중 키워드 통합 검색, 기간별 타임라인(월별/주별/상태별), 연관 핵심 키워드 워드클라우드, 주제별 클러스터링, 주제별 보고서 작성 및 `.md`/`.doc`/`.csv`/PDF 다운로드
- **B2B2C 산학협력 · AI 이수생 인재추천 (`/partners`)**:
  - **외부 기업(B)**: 인턴십·기업문제해결형 산학협력프로젝트 제안 접수(기업명·소개사이트·주제·필요인원·기간·인건비 지급여부·연락처), 검증된 AI 교육 이수생 익명 인재 풀 탐색 및 맞춤형 인재 추천 요청
  - **AI융합교육원(2B)**: `/admin`의 **[산학협력 · B2B2C 인재추천]** 메뉴에서 기업 제안 승인·학생 공개, 인재 추천 진행 상태 관리, 익명 인재 풀 등록 및 CSV 내보내기
  - **AI 교육 이수생·재학생(2C)**: 승인된 기업 인턴십·산학프로젝트 보드 열람 및 참여 관심 표시

---

## 설치 및 로컬 실행 방법

### 사전 요구사항
- Node.js 20 이상 (권장: Node.js 22+)
- npm 10 이상

### 1단계: 의존성 설치 및 데이터베이스 초기화
```powershell
cd C:\SWEI-On
npm install
npx prisma generate
npx prisma db push
npm run db:seed
```

### 2단계: 개발 서버 실행
```powershell
npm run dev
```
- **일반 사용자 홈페이지**: [http://localhost:3000](http://localhost:3000)
- **B2B2C 산학협력 · AI 인재추천 허브**: [http://localhost:3000/partners](http://localhost:3000/partners)
- **검색 지식정보제공(KMS) · 보고서 스튜디오**: [http://localhost:3000/kms](http://localhost:3000/kms)
- **CMS 관리자 대시보드**: [http://localhost:3000/admin](http://localhost:3000/admin)
- **초안 미리보기 (관리자 로그인 필요)**: [http://localhost:3000/preview](http://localhost:3000/preview)

### 기본 테스트 관리자 계정 (시드 자동 생성)
| 역할 | 이메일 | 비밀번호 | 권한 |
| :--- | :--- | :--- | :--- |
| 최고관리자 (`SUPER_ADMIN`) | `cosy0522jdh@gmail.com` | `Admin1234!` | 지정 최고관리자 · 학생이력 DB 및 구글 스프레드시트 연동 총괄 |
| 최고관리자 (`SUPER_ADMIN`) | `admin@swei-on.kr` | `Admin1234!` | 전체 편집, 게시 승인, 즉시 롤백, 백업/복원, 계정 관리 |
| 게시 승인자 (`APPROVER`) | `approver@swei-on.kr` | `Approve1234!` | 초안 편집, 미리보기, 게시 승인/반려, 초안 복원 |
| 콘텐츠 편집자 (`EDITOR`) | `editor@swei-on.kr` | `Editor1234!` | 초안 작성/수정, 승인 요청 (직접 라이브 게시 불가) |

---

## 운영 배포 가이드

### 1. 환경 변수 설정 (`.env`)
`.env.example`을 참고하여 운영 환경 변수를 설정합니다.
- `SESSION_SECRET`: 32자 이상의 무작위 보안 문자열로 반드시 변경
- `DATABASE_URL`: 운영 환경에서는 PostgreSQL 또는 Supabase 연결 문자열 사용 (`prisma/schema.prisma`의 `provider`를 `"postgresql"`로 전환 후 `npx prisma db push`)

### 2. 프로덕션 빌드 및 실행
```powershell
npm run build
npm run start
```

### 3. Docker / Vercel / 사내 서버 배포
- **Vercel + Supabase**: Git 저장소 연결 후 환경 변수(`DATABASE_URL`, `SESSION_SECRET`) 등록. 파일 업로드는 `REFERENCE.md`의 스토리지 어댑터 가이드에 따라 Supabase Storage/S3로 연결 권장.
- **교내 Linux/Windows 서버**: PM2 또는 systemd로 `npm run start` 프로세스 상시 실행 + Nginx 리버스 프록시(HTTPS) 구성.

---

## 관련 문서
- [ADMIN_MANUAL.md](./ADMIN_MANUAL.md) — 코딩 지식이 없는 운영자를 위한 관리자 사용 설명서
- [REFERENCE.md](./REFERENCE.md) — 향후 버전업을 위한 아키텍처·DB·API·확장 기술 레퍼런스
