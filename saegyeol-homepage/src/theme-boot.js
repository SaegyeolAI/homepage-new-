// 첫 그림 전에 저장된 화면 모드를 <html data-theme> 에 붙이고 주소창 색(meta theme-color)도 맞춥니다(DSN-20261205-01 1.6). CSP script-src 'self' 라 인라인 대신 이 파일을 씁니다.
// 키는 src/content/limits.js THEME_KEY 와 같아야 합니다. "light"·"dark" 밖 값이거나 localStorage 를 못 쓰면 라이트.
// 아래 주소창 색 자리표시 두 개(라이트·다크)는 빌드(scripts/build.mjs)가 tokens.css --c-theme-color 두 값으로 바꿉니다. 색 원본은 tokens.css 한 곳입니다.
(function () {
  var t = "light";
  try { var v = localStorage.getItem("saegyeol-theme-v3"); if (v === "dark" || v === "light") t = v; } catch (e) { /* 저장소 막힘: 라이트 */ }
  var d = document, m = d.querySelector('meta[name="theme-color"]'); d.documentElement.setAttribute("data-theme", t); if (m) m.setAttribute("content", t === "dark" ? "__THEME_COLOR_DARK__" : "__THEME_COLOR_LIGHT__");
})();
