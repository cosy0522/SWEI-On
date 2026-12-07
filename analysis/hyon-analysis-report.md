# `https://hyon.kr` (효온, HYO:ON) 서비스 구조 및 운영 방식 상세 분석 보고서

> 분석 일시: 2026-12-05  
> 분석 대상: `https://hyon.kr/#mine` 및 정적 페이지(`about.html`, `privacy.html`, `terms.html`)  
> 참고 원본 덤프: [hyon_index.html](file:///C:/SWEI-On/analysis/hyon_index.html), [hyon_about.html](file:///C:/SWEI-On/analysis/hyon_about.html), [hyon_privacy.html](file:///C:/SWEI-On/analysis/hyon_privacy.html)

---

## 1. 서비스 개요 및 핵심 가치

- **서비스명**: 효온 (HYO:ON — *"효온, 부산대의 기회"*)
- **성격**: 부산대학교 재학생 개인이 개발·운영하는 **비공식 교내외 공고 탐색·매칭 플랫폼**
- **해결하려는 문제**: 장학금, 공모전, 취업·현장실습, 비교과·특강 공고가 단과대학·학과·본부·학생지원시스템 등 **140여 개 게시판**에 분산 게시되는 문제를 해결
- **핵심 UX 원칙**:
  1. **무로그인 즉시 탐색(Zero-Friction)**: 회원가입 없이 단과대학·학과·학년·관심분야만 선택하면 즉시 맞춤형 공고 필터링(`localStorage` 저장)
  2. **점진적 회원 기능(Progressive Auth)**: 로그인(Google/Kakao OAuth) 시 희망 직무 매칭, 내 일정(지원상태/메모) 기기 동기화, 팀원 모집, 홍보 게시판 신청 기능 해제
  3. **원문 연결 및 저작권 안전 설계**: 포스터 이미지·원문 파일을 자체 서버에 복제하지 않고 원문 URL 핫링크(`referrerpolicy="no-referrer"`) 및 원문 링크 연결만 제공 (단, 이용자가 직접 올리는 홍보 게시판 포스터만 Supabase Storage에 리사이징 업로드)

---

## 2. 전체 시스템 아키텍처 (Serverless Static + BaaS)

효온은 **별도 백엔드 서버(Express/Spring/Django 등) 없이** 정적 호스팅 + Supabase(PostgreSQL + Auth + Storage + RPC) + 오프라인 수집 파이프라인으로 구성된 **초경량·저비용 서버리스 아키텍처**입니다.

```mermaid
flowchart LR
    subgraph Pipeline["1. 수집·정제 파이프라인 (배치/수동·자동)"]
        S1["140여 개 교내외 게시판<br/>(pusan.ac.kr, 학과, job 등)"] --> C1["크롤링·정제·중복통합<br/>(Google Sheets / 스크립트)"]
        C1 -->|"동기화 (last_sync)"| SB_DB
        C1 -->|"스냅샷 주입 빌드"| GH
    end

    subgraph Hosting["2. 프론트엔드 (GitHub Pages)"]
        GH["단일 SPA HTML (index.html ~627KB)<br/>+ 정적 문서 (about/terms/privacy)<br/>+ 주간 카드뉴스 (/weekly/YYYY-MM-DD/*.webp)"]
    end

    subgraph Backend["3. Supabase BaaS (프랑스 파리 리전)"]
        SB_DB[("PostgreSQL + RLS<br/>notices, profiles, teams,<br/>promo_posts, events 등")]
        SB_RPC["PostgreSQL RPC 함수<br/>(인기 집계, 팀 매칭/초대,<br/>연락처 권한 제어 등)"]
        SB_AUTH["Supabase Auth (PKCE)<br/>Google / Kakao OAuth"]
        SB_ST["Supabase Storage<br/>(promo-posters 버킷)"]
    end

    USER["사용자 브라우저<br/>(Desktop / Mobile)"] -->|"정적 로드"| GH
    USER -->|"REST / RPC / Auth / Storage"| Backend
    USER <-->|"프로필·저장·관심·필터 캐시"| LS["localStorage / sessionStorage"]
```

### 기술 스택 특징
| 계층 | 구성 요소 | 상세 설명 |
| :--- | :--- | :--- |
| **호스팅 / CDN** | GitHub Pages + Fastly | `Server: GitHub.com`, `Cache-Control: max-age=600`, 커스텀 도메인 `hyon.kr` |
| **프론트엔드** | **Zero-Build Vanilla HTML/CSS/JS** | React/Vue 등 프레임워크 없이 단일 `index.html`(약 7,308줄)에 CSS + HTML + 모듈형 IIFE `<script>` 블록 + `@supabase/supabase-js` UMD 번들 내장 |
| **라우팅** | Hash-based SPA (`#mine`, `#all`, `#<notice_id>` 등) | 별도 서버 리라이트 규칙 불필요, GitHub Pages와 완벽 호환 |
| **데이터베이스** | Supabase PostgreSQL + RLS | Publishable Key(`sb_publishable_...`)만 클라이언트에 노출하고, 모든 읽기/쓰기 권한을 **Row-Level Security(RLS)** 및 **SECURITY DEFINER RPC**로 통제 |
| **인증** | Supabase Auth (PKCE OAuth) | Google, Kakao 로그인 (`storageKey: 'hyoon-sb-auth'`). 학교 웹메일(`@pusan.ac.kr`) 6자리 인증 코드 모듈은 구현되어 있으나 현재 Feature Flag(`pnu: false`)로 비활성화 |
| **스토리지** | Supabase Storage | `promo-posters` 버킷 (클라이언트 Canvas로 1280px / 900KB 이하 JPEG 리사이징 후 `<user_id>/<uuid>.jpg` 업로드, 인당 10장 제한) |

---

## 3. 데이터 운영 방식 (하이브리드 캐시 & 스키마)

### 3-1. 하이브리드 데이터 로딩 전략 (`loadNotices`)
`index.html` 빌드 시점에 최신 공고 배열(`const snapshot = [...]`, 분석 시점 79건)과 생성 시각(`SNAPSHOT_AT`)을 HTML 안에 직접 내장합니다.
1. 페이지 접속 시 현재 시각과 `SNAPSHOT_AT`의 차이가 **`SNAPSHOT_STALE_HOURS`(6시간) 이하**이면 Supabase에 쿼리하지 않고 **내장 스냅샷으로 0ms 즉시 렌더링**합니다(API 호출 절감 및 초기 로딩 속도 극대화).
2. 6시간이 지났거나 URL에 `?live=1`이 붙어 있으면 Supabase REST API를 호출합니다:
   - `GET /rest/v1/notices?select=...&order=sort_order.asc&limit=1000`
   - `GET /rest/v1/site_meta?select=updated_at&key=eq.last_sync`
3. 네트워크 실패 시 자동으로 내장 스냅샷으로 Graceful Fallback("저장된 자료 표시 중")합니다.

### 3-2. 공고 데이터 스키마 (22개 컬럼)
공고 1건은 Google Sheets(또는 DB)의 22개 필드로 정규화되어 있습니다 (`COLS`):

| 순번 | 컬럼명 | 설명 |
| :---: | :--- | :--- |
| 0 | `posted_on` | 게시일 (`YYYY-MM-DD`) |
| 1 | `title` | 공고명 |
| 2 | `category` | 세부 태그 (예: `교육·AI`, `공모전`, `장학금`) |
| 3 | `org` | 주관·게시 기관 |
| 4 | `target` | 대상 원문 요약 |
| 5 | `apply_period` | 접수/신청 기간 텍스트 |
| 6 | `schedule` | 진행 일정·장소 |
| 7 | `scale` | 모집 규모·인원 |
| 8 | `benefit` | 상금·장학금·혜택 요약 |
| 9 | `how_to_apply` | 신청 방법 |
| 10 | `status` | 접수 상태 (`접수중`, `모집 중`, `접수예정`, `기한 확인 필요`) |
| 11 | `url` | 원문 링크 (대표 URL) |
| 12 | `memo` (`status_memo`) | 운영자 보충 메모 / 중복 미러 링크 기록 |
| 13 | `end_date` | 정규화된 마감일 (`YYYY-MM-DD`, 마감 자동 숨김 및 D-Day 계산 기준) |
| 14 | `poster_urls` | 포스터 이미지 URL 목록 (공백/줄바꿈/`|` 구분) |
| 15 | `colleges` | 대상 단과대학 (`전체` 또는 콤마 구분 목록) |
| 16 | `depts` | 대상 학과·전공 (`전체` 또는 콤마 구분 목록) |
| 17 | `grades` | 대상 학년 (`전체` 또는 `1학년`, `3학년` 등) |
| 18 | `course` | 과정 (`전체`, `학부`, `대학원`) |
| 19 | `subcategory` | 10대 표준 분류 (`장학·지원금`, `공모전·경진대회`, `취업·채용·현장실습`, `교육·특강·프로그램`, `봉사·사회공헌`, `창업`, `국제교류·해외`, `대외활동·행사`, `대학원·연구`, `기타`) |
| 20 | `source_id` | 수집 출처 게시판 ID (예: `pnu_main`, `job`, `cse`, `history`, `bce`) |
| 21 | `row_key` | 공고 고유 식별 키 (없으면 `url` 사용, 통계·관심·일정·팀원모집 연동 키) |

---

## 4. 핵심 기능 및 알고리즘 상세

### 4-1. 화면(탭) 구성 (총 8~9개 뷰)
상단 헤더(데스크톱) 및 하단 탭바 + 더보기 바텀시트(모바일 `<=720px`)로 구성됩니다:

1. **`#mine` (내게 맞는 — 홈)**
   - **맞춤 설정 Hero 패널(네이비 다크 서피스)**: 과정(학부/대학원), 단과대학(22개), 학과·전공(단과대 연동), 학년, 관심 분야(9개 멀티 칩). 설정 완료 시 요약 대시보드 카드(지원 가능/내 소속 맞춤/오늘 마감/이번 주 마감 카운트) + **TOP3 공모전 카드**로 접힘.
   - **인스타그램 카드뉴스 배너** (7일 숨기기 지원)
   - **주최 필터 세그먼트** (`전체` / `교내` / `교외` — 카운트 실시간 표시)
   - **가로 스크롤 레일(Carousel) 섹션들**:
     - `부산대 이번 주 인기` (Supabase `weekly_popular` RPC: 최근 7일 열람·저장·원문 이동 기준)
     - `희망 직무 맞춤` (로그인 회원 온보딩 직무 키워드 매칭)
     - `인스타에 올라온 공고` (`INSTA_POSTS` 게시 후 7일간 노출)
     - `내 추천 공고` (소속·학년 맞춤 점수 2점 이상)
     - `내 관심 분야 공고`
     - `인기 TOP5` (최근 7일 익명 관심순, `popular_notice_top` RPC)
     - `마감 임박` (7일 이내)
     - `누구나 지원할 수 있는 공고` / `조건 확인이 필요한 공고`
     - 상위 4개 하위분류별 레일
2. **`#all` (전체 공고)**
   - 실시간 다중 키워드 검색(제목·기관·대상·혜택·분류), 정렬(마감 임박순/최신 게시순)
   - 주최 구분(`전체/교내/교외`) + 하위분류 칩 + **상세 필터 바텀시트**(마감일 범위, 학년, 과정, 혜택 6종 정규식 추출, 포스터 유무 — `localStorage` 기억)
3. **`#calendar` (마감 달력)**
   - `저장한 공고` vs `전체 공고` 토글, ±12개월 이동, 키보드 화살표 탐색 지원
   - **교내 공식 학사일정(`PNU_ACAD`)** 오버레이 통합 표시(기말고사, 계절수업 수강신청 등)
   - 선택한 날짜 마감 목록 + 해당 월 전체 마감 목록 + 월간 학사일정
4. **`#weekly` (효온 주간)**
   - 주간 단위 학교 주요 변경사항을 **카드뉴스(1080×1350 `.webp` 슬라이드)** + **텍스트 요약·출처 링크**로 제공
5. **`#promo` (홍보 · 게시판)**
   - 동아리·학회·소모임·학생회 행사 홍보 공간
   - 로그인 회원이 홍보 신청(포스터 이미지 리사이징 업로드 포함) → 관리자 승인(`state='published'`) 후 전체 공개, 조회수/클릭수(`promo_hit`) 집계
6. **`#teams` (팀원 모집 — `NEW` 배지)**
   - 공모전·경진대회용 팀 빌딩 시스템 (동시 모집 최대 3팀, 역할별 정원 관리)
   - **2가지 매칭 흐름**: (1) 팀 모집 글 작성 → 지원서 접수/승인, (2) "팀 구해요" 프로필 등록 → 팀장이 초대 또는 **초대 코드 링크(`#join-...`)**로 즉시 합류
   - **프라이버시 보호 설계**: 팀장의 닉네임·학과 및 연락처(오픈채팅 등)는 **합류가 확정된 팀원에게만** 서버 RPC(`team_contact`)를 통해 노출. 전화번호 정규식 노출 경고 포함.
7. **`#saved` (저장한 공고)**
   - 비로그인 상태에서도 `localStorage('moa-saved', 최대 200건)`에 스냅샷 저장(원본 공고가 종료되어 삭제되어도 제목·마감일·원문 링크 유지)
8. **`#feedback` (의견 보내기)**
   - 6개 유형(정보 오류, 빠진 공고, 기능 제안, 버그, 칭찬, 기타/기관 삭제·정정 요청)
   - 공고 상세 페이지에서 "정보가 틀렸나요?" 클릭 시 공고명 자동 연결
   - 스팸 방지: Honeypot 숨김 필드(`#fb-hp`) + 30초 쿨다운(`moa-fb-at`)
9. **`#me` (마이페이지 — 로그인 시)**
   - **내 일정(`user_calendar`)**: 공고별 지원 상태(`interest` 등), 리마인드 일수, 메모(120자) Supabase 동기화
   - **내 팀 / 지원·초대 관리**, **프로필·희망 직무·동의 설정**, **계정 즉시 탈퇴(`delete_my_account` RPC)**
   - (준비 중: 포트폴리오 `portfolio_items` — Feature Flag `portfolio: false`)
10. **`#<notice_id>` (공고 상세 뷰)**
    - 다크 네이비 히어로(D-Day, 마감일, 원문 보기, 저장, 관심, 공유, 포스터 원본)
    - 상단 요약 바(주최·마감·시상/혜택 자동 정규식 추출 칩) + 문의처 안내
    - 정보 그리드(빈 항목 자동 축약) + **구글 캘린더 원클릭 추가** + **관련 공고 4건 추천** + 오류 제보 버튼

### 4-2. 핵심 도메인 알고리즘 3가지

1. **교내/교외 주최 자동 판별 엔진 (`classifyOrigin`, `ORIGIN_RULES` v1.3.0)**
   - 10단계 우선순위 규칙(`R01 → R02 → ... → R09 → R99`)과 신뢰도(`높음/중간/낮음`)로 판별
   - 교내 조직 사전(180여 개 단과대/학과/센터) + 외부 기관 사전 + 외부 접미사(`재단/협회/학회/은행/㈜` 등) + 채용 키워드 + 총장상 예외 규칙 결합
   - 신뢰도가 `낮음`이면 "교내 추정"/"교외 추정" 배지를 달고 검토 큐로 분류
2. **맞춤형 스코어링 매칭 (`match(notice, profile)`)**
   - 부적합 공고 즉시 배제(과정 불일치, 학과/단과대 불일치, 대학원생에게 학년 제한 공고 제외)
   - **구체성 가중치 점수**: 학과 지정(`+6`) > 단과대학 지정(`+4`) > 학년 지정(`+2`) > 과정 지정(`+1`) > 전체 대상(`0`)
   - 정렬 우선순위: `매칭 점수(내림차순) → 관심 분야 일치 여부 → 마감일 임박순 → 최신 게시순`
   - 추가 직무 매칭(`jobScore`): 22개 희망 직무별 키워드 사전으로 제목 가중치(`+2`) 포함 스코어링
3. **포스터 없는 공고를 위한 티켓형 플레이스홀더 UI (`phHtml`)**
   - 대학 공지 상당수가 포스터 이미지가 없는 텍스트 공지라는 현실을 해결하기 위해, 카테고리별 8가지 딥톤(`--tone-0`~`--tone-7`) 배경의 **티켓 형태 자동 생성 썸네일**(분류·기관·대상/혜택/기간 요약·마감일)을 기본 렌더링하고, 실제 포스터 이미지가 로드되면 그 위를 덮음(`onerror="this.remove()"`로 깨진 이미지 자연 폴백).

---

## 5. 데이터베이스(Supabase) 구조 요약

프론트엔드 코드 분석을 통해 확인된 Supabase 객체 전체 목록입니다.

- **테이블 / 뷰 (16개)**:
  - 공고·메타: `notices`, `site_meta`
  - 통계·피드백: `events`, `feedback`
  - 회원·동의·개인화: `profiles`, `consents`, `consent_now`(뷰), `user_calendar`, `portfolio_items`, `member_cards`(공개 프로필 뷰)
  - 팀원 모집: `teams`, `team_applications`, `team_invites`, `team_seekers`, `reports`
  - 홍보 게시판: `promo_posts`
- **RPC 함수 (18개)**:
  - 인기·관심: `set_notice_interest`, `popular_notice_top`, `popular_viewed_notices`, `weekly_popular`
  - 계정: `delete_my_account`
  - 팀원 모집(권한 검증·원자적 정원 처리): `apply_team`, `withdraw_application`, `leave_team`, `decide_application`, `invite_member`, `cancel_invite`, `answer_invite`, `join_team_by_code`, `team_by_code`, `team_invite_code`, `team_contact`
  - 홍보: `my_promo_requests`, `promo_hit`
- **Storage 버킷 (1개)**: `promo-posters`

---

## 6. 프라이버시 친화적 이벤트 분석 (Analytics)

- **쿠키·GA 미사용**: 자체 경량 `track()` 함수로 Supabase `events` 테이블에 `fetch(..., { keepalive: true })` 전송
- **익명 식별**: 브라우저 랜덤 UUID(`moa-vid`, `moa-sid`)만 사용, IP/이름 미저장. `Do Not Track` / `GPC` 또는 하단 `[통계 집계 끄기]`로 즉시 옵트아웃 가능
- **수집 이벤트**:
  - `visit` (`src` UTM 대체 파라미터, 외부 `referrer` 도메인)
  - `tab`, `search` (소속·학년 조건), `filter`, `search_zero` (검색 결과 0건 키워드 — 콘텐츠 갭 파악용!)
  - `impression` (`IntersectionObserver` 60% 노출 시 15건 배치 전송 — 리스트별·위치별 CTR 계산 가능)
  - `list_click` (리스트 ID + 클릭 순위 `pos`), `notice` (상세 열람), `dwell` (상세 체류시간 2~1800초)
  - `outbound` (원문 클릭 / 휠클릭 `auxclick` / 인스타 클릭), `save`/`unsave`, `share`, `calendar_add`, `end` (세션 총 활성 시간 60초 하트비트)

---

## 7. 디자인 시스템 및 반응형·접근성 전략

- **컬러 팔레트**:
  - 페이지 배경 `#EAF2FC` (아이스 블루), 패널 `#DCE9F8`, 카드 표면 `#FFFFFF`
  - 핵심 다크 네이비 `#0F2A52`, 포인트 블루 `#124EAA`, 마감 경고 시그널 `#C4361F`
  - 텍스트 `#0F1F3A` / 보조 `#4A5A75`, 보더 `#C5D6EC`
- **타이포그래피**: `Pretendard Variable` 우선 + `tabular-nums`(숫자 정렬) + `word-break: keep-all`(한글 단어 깨짐 방지)
- **접근성(a11y)**:
  - 모든 터치 영역 최소 `44px`, `:focus-visible` 고대비 아웃라인, `Skip to content` 링크
  - `role="tablist/tabpanel"`, `aria-selected`, `aria-pressed`, `aria-live="polite"` 스크린리더 알림, `<dialog>` 네이티브 모달, `prefers-reduced-motion` 존중
- **모바일 UX (`<=720px`)**:
  - 하단 고정 5탭 바(`내게 맞는·전체·달력·저장·더보기`) + 더보기 `<dialog>` 바텀시트
  - 첫 방문 시 맞춤 설정 폼을 1줄 CTA로 접어 **공고 리스트가 첫 화면에 바로 보이도록** 최적화

---

## 8. 모방 개발 시 핵심 시사점 (SWEI-On 설계 참고)

1. **초기 운영 부담 최소화 구조**: GitHub Pages(또는 Vercel/Cloudflare Pages) + Supabase 무료/저가 티어 조합으로 트래픽 대비 서버 비용을 거의 0에 가깝게 유지하면서, HTML 내장 스냅샷 캐싱으로 빠른 초기 응답 확보.
2. **단계적 확장 구조(Feature Flags)**: 효온은 `window.HYOON_FLAGS`로 기능을 점진적으로 켜고 끄며 진화함 (`공고 탐색 MVP → 저장/달력/인기통계 → OAuth 로그인/내 일정 → 팀원모집/홍보게시판 → 포트폴리오/학교인증`).
3. **데이터 수집·정규화가 서비스 성패의 핵심**: 프론트엔드 UI보다 **어디서 어떤 주기로 공고를 수집·중복제거·태깅(대상/마감일/교내외/카테고리)할 것인가**가 가장 중요한 운영 파이프라인.
4. **코드 모듈화 개선 포인트**: 효온은 단일 `index.html`에 원본 + 플러스 패치 스크립트(전역 함수 래핑/몽키패칭 방식)를 겹쳐 쌓아 유지보수 복잡도가 커진 상태이므로, 새로 구축하는 `SWEI-On`은 **명확한 컴포넌트/모듈 구조(예: Vite + TypeScript 또는 Next.js/React, 또는 깔끔히 분리된 ES Modules)**로 처음부터 설계하는 것이 훨씬 유리합니다.
