// CSP 한 벌 (명세 ADR-9). vercel.json 헤더, index.html meta(frame-ancestors 제외), server.js helmet 이 이 값과 같아야 합니다.
export const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests";
// meta 에서는 frame-ancestors 가 무시되므로 뺍니다.
export const CSP_META = CSP.split("; ").filter((d) => !d.startsWith("frame-ancestors")).join("; ");
