# AeroBuild v3 — AI 요구사항 기반 맞춤형 드론 설계 · 호환성 검증 플랫폼

> 2026학년도 2학기 생성형 인공지능 기말고사 TRACK 01 프로젝트

## 1. 핵심 기능 요약 (v3.0)
1. **Gemini API 기반 AI 요구사항 구체화 (옵션 A 하이브리드):**
   - 부품명을 모르는 입문자도 *"바닷가 바람 부는 곳에서 열화상 달고 점검할 사업용 드론 짜줘"*처럼 글·토글로 입력하면 AI가 기체 구조와 설계 근거를 구체화하고, 공학 엔진이 100% 호환되는 9개 부품을 자동 세팅합니다.
   - Vercel 서버리스 함수(`/api/recommend.js`)로 `GEMINI_API_KEY`를 안전하게 보호하며, 로컬 실행이나 키 미설정 환경에서는 내장 한국어 도메인 파서로 자동 전환됩니다.
2. **가이드 모드 ↔ 전문가 모드:**
   - 기본 `가이드 모드`에서는 현재 기체 구조·모터·전압 범주 내에서 호환되는 부품만 필터링해 보여주며, `전문가 모드`에서는 전체 48종 부품을 열어 비호환 시뮬레이션까지 테스트할 수 있습니다.
3. **다중 기체 구조 & 9모듈 전장 분리:**
   - `True-X 쿼드`, `데드캣(화각 확보)`, `헥사(6모터)`, `동축반전 Y6/X8(후류 손실 -20% 보정)`, `옥타(8모터)` 지원.
   - `ESC(4-in-1 / 개별 × N)`, `파워보드(PDB/PMU·BEC)`, `FC`, `GPS·수신기·텔레메트리`, `임무장비` 9개 카테고리로 분리 검증.
4. **모터-프로펠러 양방향 공력·기구 매칭 + 국내 항공안전법 자동 판별:**
   - 중형 모터 + 소형 3엽 프롭 같은 부적합 조합을 차단하고 유효 추력 페널티를 반영합니다.
   - 250g / 2kg / 7kg / 25kg + 비영리/영리 기준 1~4종 자격증, 기체신고, 의무보험을 자동 판별합니다.

## 2. 폴더 구조
- `index.html`, `css/style.css` — AI 설계 어시스턴트 + 3-Column 대시보드 + 소개 페이지 + 견적서 모달
- `api/recommend.js` — Vercel Serverless Function (Gemini API 호출, 키 미노출)
- `data/parts.js` — 9모듈 48종 부품 카탈로그 및 5개 프리셋
- `js/aiAdvisor.js` — Gemini API 연동 + 내장 한국어 도메인 파서 Fallback
- `js/engine.js` — 공력·기구·전기·법규 검증 엔진
- `js/svgViewer.js` — 다중 기체 구조 2D 실시간 블루프린트 SVG 뷰어
- `js/app.js` — 상태 관리 및 가이드/전문가 모드 UI

## 3. 배포 가이드 (Vercel + Gemini API, 수업 6차시 연계)
1. 본 `aerobuild` 폴더를 GitHub Public 저장소에 Push 합니다 (`.gitignore`가 `.env` 업로드를 차단합니다).
2. [vercel.com](https://vercel.com) 로그인 → **Add New Project** → 저장소 Import.
3. **Environment Variables**에 아래 값을 등록합니다:
   - `GEMINI_API_KEY`: Google AI Studio에서 발급한 Gemini API 키
   - `GEMINI_MODEL`: `gemini-2.5-flash` (선택, 미입력 시 기본값 사용)
4. **Deploy** 클릭 후 발급되는 `https://<프로젝트명>.vercel.app` 주소를 결과보고서에 기재합니다.
   - *참고:* 키를 등록하지 않거나 로컬(`index.html` / `python -m http.server`)에서 열어도 내장 한국어 도메인 파서를 통해 모든 기능이 정상 작동합니다.
