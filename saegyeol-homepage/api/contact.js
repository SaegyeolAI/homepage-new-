const { formidable } = require("formidable");
const fs = require("fs").promises;
const {
  RECIPIENT, MAX_NAME, MAX_MESSAGE, FILE_LIMIT,
  sanitizeHeader, sanitizeFilename, escapeHtml,
  validateFile, checkOrigin, transporter, errorSummary,
} = require("./_utils");
const { checkRateLimit } = require("./_ratelimit");

// HP-BE-30 (대표 지시 2026-12-05 19:46, 법률 M-X2): 파싱 오류 응답은 고정 문구만. 오류 원문은 넣지 않는다.
const FILE_TOO_LARGE = `파일 크기는 ${Math.floor(FILE_LIMIT / 1024 / 1024 * 10) / 10}MB를 초과할 수 없습니다.`;
const BAD_REQUEST = "요청 형식이 올바르지 않습니다.";

// HP-BE-30 (법률 R-4·Q-11): 첨부 임시 파일을 응답 전에 지운다. 두 번 불려도 한 번만 지운다(목록을 비움).
// 이미 없는 파일(ENOENT)은 조용히 넘어가고, 그 밖의 실패는 응답을 바꾸지 않고 비식별 로그 1줄만 남긴다.
async function removeTemp(paths) {
  const list = paths.splice(0);
  const results = await Promise.allSettled(list.map((p) => fs.unlink(p)));
  const failed = results.find((r) => r.status === "rejected" && !(r.reason && r.reason.code === "ENOENT"));
  if (failed) console.error("문의 첨부 임시 파일 삭제 오류:", errorSummary(failed.reason));
}

async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });

  const originError = checkOrigin(req);
  if (originError) return res.status(403).json({ error: originError });

  const rlError = await checkRateLimit(req);
  if (rlError) return res.status(429).json({ error: rlError });

  const form = formidable({ maxFileSize: FILE_LIMIT, maxFiles: 1 });
  const paths = [];
  form.on("fileBegin", (_name, file) => paths.push(file.filepath));
  const done = async (status, body) => {
    await removeTemp(paths);
    return res.status(status).json(body);
  };
  try {
    let fields, files;
    try {
      [fields, files] = await form.parse(req);
    } catch (err) {
      const tooLarge = err.httpCode === 413; // formidable 크기 초과
      return done(400, { error: tooLarge ? FILE_TOO_LARGE : BAD_REQUEST });
    }

    const name    = (fields.name?.[0]    ?? "").trim();
    const email   = (fields.email?.[0]   ?? "").trim();
    const message = (fields.message?.[0] ?? "").trim();
    const uploadedFile = files.file?.[0] ?? null;

    if (!name || !email || !message) {
      return done(400, { error: "필수 항목이 누락되었습니다." });
    }
    if (name.length > MAX_NAME) {
      return done(400, { error: "이름이 너무 깁니다." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return done(400, { error: "이메일 형식이 올바르지 않습니다." });
    }
    if (message.length < 4) {
      return done(400, { error: "문의 내용이 너무 짧습니다." });
    }
    if (message.length > MAX_MESSAGE) {
      return done(400, { error: "문의 내용이 너무 깁니다. (5,000자 이내로 작성하세요.)" });
    }
    if (uploadedFile) {
      const fileError = validateFile(uploadedFile);
      if (fileError) return done(400, { error: fileError });
    }

    const safeName  = sanitizeHeader(name);
    const safeEmail = sanitizeHeader(email);

    const mailOptions = {
      from:    `"새결 문의" <${process.env.SMTP_USER}>`,
      to:      RECIPIENT,
      replyTo: safeEmail,
      subject: `[새결 문의] ${safeName}`,
      text: `이름: ${name}\n이메일: ${email}\n\n${message}`,
      html: `<p><strong>이름:</strong> ${escapeHtml(name)}</p><p><strong>이메일:</strong> ${escapeHtml(email)}</p><hr/><p>${escapeHtml(message).replace(/\n/g, "<br/>")}</p>`,
    };

    if (uploadedFile) {
      // BE-26: 임시 파일 읽기 실패도 JSON 오류로 답한다. 로그에는 오류 원문·경로·스택을 넣지 않는다.
      let buffer;
      try {
        buffer = await fs.readFile(uploadedFile.filepath);
      } catch {
        console.error("문의 첨부 파일 읽기 오류");
        return done(500, { error: "메일 전송 중 오류가 발생했습니다." });
      }
      mailOptions.attachments = [{
        filename:    sanitizeFilename(uploadedFile.originalFilename || "attachment"),
        content:     buffer,
        contentType: uploadedFile.mimetype,
      }];
    }

    try {
      await transporter.sendMail(mailOptions);
      return done(200, { ok: true });
    } catch (err) {
      console.error("문의 전송 오류:", errorSummary(err)); // BE-27: 비식별 값만
      return done(500, { error: "메일 전송 중 오류가 발생했습니다." });
    }
  } finally {
    await removeTemp(paths);
  }
}

module.exports = handler;
