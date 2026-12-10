// 보존 목록 시험 (acceptance "보존"): baseline.json(467db06)과 구현본을 같은 추출기(tests/preserve.mjs)로 뽑아 P-id 별로 비교합니다.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { extract } from "./preserve.mjs";
import { save, summary, SITE, EVIDENCE } from "./common.mjs";
import { links } from "../src/content/links.js";

const base = JSON.parse(fs.readFileSync(path.join(EVIDENCE, "baseline.json"), "utf8"));
const impl = await extract({ target: "v2", root: path.join(SITE, "public"), vercel: path.join(SITE, "vercel.json") });
fs.writeFileSync(path.join(EVIDENCE, "results", "preserve-v2.json"), JSON.stringify(impl, null, 1));

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const req = (r) => (r ? { method: r.method, path: r.path, contentType: r.contentType, fields: r.fields.map((f) => f.name), file: r.fields.some((f) => f.file) } : null);
const stripQuery = (u) => u.split("?")[0];
const ext = (data, host) => data.links.filter((l) => l.href.includes(host));
const checks = [];
const add = (id, pass, baseline, implementation, note = "") => checks.push({ id, pass, detail: { baseline, implementation, note } });

// P-01
add("P-01 문의 제출(파일 없음) 요청 모양", eq(req(base.contactNoFile), req(impl.contactNoFile)), req(base.contactNoFile), req(impl.contactNoFile));
add("P-01 문의 제출(파일 있음) 요청 모양", eq(req(base.contactWithFile), req(impl.contactWithFile)), req(base.contactWithFile), req(impl.contactWithFile));
// P-02
add("P-02 60초 안 재제출 0건, 키 기록, 61초 뒤 1건", eq(base.cooldown, impl.cooldown) && impl.cooldown.secondWithin60s === 0 && impl.cooldown.after61s === 1, base.cooldown, impl.cooldown);
// P-03
add("P-03 문의 accept 글자 같음", base.contactAccept === impl.contactAccept, base.contactAccept, impl.contactAccept);
// 대표 결정으로 폐지한 보존 항목(채용, 2026-12-05 18:50): 기준선 값은 baseline 칸에 기록만 하고, 통과 조건은 "없어졌는지"입니다.
const RECRUIT_NOTE = "대표 결정 2026-12-05 18:50: 홈페이지 채용 전부 삭제, 받은 지원서 0건";
add("P-03 채용 accept 폐지 (대표 결정 2026-12-05 18:50): 팀 소개 화면 첨부 칸 0개", impl.recruitFileInputs === 0, base.recruitAccept, { teamFileInputs: impl.recruitFileInputs }, RECRUIT_NOTE);
// 대표 결정으로 바뀐 보존 항목(BE-10, 2026-12-04): 기준선은 4.5MB 경계, 구현본 기대값은 4MB 경계. 기준선 값은 기록만 하고 구현본을 4MB 기대값과 비교합니다.
const FOUR_MB = 4 * 1024 * 1024;
const uploadExpect = { overLimitFileRequests: 0, atLimitIncluded: true, atLimitSize: FOUR_MB };
add("P-03 4MB+1 요청 0, 4MB 포함 (대표 결정 BE-10 으로 4.5MB에서 바뀜)", eq(impl.upload, uploadExpect) && base.upload.overLimitFileRequests === 0 && base.upload.atLimitIncluded, base.upload, impl.upload, "대표 결정 2026-12-04 BE-10: 기대값 4MB");
// P-04, P-09: package.json·lock diff 0. api/*.js 는 대표 결정(2026-12-04)으로 허락된 BE-10(상한 4MB)·BE-26(readFile try) 줄만 바뀜
const pkgDiff = execFileSync("git", ["diff", "467db06", "--", "package.json", "package-lock.json"], { cwd: SITE, encoding: "utf8" });
add("P-04·P-09 package.json, lock diff 0", pkgDiff === "", "", pkgDiff.slice(0, 300));
// HP-BE-29 (대표 결정 2026-12-05 18:50): api/recruit.js 는 폐지(삭제)되어 diff 계산에서 빼고, 아래 "P-04 채용 처리기 폐지" 검사로 삭제를 확인합니다.
const apiDiff = execFileSync("git", ["diff", "-U0", "467db06", "--", "api", ":(exclude)api/recruit.js"], { cwd: SITE, encoding: "utf8" });
const apiFiles = [...apiDiff.matchAll(/^\+\+\+ b\/(.+)$/gm)].map((m) => m[1].replace(/^saegyeol-homepage\//, ""));
const apiChanged = apiDiff.split("\n").filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
const BE_ALLOWED = [
  /^[+-]\/\/ (파일 업로드 크기 제한|이보다 큰 값을|낮게 두어 파일과)/, /^[+-]const FILE_LIMIT = (4\.5|4) \* 1024 \* 1024;$/,
  /^-    const buffer = await fs\.readFile\(uploadedFile\.filepath\);$/, /^\+    \/\/ BE-26: /, /^\+    let buffer;$/, /^\+    try \{$/,
  /^\+      buffer = await fs\.readFile\(uploadedFile\.filepath\);$/, /^\+    \} catch \{$/, /^\+      console\.error\("(문의|채용 지원) 첨부 파일 읽기 오류"\);$/,
  /^\+      return res\.status\(500\)\.json\(\{ error: "메일 전송 중 오류가 발생했습니다\." \}\);$/, /^\+    \}$/,
];
// 대표 결정으로 바뀐 보존 항목(BE-04·HP-BE-27, 2026-12-05): 수신 주소 기본값 contactsaegyeol@ 과 빈 값·잘못된 값 처리,
// catch 로그를 비식별 값으로. 허락 줄은 정규식이 아니라 글자 그대로 맞춥니다(api/_utils.js·contact.js·recruit.js·server.js 공통).
const BE04_27_EXACT = new Set([
  "+",
  "+    console.error(\"문의 전송 오류:\", errorSummary(err)); // BE-27: 비식별 값만",
  "+  DEFAULT_RECIPIENT,",
  "+  console.error(\"요청 처리 오류:\", errorSummary(err)); // BE-27: 비식별 값만",
  "+  console.warn(\"[mail] CONTACT_RECIPIENT 값이 이메일 형식이 아니어서 기본 수신 주소를 씁니다.\");",
  "+  const e = err && typeof err === \"object\" ? err : {};",
  "+  const out = {};",
  "+  const value = String(raw ?? \"\").trim();",
  "+  errorSummary,",
  "+  if (!value) return DEFAULT_RECIPIENT;",
  "+  if (Number.isInteger(e.responseCode)) out.responseCode = e.responseCode;",
  "+  if (RECIPIENT_RE.test(value)) return value;",
  "+  if (typeof e.code === \"string\" && /^[A-Z0-9_]{1,40}$/.test(e.code)) out.code = e.code;",
  "+  if (typeof e.name === \"string\" && /^[A-Za-z]{1,40}$/.test(e.name)) out.name = e.name;",
  "+  resolveRecipient,",
  "+  return DEFAULT_RECIPIENT;",
  "+  return JSON.stringify(out);",
  "+  validateFile, checkOrigin, transporter, errorSummary,",
  "+// BE-04 (대표 결정 2026-12-05), HP-BE-29: 문의 메일 수신 주소(CONTACT_RECIPIENT).", // HP-BE-29 (대표 결정 2026-12-05 18:50)
  "+// BE-04 (대표 결정 2026-12-05): 수신 주소. 비면 기본값, 이메일 형식이 아니면 기본값 + 경고 1줄(값은 남기지 않음).",
  "+// BE-27: catch 로그에는 비식별 값(name, code, responseCode)만. api/_utils.js 의 errorSummary 와 같게 유지할 것.",
  "+// BE-27: catch 에서 오류 객체 전체 대신 비식별 값(name, code, responseCode)만 로그에 남긴다.",
  "+// 비어 있으면 기본값을 쓰고, 이메일 형식이 아니면 기본값을 쓰고 경고 1줄을 남긴다(설정값은 로그에 남기지 않음).",
  "+// 서버 시작은 막지 않는다. api/_utils.js 의 resolveRecipient 와 같게 유지할 것.",
  "+// 서버 시작은 막지 않는다. server.js 의 resolveRecipient 와 같게 유지할 것.",
  "+// 오류 원문·SMTP 응답·주소·스택은 넣지 않는다. server.js 의 errorSummary 와 같게 유지할 것.",
  "+const DEFAULT_RECIPIENT = \"contactsaegyeol@saegyeol.ai.kr\";",
  "+const RECIPIENT = resolveRecipient(process.env.CONTACT_RECIPIENT);",
  "+const RECIPIENT_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$/;",
  "+function errorSummary(err) {",
  "+function resolveRecipient(raw) {",
  "+}",
  "-    console.error(\"문의 전송 오류:\", err);",
  "-    console.error(\"채용 지원 전송 오류:\", err);",
  "-  console.error(\"요청 처리 오류:\", err);",
  "-  validateFile, checkOrigin, transporter,",
  "-const RECIPIENT = process.env.CONTACT_RECIPIENT || \"contact@saegyeol.ai.kr\";",
  // HP-BE-28 (BE 리더 판정 2026-12-05, 대표 지시 "BE 안정화"): api/_ratelimit.js 의 fail-open 로그를 비식별 값으로
  "+const { errorSummary } = require(\"./_utils\");",
  "+    console.error(\"[rate-limit] Upstash 오류, 요청 통과 처리:\", errorSummary(err));",
  "-    console.error(\"[rate-limit] Upstash 오류, 요청 통과 처리:\", err.message);"
]);
// HP-BE-30 (대표 지시 2026-12-05 19:46, 법률 R-4·M-X2): 임시 파일 삭제, 오류 응답 고정 문구
// api/contact.js·server.js 에서 이 작업이 바꾼 + · - 줄을 글자 그대로 담습니다(정규식으로 넓게 허락하지 않음).
const HP_BE_30_EXACT = new Set([
  "+",
  "+        buffer = await fs.readFile(uploadedFile.filepath);",
  "+        console.error(\"문의 첨부 파일 읽기 오류\");",
  "+        content:     buffer,",
  "+        contentType: uploadedFile.mimetype,",
  "+        filename:    sanitizeFilename(uploadedFile.originalFilename || \"attachment\"),",
  "+        return done(500, { error: \"메일 전송 중 오류가 발생했습니다.\" });",
  "+      // BE-26: 임시 파일 읽기 실패도 JSON 오류로 답한다. 로그에는 오류 원문·경로·스택을 넣지 않는다.",
  "+      [fields, files] = await form.parse(req);",
  "+      await transporter.sendMail(mailOptions);",
  "+      console.error(\"문의 전송 오류:\", errorSummary(err)); // BE-27: 비식별 값만",
  "+      const fileError = validateFile(uploadedFile);",
  "+      const tooLarge = err.httpCode === 413; // formidable 크기 초과",
  "+      from:    `\"새결 문의\" <${process.env.SMTP_USER}>`,",
  "+      html: `<p><strong>이름:</strong> ${escapeHtml(name)}</p><p><strong>이메일:</strong> ${escapeHtml(email)}</p><hr/><p>${escapeHtml(message).replace(/\\n/g, \"<br/>\")}</p>`,",
  "+      if (fileError) return done(400, { error: fileError });",
  "+      let buffer;",
  "+      mailOptions.attachments = [{",
  "+      replyTo: safeEmail,",
  "+      return done(200, { ok: true });",
  "+      return done(400, { error: \"문의 내용이 너무 깁니다. (5,000자 이내로 작성하세요.)\" });",
  "+      return done(400, { error: \"문의 내용이 너무 짧습니다.\" });",
  "+      return done(400, { error: \"이름이 너무 깁니다.\" });",
  "+      return done(400, { error: \"이메일 형식이 올바르지 않습니다.\" });",
  "+      return done(400, { error: \"필수 항목이 누락되었습니다.\" });",
  "+      return done(400, { error: tooLarge ? FILE_TOO_LARGE : BAD_REQUEST });",
  "+      return done(500, { error: \"메일 전송 중 오류가 발생했습니다.\" });",
  "+      subject: `[새결 문의] ${safeName}`,",
  "+      text: `이름: ${name}\\n이메일: ${email}\\n\\n${message}`,",
  "+      to:      RECIPIENT,",
  "+      try {",
  "+      }",
  "+      } catch {",
  "+      }];",
  "+    // HP-BE-30 (대표 지시 2026-12-05 19:46, 법률 M-X2): 4xx 응답 error 값은 고정 문구만. 상태 코드는 그대로.",
  "+    // err.message 는 mimeFilter 고정 문구와 비교만 하고, 응답에는 코드에 적힌 글자를 쓴다.",
  "+    await removeTemp(paths);",
  "+    const email   = (fields.email?.[0]   ?? \"\").trim();",
  "+    const error = fixed || (err.status === 413 ? \"요청 크기가 너무 큽니다.\" : err.status === 415 ? \"지원하지 않는 요청 형식입니다.\" : \"요청 형식이 올바르지 않습니다.\");",
  "+    const fixed = [...FIXED_CLIENT_MESSAGES].find((m) => m === err.message);",
  "+    const mailOptions = {",
  "+    const message = (fields.message?.[0] ?? \"\").trim();",
  "+    const name    = (fields.name?.[0]    ?? \"\").trim();",
  "+    const safeEmail = sanitizeHeader(email);",
  "+    const safeName  = sanitizeHeader(name);",
  "+    const uploadedFile = files.file?.[0] ?? null;",
  "+    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(email)) {",
  "+    if (!name || !email || !message) {",
  "+    if (message.length < 4) {",
  "+    if (message.length > MAX_MESSAGE) {",
  "+    if (name.length > MAX_NAME) {",
  "+    if (uploadedFile) {",
  "+    let fields, files;",
  "+    return res.status(err.status).json({ error });",
  "+    return res.status(status).json(body);",
  "+    try {",
  "+    }",
  "+    } catch (err) {",
  "+    };",
  "+  const done = async (status, body) => {",
  "+  const failed = results.find((r) => r.status === \"rejected\" && !(r.reason && r.reason.code === \"ENOENT\"));",
  "+  const list = paths.splice(0);",
  "+  const paths = [];",
  "+  const results = await Promise.allSettled(list.map((p) => fs.unlink(p)));",
  "+  form.on(\"fileBegin\", (_name, file) => paths.push(file.filepath));",
  "+  if (err.status >= 400 && err.status < 500) {",
  "+  if (failed) console.error(\"문의 첨부 임시 파일 삭제 오류:\", errorSummary(failed.reason));",
  "+  }",
  "+  } finally {",
  "+  };",
  "+// HP-BE-30 (대표 지시 2026-12-05 19:46, 법률 M-X2): 파싱 오류 응답은 고정 문구만. 오류 원문은 넣지 않는다.",
  "+// HP-BE-30 (법률 R-4·Q-11): 첨부 임시 파일을 응답 전에 지운다. 두 번 불려도 한 번만 지운다(목록을 비움).",
  "+// HP-BE-30: 오류 처리기가 그대로 응답에 쓸 수 있는 클라이언트 오류 문구(mimeFilter 의 고정 문구 2개).",
  "+// 이미 없는 파일(ENOENT)은 조용히 넘어가고, 그 밖의 실패는 응답을 바꾸지 않고 비식별 로그 1줄만 남긴다.",
  "+async function removeTemp(paths) {",
  "+const BAD_REQUEST = \"요청 형식이 올바르지 않습니다.\";",
  "+const FILE_TOO_LARGE = `파일 크기는 ${Math.floor(FILE_LIMIT / 1024 / 1024 * 10) / 10}MB를 초과할 수 없습니다.`;",
  "+const FIXED_CLIENT_MESSAGES = new Set([\"허용되지 않는 파일 형식입니다.\", \"파일 확장자와 형식이 일치하지 않습니다.\"]);",
  "+}",
  "-      buffer = await fs.readFile(uploadedFile.filepath);",
  "-      console.error(\"문의 첨부 파일 읽기 오류\");",
  "-      content:     buffer,",
  "-      contentType: uploadedFile.mimetype,",
  "-      filename:    sanitizeFilename(uploadedFile.originalFilename || \"attachment\"),",
  "-      return res.status(500).json({ error: \"메일 전송 중 오류가 발생했습니다.\" });",
  "-    // BE-26: 임시 파일 읽기 실패도 JSON 오류로 답한다. 로그에는 오류 원문·경로·스택을 넣지 않는다.",
  "-    [fields, files] = await form.parse(req);",
  "-    await transporter.sendMail(mailOptions);",
  "-    console.error(\"문의 전송 오류:\", errorSummary(err)); // BE-27: 비식별 값만",
  "-    const fileError = validateFile(uploadedFile);",
  "-    from:    `\"새결 문의\" <${process.env.SMTP_USER}>`,",
  "-    html: `<p><strong>이름:</strong> ${escapeHtml(name)}</p><p><strong>이메일:</strong> ${escapeHtml(email)}</p><hr/><p>${escapeHtml(message).replace(/\\n/g, \"<br/>\")}</p>`,",
  "-    if (fileError) return res.status(400).json({ error: fileError });",
  "-    let buffer;",
  "-    mailOptions.attachments = [{",
  "-    replyTo: safeEmail,",
  "-    return res.status(200).json({ ok: true });",
  "-    return res.status(400).json({ error: \"문의 내용이 너무 깁니다. (5,000자 이내로 작성하세요.)\" });",
  "-    return res.status(400).json({ error: \"문의 내용이 너무 짧습니다.\" });",
  "-    return res.status(400).json({ error: \"이름이 너무 깁니다.\" });",
  "-    return res.status(400).json({ error: \"이메일 형식이 올바르지 않습니다.\" });",
  "-    return res.status(400).json({ error: \"필수 항목이 누락되었습니다.\" });",
  "-    return res.status(400).json({ error: err.message || \"파일 파싱 오류가 발생했습니다.\" });",
  "-    return res.status(500).json({ error: \"메일 전송 중 오류가 발생했습니다.\" });",
  "-    subject: `[새결 문의] ${safeName}`,",
  "-    text: `이름: ${name}\\n이메일: ${email}\\n\\n${message}`,",
  "-    to:      RECIPIENT,",
  "-    try {",
  "-    } catch {",
  "-    }];",
  "-  const email   = (fields.email?.[0]   ?? \"\").trim();",
  "-  const mailOptions = {",
  "-  const message = (fields.message?.[0] ?? \"\").trim();",
  "-  const name    = (fields.name?.[0]    ?? \"\").trim();",
  "-  const safeEmail = sanitizeHeader(email);",
  "-  const safeName  = sanitizeHeader(name);",
  "-  const uploadedFile = files.file?.[0] ?? null;",
  "-  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(email)) {",
  "-  if (!name || !email || !message) {",
  "-  if (err.status) return res.status(err.status).json({ error: err.message });",
  "-  if (message.length < 4) {",
  "-  if (message.length > MAX_MESSAGE) {",
  "-  if (name.length > MAX_NAME) {",
  "-  if (uploadedFile) {",
  "-  let fields, files;",
  "-  try {",
  "-  }",
  "-  } catch (err) {",
  "-  };",
]);
const apiBad = apiChanged.filter((l) => !BE_ALLOWED.some((re) => re.test(l)) && !BE04_27_EXACT.has(l) && !HP_BE_30_EXACT.has(l));
add("P-04 api/*.js diff 가 대표 결정 BE-10·BE-26·BE-04·HP-BE-27·HP-BE-28 허락 줄 안에만(_utils·contact·_ratelimit), api/recruit.js 는 폐지 (대표 결정 2026-12-05 18:50)·HP-BE-30", apiFiles.every((f) => ["api/_utils.js", "api/contact.js", "api/_ratelimit.js"].includes(f)) && apiBad.length === 0, "", { files: apiFiles, notAllowed: apiBad }, "대표 결정 2026-12-04 BE-10·BE-26, 2026-12-05 BE-04·HP-BE-27, BE 리더 판정 HP-BE-28");
const recruitStatus = execFileSync("git", ["diff", "--name-status", "467db06", "--", "api/recruit.js"], { cwd: SITE, encoding: "utf8" }).trim().split("\n").filter(Boolean);
add("P-04 채용 처리기 폐지 (대표 결정 2026-12-05 18:50): api/recruit.js 삭제(D)",
  !fs.existsSync(path.join(SITE, "api", "recruit.js")) && recruitStatus.length === 1 && /^D\t(.*\/)?api\/recruit\.js$/.test(recruitStatus[0]),
  "api/recruit.js (467db06)", { exists: fs.existsSync(path.join(SITE, "api", "recruit.js")), nameStatus: recruitStatus }, RECRUIT_NOTE);
// server.js diff 가 helmet CSP 지시어 줄, 대표 결정 BE-10 상한 줄(FILE_LIMIT 와 그 주석), BE-04·HP-BE-27 허락 줄 안에만
const sdiff = execFileSync("git", ["diff", "-U0", "467db06", "--", "server.js"], { cwd: SITE, encoding: "utf8" });
// 들여쓰기 없는 줄(FILE_LIMIT 와 주석)도 보도록 모든 바뀐 줄을 봅니다.
const changed = sdiff.split("\n").filter((l) => /^[+-]/.test(l) && !/^(\+\+\+|---)/.test(l));
const cspKeys = /^(?:[+-])\s+(defaultSrc|scriptSrc|styleSrc|fontSrc|imgSrc|connectSrc|frameSrc|frameAncestors|objectSrc|baseUri|formAction|upgradeInsecureRequests):/;
const be10Server = /^[+-](\/\/ (파일 업로드 크기 제한|프론트엔드\((MAX_UPLOAD_BYTES|src\/content\/limits\.js)\) 및 서버리스 핸들러)|const FILE_LIMIT = (4\.5|4) \* 1024 \* 1024;$)/;
// HP-BE-29 (대표 결정 2026-12-05 18:50): 기준선 server.js 의 POST /api/recruit 블록(표식 줄부터 첫 "});" 줄과 바로 뒤 빈 줄까지)을 지운 줄만 허락합니다.
// 줄 번호를 박지 않고 표식으로 찾고, 못 찾으면 검사 실패. 허락은 "-" 줄에만 씁니다("+" 줄에는 쓰지 않음).
const baseServer = execFileSync("git", ["show", "467db06:./server.js"], { cwd: SITE, encoding: "utf8" }).split("\n");
const recruitStart = baseServer.findIndex((l) => l.startsWith("// POST /api/recruit"));
const recruitEnd = recruitStart < 0 ? -1 : baseServer.findIndex((l, i) => i > recruitStart && /^\}\);$/.test(l) && baseServer.slice(recruitStart, i).some((x) => x.startsWith("app.post(\"/api/recruit\"")));
const RECRUIT_REMOVED = new Set(recruitStart >= 0 && recruitEnd > recruitStart && baseServer[recruitEnd + 1] === "" ? baseServer.slice(recruitStart, recruitEnd + 2).map((l) => "-" + l) : []);
const serverOk = (l) => cspKeys.test(l) || be10Server.test(l) || BE04_27_EXACT.has(l) || (l.startsWith("-") && RECRUIT_REMOVED.has(l)) || HP_BE_30_EXACT.has(l);
add("server.js diff 가 helmet CSP 지시어 줄, BE-10 상한 줄, BE-04·HP-BE-27 허락 줄 안에만, POST /api/recruit 블록 폐지 (대표 결정 2026-12-05 18:50)·HP-BE-30",
  RECRUIT_REMOVED.size > 0 && changed.length > 0 && changed.every(serverOk), { recruitBlockLines: RECRUIT_REMOVED.size, recruitStartLine: recruitStart + 1, recruitEndLine: recruitEnd + 1 }, changed.filter((l) => !serverOk(l)), RECRUIT_NOTE);
// P-05, P-06
const mailtoImpl = impl.links.filter((l) => l.href.startsWith("mailto:") && !l.href.includes("watson"));
const csTexts = Object.values(impl.mailText).flat().filter((m) => !m.startsWith("watson"));
// 대표 결정으로 바뀐 보존 항목(2026-12-05 15:54, DSN-20261205-01 F-8): CS 메일 기대값이 기준선 contact@ 에서 contactsaegyeol@ 로 바뀜.
// 기준선 mailto 는 기록만 하고, 구현본은 새 기대값과 비교합니다. 보호책임자 watson@ 은 범위 밖이라 그대로 뺍니다.
const CS_MAIL_EXPECT = "contactsaegyeol@saegyeol.ai.kr";
add("P-05·P-06 CS 메일 mailto·글자가 모두 links.csMail = contactsaegyeol@ (대표 결정 2026-12-05 15:54 로 contact@ 에서 바뀜), mailto 1개 이상, contact@ 0건",
  links.csMail === CS_MAIL_EXPECT && mailtoImpl.length > 0 && mailtoImpl.every((l) => l.href === `mailto:${CS_MAIL_EXPECT}`) && csTexts.length > 0 && csTexts.every((m) => m === CS_MAIL_EXPECT) && !impl.links.some((l) => l.href === "mailto:contact@saegyeol.ai.kr"),
  base.links.filter((l) => l.href.startsWith("mailto:")).map((l) => l.href), { mailto: [...new Set(mailtoImpl.map((l) => l.href))], texts: [...new Set(csTexts)] });
// P-07a, P-10. 대표 결정으로 바뀐 보존 항목(2026-12-05 15:54, DSN-20261205-01 F-6): P-07b(두 번째 팀원 노션 링크)는 삭제되어 검사에서 뺌.
// 대신 그 링크가 구현본에 0건인지 아래 "P-07b 삭제" 검사로 확인합니다(기준선 baseline.json 의 링크 주소를 읽어 비교).
for (const [id, host] of [["P-07a 황지후 노션", "Hwang-Jihoo"], ["P-10 인스타그램", "instagram.com"]]) {
  const b = ext(base, host), i = ext(impl, host);
  const ok = i.length > 0 && i.every((l) => stripQuery(l.href) === stripQuery(b[0].href) && l.target === "_blank" && /noreferrer/.test(l.rel || ""));
  add(`${id} 주소(쿼리 제외)·새 창·noreferrer`, ok, b.map((l) => [l.href, l.target, l.rel]), i.map((l) => [l.href, l.target, l.rel, l.label]));
}
// 대표 결정으로 바뀐 보존 항목: P-07b 링크(기준선의 app.notion.com 노션 링크)가 구현본에 0건
const removedNotion = base.links.filter((l) => l.href.includes("app.notion.com")).map((l) => stripQuery(l.href));
add("P-07b 삭제 (대표 결정 2026-12-05 15:54): 기준선의 두 번째 팀원 노션 링크가 구현본에 0건", removedNotion.length > 0 && impl.links.every((l) => !removedNotion.includes(stripQuery(l.href))), removedNotion, impl.links.filter((l) => removedNotion.includes(stripQuery(l.href))), "대표 결정 2026-12-05 15:54 F-6");
// P-11
const EXPECT = { home: "home", team: "team", product: "product", pricing: "product", privacy: "privacy", terms: "terms", "feature-shadow": "product", "feature-pii": "product", "feature-report": "product", faq: "faq", contact: "contact", "(none)": "home", zzz: "home" };
const TITLE = { home: "새결 | 보안을 더 쉽게", product: "여울 | 새결", faq: "자주 묻는 질문 | 새결", contact: "문의 | 새결", team: "팀 소개 | 새결", privacy: "개인정보처리방침 | 새결", terms: "이용약관 | 새결" };
const routeRows = Object.entries(EXPECT).map(([h, screen]) => {
  const r = impl.routes[h];
  const ok = r && r.title === TITLE[screen] && r.bodyTextLen > 200 && r.h1.length === 1 && r.finalHash === (base.routes[h] && ["faq", "contact"].includes(h) ? `#${h}` : base.routes[h].finalHash);
  return { hash: h, expect: screen, title: r && r.title, finalHash: r && r.finalHash, baselineFinalHash: base.routes[h] && base.routes[h].finalHash, ok };
});
add("P-11 해시 11개 + 해시 없음 + 모르는 해시 도착 화면(ADR-2), 빈 화면 0", routeRows.every((r) => r.ok), null, routeRows);
// P-12
add("P-12 로고 → 홈, scrollY 0", impl.logo.hash === "#home" && impl.logo.scrollY === 0, base.logo, impl.logo);
// P-13
add("P-13 법률 링크 → 처리방침·약관 화면", impl.legal.privacy.hash === "#privacy" && impl.legal.terms.hash === "#terms" && impl.legal.privacy.title === base.legal.privacy.title && impl.legal.terms.title === base.legal.terms.title, base.legal, impl.legal);
// P-14
add("P-14 처리방침 본문 watson@ 글자 (본문 같음 조건은 HP-FE-04 개정으로 copy.spec \"legal text privacy\" 검사로 옮김)", (impl.mailText.privacy || []).includes("watson@saegyeol.ai.kr"), base.mailText.privacy, impl.mailText.privacy, "대표 결정 2026-12-06 15:32: HP-LEGAL-01 redline 0.1.2 반영");
// P-15
add("P-15 화면 모드 light↔dark, saegyeol-theme-v3, 새로 고침 뒤 유지", eq(base.theme, impl.theme), base.theme, impl.theme);
// HP-FE-05 FL-1: 화면 언어 저장 키 saegyeol-lang-v1 하나만 새로 생김(첫 그림 전 boot 가 읽음). 그 밖의 키 집합은 기준선과 같아야 함
const LANG_KEY_V3 = "saegyeol-lang-v1";
const storageV3 = { get: [...new Set([...base.storage.get, LANG_KEY_V3])].sort(), set: base.storage.set };
const implStorage = { get: [...impl.storage.get].sort(), set: impl.storage.set };
add("P-15·P-02 localStorage 키 집합 같음(새 키는 언어 키 saegyeol-lang-v1 하나만) (v3: FL-1)", eq(storageV3, implStorage), base.storage, impl.storage, "HP-FE-05 FL-1: 기대값 = 기준선 + saegyeol-lang-v1(get)");
// P-16
add("P-16 푸터 팀 소개 → #team", impl.footerTeam.hash === "#team" && impl.footerTeam.title === base.footerTeam.title, base.footerTeam, impl.footerTeam);
add("P-16 푸터 채용 링크 폐지 (대표 결정 2026-12-05 18:50): 푸터 \"채용\" 0개, #recruit 요소 0개, #team 도착 scrollY 0, #recruit 주소는 홈",
  impl.footerRecruitLinks === 0 && impl.recruitEl === false && impl.teamTop.hash === "#team" && impl.teamTop.scrollY === 0 && impl.teamTop.h1InViewport
    && impl.recruitHash.title === TITLE.home && impl.recruitHash.bodyTextLen > 200,
  base.footerRecruit, { footerRecruitLinks: impl.footerRecruitLinks, recruitEl: impl.recruitEl, teamTop: impl.teamTop, recruitHash: impl.recruitHash }, RECRUIT_NOTE);
// P-17 (대표 결정 3 기본값: 사라짐 허용)
add("P-17 플랜 자동 입력: v2 에 플랜 버튼 없음(대표 결정 3 기본값으로 사라짐, 기록만)", impl.pricingAutofill === null, base.pricingAutofill, impl.pricingAutofill, "대표 결정 3 (다)");
// P-18
const metaRows = ["home", "product", "faq", "contact", "team", "privacy", "terms"].map((h) => ({ hash: h, title: impl.routes[h].title, description: impl.routes[h].description }));
add("P-18 경로별 탭 제목·설명을 JS 로 바꿈", metaRows.every((r) => r.title && r.description) && new Set(metaRows.map((r) => r.title)).size === 7, null, metaRows);
// P-19
add("P-19 정적 파일 200, canonical 같음", eq(base.statics, impl.statics) && base.canonical === impl.canonical, { statics: base.statics, canonical: base.canonical }, { statics: impl.statics, canonical: impl.canonical });
// P-08
add("P-08 채용 제출 폐지 (대표 결정 2026-12-05 18:50): 팀 소개 화면 양식 0개, 추출 중 /api/recruit 요청 0", impl.recruitForms === 0 && impl.recruitRequests === 0, req(base.recruitFull), { teamForms: impl.recruitForms, recruitRequests: impl.recruitRequests }, RECRUIT_NOTE);
// src/ 아래(content/legal 제외) RecruitForm 0건, copy.ko.js 의 recruit 내보내기 없음
const walkSrc = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkSrc(path.join(d, e.name)) : [path.join(d, e.name)]));
const recruitFormHits = walkSrc(path.join(SITE, "src")).filter((f) => !f.includes(`${path.sep}content${path.sep}legal${path.sep}`) && fs.readFileSync(f, "utf8").includes("RecruitForm")).map((f) => path.relative(SITE, f));
const copyMod = await import(path.join(SITE, "src/content/copy.ko.js"));
add("P-08 채용 빈 칸·상한 검사 폐지 (대표 결정 2026-12-05 18:50): src 에 RecruitForm·recruit 문구 0건", recruitFormHits.length === 0 && copyMod.recruit === undefined,
  base.recruitMissing, { recruitFormFiles: recruitFormHits, copyRecruitExport: typeof copyMod.recruit }, RECRUIT_NOTE);
// 실행 중 외부 요청·CSP·console
add("추출 중 127.0.0.1 밖 요청 0, CSP 위반 0, console error 0", impl.external.length === 0 && impl.csp.length === 0 && impl.consoleErrors.length === 0, null, { external: impl.external, csp: impl.csp, console: impl.consoleErrors });

const res = summary("preserve", checks);
save("preserve.json", res);
