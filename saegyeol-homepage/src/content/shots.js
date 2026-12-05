// 여울 실제 화면 그림 값 한 곳 (REV-FE-20261205-03 F-1). 화면(YeoulPage.jsx, yeoul.jsx)과 빌드(theme-boot.js 미리 받기 자리표시)가 여기서 읽습니다.
// 그림 크기는 public/ 빌드 결과입니다(repo.spec R-IMG-1 이 지킴). 이미지 이름: yeoul-consent-s07.png, yeoul-consent-s07-720.png, yeoul-consent-s07-1080.png, yeoul-report-expert.png, yeoul-report-nonexpert.png
export const S07 = {
  src: "/yeoul-consent-s07.png", // 이미지 이름: yeoul-consent-s07.png (1440×1022, 2배 화면 데스크톱)
  srcset: "/yeoul-consent-s07-720.png 720w, /yeoul-consent-s07-1080.png 1080w, /yeoul-consent-s07.png 1440w", // 이미지 이름: yeoul-consent-s07-720.png, yeoul-consent-s07-1080.png, yeoul-consent-s07.png
  sizes: "(min-width: 784px) 1068px, 100vw", // 1068 = 데스크톱 표시 폭 534 × 2, 디자인 판정 5장 하한, REV-FE-20261205-03
  width: 1440,
  height: 1022,
};
// 보고서 카드 그림 (srcset 없음). 이미지 이름: yeoul-report-expert.png, yeoul-report-nonexpert.png
export const REPORT_SHOTS = {
  "yeoul-report-expert.png": { src: "/yeoul-report-expert.png", width: 1440, height: 880 }, // 이미지 이름: yeoul-report-expert.png
  "yeoul-report-nonexpert.png": { src: "/yeoul-report-nonexpert.png", width: 1440, height: 1825 }, // 이미지 이름: yeoul-report-nonexpert.png
};
