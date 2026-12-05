// 첫 그림 전에 저장된 화면 모드를 <html data-theme> 에 붙입니다(DSN-20261205-01 1.6). CSP script-src 'self' 라 인라인 대신 이 파일을 씁니다.
// 키는 src/content/limits.js THEME_KEY 와 같아야 합니다. "light"·"dark" 밖 값이거나 localStorage 를 못 쓰면 라이트.
(function () {
  var t = "light";
  try { var v = localStorage.getItem("saegyeol-theme-v3"); if (v === "dark" || v === "light") t = v; } catch (e) { /* 저장소 막힘: 라이트 */ }
  document.documentElement.setAttribute("data-theme", t);
})();
