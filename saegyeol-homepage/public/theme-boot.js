// 첫 그림 전에 저장된 화면 모드를 <html data-theme> 에 붙이고 주소창 색(meta theme-color)도 맞춥니다(DSN-20261205-01 1.6). CSP script-src 'self' 라 인라인 대신 이 파일을 씁니다.
// 키는 src/content/limits.js THEME_KEY 와 같아야 합니다. "light"·"dark" 밖 값이거나 localStorage 를 못 쓰면 라이트.
// 아래 주소창 색 자리표시 두 개(라이트·다크)는 빌드(scripts/build.mjs)가 tokens.css --c-theme-color 두 값으로 바꿉니다. 색 원본은 tokens.css 한 곳입니다.
// 첫 화면 그림 미리 받기 (REV-FE-20261205-03 Q-1, 이미지 이름: yeoul-consent-720.png, yeoul-consent-1080.png, yeoul-consent.png):
// #product 로 처음 열 때만 preload 를 head 에 붙여 그림 요청을 app.js 와 같이 시작합니다. srcset·sizes 자리표시 둘은 빌드가 src/content/shots.js 값으로 바꿉니다.
// 실패해도 조용히 넘어갑니다. 주소창 색 줄 끝에 이어 씁니다.
// 화면 언어 (HP-FE-05 FL-1): 저장값이 정확히 "en" 이면 en, 그 밖(없음, 다른 값, 저장소 막힘)은 ko. <html lang>·data-lang 에 붙입니다. 키는 limits.js LANG_KEY 와 같아야 한다.
// 파일 규칙(theme.spec): 주석 제외 8줄 이내, 빌드 결과 public/theme-boot.js 2,560바이트 이하.
(function () {
  var t = "light";
  try { var v = localStorage.getItem("saegyeol-theme-v3"); if (v === "dark" || v === "light") t = v; } catch (e) { /* 저장소 막힘: 라이트 */ }
  var d = document, m = d.querySelector('meta[name="theme-color"]'); d.documentElement.setAttribute("data-theme", t); if (m) m.setAttribute("content", t === "dark" ? "#081A2E" : "#FFFFFF"); try { if (location.hash === "#product") { var l = d.createElement("link"); l.rel = "preload"; l.as = "image"; l.setAttribute("imagesrcset", "/yeoul-consent-720.png 720w, /yeoul-consent-1080.png 1080w, /yeoul-consent.png 1440w"); l.setAttribute("imagesizes", "(min-width: 784px) 1068px, 100vw"); l.setAttribute("fetchpriority", "high"); d.head.appendChild(l); } } catch (e) { /* 미리 받기 실패: 넘어감 */ }
  var g = "ko"; try { if (localStorage.getItem("saegyeol-lang-v1") === "en") g = "en"; } catch (e) { /* 저장소 막힘: 한국어 */ } d.documentElement.setAttribute("lang", g); d.documentElement.setAttribute("data-lang", g);
})();
