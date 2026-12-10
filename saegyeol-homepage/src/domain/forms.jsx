// 문의 양식(P-01~P-03, Contact-states 15행).
// 요청 모양은 지금 코드와 같습니다: POST, FormData, 필드 순서 name, email, message, file.
// 서버 응답 본문의 error 값은 화면·속성·콘솔 어디에도 쓰지 않습니다(N-2).
// 전송 결과(성공·연결 오류·서버 오류·파일 큼·요청 제한)는 양식 안 상자 대신 토스트로 알립니다(HP-FE-05 FL-7). 칸 오류는 칸 아래 그대로입니다.
import { useReducer, useRef } from "react";
import { Icon } from "../ds/icons.jsx";
import { RouteLink } from "../ds/route.jsx";
import { FieldLabel, FieldTitle, FieldError, TextInput, TextArea, FileDrop, SubmitButton } from "../ds/form.jsx";
import { Caption } from "../ds/text.jsx";
import { useCopy } from "../ds/lang.jsx";
import { links } from "../content/links.js";
import { UPLOAD_ACCEPT, MAX_NAME, MIN_MESSAGE, MAX_MESSAGE, SUBMIT_COOLDOWN_MS, LAST_SUBMIT_KEY } from "../content/limits.js";
import { checkName, checkEmail, checkMessage, checkFile } from "./validate.js";
import { postForm, useSubmitLock } from "./submit.js";
import { useToast } from "./toast.jsx";

const initial = (fields) => ({
  values: Object.fromEntries(fields.map((f) => [f, ""])),
  file: null,
  errors: {},
  status: "idle", // idle | sending (전송 결과는 토스트)
});

function reducer(state, action) {
  switch (action.type) {
    case "set": {
      const errors = { ...state.errors, [action.field]: null };
      return { ...state, values: { ...state.values, [action.field]: action.value }, errors };
    }
    case "file":
      return { ...state, file: action.file, errors: { ...state.errors, file: action.error } };
    case "invalid":
      return { ...state, errors: action.errors, status: "idle" };
    case "status":
      return { ...state, status: action.status };
    case "reset":
      return initial(Object.keys(state.values));
    default:
      return state;
  }
}

const kb = (size) => (size / 1024).toFixed(1);

function useFileField(dispatch, inputRef, required) {
  return (file) => {
    if (!file) return; // 선택 창을 닫은 경우: 지금 선택 유지(지금 동작과 같음)
    const err = checkFile(file);
    if (err) {
      // P-03: 4MB(UPLOAD_LIMIT_BYTES) 넘거나 형식이 맞지 않는 파일은 보내지 않음. 안내는 alert 대신 칸 아래 문구
      if (inputRef.current) inputRef.current.value = "";
      dispatch({ type: "file", file: null, error: err });
      return;
    }
    dispatch({ type: "file", file, error: required ? null : null });
  };
}

function focusFirst(order, errors, refs) {
  const first = order.find((k) => errors[k]);
  if (first && refs[first] && refs[first].current) refs[first].current.focus();
}

export function PrivacyNotice({ id }) {
  const CC = useCopy().contact;
  return (
    <p id={id} className="privacy-note">
      {CC.form.privacyBefore}<RouteLink to="privacy" className="inline-link">{CC.form.privacyLink}</RouteLink>{CC.form.privacyAfter}
    </p>
  );
}

function SendTo({ text }) {
  return <p className="send-to"><Icon name="mail" size={16} tone="reef" />{text}</p>;
}

export function ContactForm() {
  const CC = useCopy().contact;
  const toast = useToast();
  const [state, dispatch] = useReducer(reducer, ["name", "email", "message"], initial);
  const lock = useSubmitLock();
  const refs = { name: useRef(null), email: useRef(null), message: useRef(null), file: useRef(null) };
  const submitRef = useRef(null);
  // 토스트를 닫으면 초점을 제출 버튼으로 돌립니다(design-spec 6.5)
  const notify = (kind) => toast.show({ kind, returnFocus: () => submitRef.current });
  const onPick = useFileField(dispatch, refs.file, false);
  const E = CC.form.error;
  const { values, file, errors, status } = state;
  const err = (k) => (errors[k] ? E[errors[k]] : null);

  const onSubmit = (e) => {
    e.preventDefault();
    if (status === "sending") return;
    const next = { name: checkName(values.name), email: checkEmail(values.email), message: checkMessage(values.message), file: null };
    if (next.name || next.email || next.message) {
      dispatch({ type: "invalid", errors: next });
      focusFirst(["name", "email", "message"], next, refs);
      return;
    }
    // P-02: 성공한 제출 뒤 60초 안 재제출은 보내지 않음. 요청 제한 토스트(6.20)
    const last = parseInt(localStorage.getItem(LAST_SUBMIT_KEY) || "0", 10);
    if (Date.now() - last < SUBMIT_COOLDOWN_MS) {
      notify("rate");
      return;
    }
    lock(async () => {
      dispatch({ type: "status", status: "sending" });
      // P-01: 필드 이름과 순서 name, email, message, file(있을 때만)
      const fd = new FormData();
      fd.append("name", values.name);
      fd.append("email", values.email);
      fd.append("message", values.message);
      if (file) fd.append("file", file);
      const result = await postForm(links.api.contact, fd);
      if (result === "ok") {
        localStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
        if (refs.file.current) refs.file.current.value = "";
        dispatch({ type: "reset" });
        notify("success");
      } else {
        // 입력값은 그대로 둡니다(design-spec 5.5). 결과 종류: rate | network | tooLarge | error
        dispatch({ type: "status", status: "idle" });
        notify(result);
      }
    });
  };

  const fileText = file ? CC.form.file.selected(file.name, kb(file.size)) : null;
  return (
    // JS 가 없을 때도 GET 으로 보내지 않게 method·enctype 을 적어 둠(6장)
    <form id="cf-form" aria-label={CC.form.label} method="post" action={links.api.contact} encType="multipart/form-data" noValidate onSubmit={onSubmit} className="form">
      <div className="fgroup">
        <FieldLabel htmlFor="cf-name">{CC.form.name.label}</FieldLabel>
        <TextInput id="cf-name" name="name" autoComplete="name" maxLength={MAX_NAME} placeholder={CC.form.name.placeholder}
          value={values.name} onChange={(v) => dispatch({ type: "set", field: "name", value: v })} error={err("name")} errorId="cf-name-err" inputRef={refs.name} />
        {err("name") ? <FieldError id="cf-name-err">{err("name")}</FieldError> : null}
      </div>
      <div className="fgroup">
        <FieldLabel htmlFor="cf-email">{CC.form.email.label}</FieldLabel>
        <TextInput id="cf-email" name="email" type="email" autoComplete="email" placeholder={CC.form.email.placeholder}
          value={values.email} onChange={(v) => dispatch({ type: "set", field: "email", value: v })} error={err("email")} errorId="cf-email-err" inputRef={refs.email} />
        {err("email") ? <FieldError id="cf-email-err">{err("email")}</FieldError> : null}
      </div>
      <div className="fgroup">
        <FieldLabel htmlFor="cf-msg">{CC.form.message.label}</FieldLabel>
        <TextArea id="cf-msg" name="message" minLength={MIN_MESSAGE} maxLength={MAX_MESSAGE} placeholder={CC.form.message.placeholder}
          value={values.message} onChange={(v) => dispatch({ type: "set", field: "message", value: v })} error={err("message")} errorId="cf-msg-err" helpId="cf-msg-help" inputRef={refs.message} />
        <p id="cf-msg-help" className="help">{CC.form.messageHelp}</p>
        {err("message") ? <FieldError id="cf-msg-err">{err("message")}</FieldError> : null}
      </div>
      <div className="fgroup">
        <FieldTitle>{CC.form.file.label}</FieldTitle>
        <FileDrop id="cf-file" name="file" accept={UPLOAD_ACCEPT} title={CC.form.file.empty} hint={CC.form.file.formats} fileText={fileText}
          error={err("file")} errorId="cf-file-err" onPick={onPick} inputRef={refs.file} />
        {err("file") ? <FieldError id="cf-file-err">{err("file")}</FieldError> : null}
        <Caption className="mt-8">{CC.form.file.overNote(links.csMail)}</Caption>
      </div>
      <div className="fgroup gap-12">
        <PrivacyNotice id="cf-privacy" />
        <SendTo text={CC.form.sendTo(links.csMail)} />
        <SubmitButton sending={status === "sending"} label={CC.form.submit} sendingLabel={CC.form.sending} describedBy="cf-privacy" buttonRef={submitRef} />
      </div>
    </form>
  );
}

