# AeroBuild — 맞춤형 드론 견적 · 호환성 검증 및 조립 주문 플랫폼 (TRACK 01 MVP)

> 2026학년도 2학기 생성형 인공지능 기말고사 TRACK 01 프로젝트

## 1. 프로젝트 개요
**AeroBuild**는 조립 PC 견적 플랫폼(다나와·컴퓨존·PCPartPicker)의 직관적인 부품 선택 UX에 **2D 실시간 SVG 조립 시각화**, **항공공학적 호환성·비행성능 검증**, **국내 항공안전법 자동 판별**, **연구용 베어본(부품 제외) 주문 옵션**을 결합한 맞춤형 드론 커머스 MVP입니다.

- **핵심 구현 파일 구조 (수업 4차시 모듈화 패턴 반영):**
  - `index.html` — 3-Column 대시보드 + 서비스 소개 탭 + 가상 견적서 모달
  - `css/style.css` — 공학 블루프린트 테마 및 반응형 레이아웃
  - `data/parts.js` — 6개 카테고리 21종 대표 부품 JSON 카탈로그 및 프리셋
  - `js/engine.js` — TWR·80% 호버링 비행시간·기구/전기 호환성·국내 법규 자동 판별 엔진
  - `js/svgViewer.js` — Top-View 2D 실시간 조립 SVG 뷰어 (충돌 점멸·프로펠러 회전·자체 슬롯 표시)
  - `js/app.js` — UI 상태 관리 및 이벤트 핸들러

## 2. 로컬 실행 방법
별도 빌드 도구나 서버 설치 없이 실행할 수 있습니다.
1. `index.html`을 브라우저(Chrome 등)로 직접 열거나,
2. 로컬 정적 서버로 실행합니다:
   ```bash
   python -m http.server 8000
   ```
   이후 `http://localhost:8000` 접속

## 3. 외부 공개 링크 배포 가이드 (기말고사 제출용)
기말고사 제출 가이드는 **GitHub Pages, Vercel, Claude Artifacts 등 외부에서 즉시 테스트 가능한 공개 링크**를 요구합니다(외부 DB·API 키 불필요).

### 방법 A: GitHub Pages 배포 (가장 간단, 추천)
1. GitHub에서 새 Public 저장소(예: `aerobuild-mvp`)를 생성합니다.
2. 이 폴더(`aerobuild`)를 저장소에 Push 합니다:
   ```bash
   git remote add origin https://github.com/<본인ID>/aerobuild-mvp.git
   git branch -M main
   git push -u origin main
   ```
3. GitHub 저장소 **Settings → Pages → Source: Deploy from a branch (`main` / `/ (root)`)** 선택 후 Save.
4. 약 1분 뒤 발급되는 `https://<본인ID>.github.io/aerobuild-mvp/` 링크를 결과보고서에 기재합니다.

### 방법 B: Vercel 배포 (수업 6차시 방식)
1. 위 1~2단계로 GitHub에 Push 합니다.
2. [vercel.com](https://vercel.com) 로그인 → **Add New Project** → `aerobuild-mvp` 저장소 Import → **Deploy** (환경변수/빌드 설정 불필요).
3. 발급된 `https://aerobuild-mvp.vercel.app` 주소를 결과보고서에 기재합니다.
