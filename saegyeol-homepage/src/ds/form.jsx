// 양식 부품 (gen_boards.py field_label, input_box, dropzone, Contact-states 상태 변형).
// 문구는 모두 props 로 받습니다(src/content 밖 한글 0).
import { Icon } from "./icons.jsx";

export function FieldLabel({ htmlFor, children }) {
  return <label htmlFor={htmlFor} className="field-label">{children}</label>;
}
export function FieldTitle({ id, children }) {
  return <p id={id} className="field-label">{children}</p>;
}
// 칸 아래 오류 (Contact-states field_err). 아이콘은 글자색(--c-error-text)을 따름(DSN-20261205-01 1.2, 다크 #FF6B6B)
export function FieldError({ id, children }) {
  return (
    <p id={id} className="field-err">
      <span className="field-err-ic"><Icon name="alert" size={16} tone={null} /></span><span>{children}</span>
    </p>
  );
}
const describe = (...ids) => ids.filter(Boolean).join(" ") || undefined;

export function TextInput({ id, name, type = "text", autoComplete, placeholder, maxLength, value, onChange, error, errorId, helpId, inputRef }) {
  return (
    <input id={id} name={name} type={type} autoComplete={autoComplete} required maxLength={maxLength} placeholder={placeholder}
      value={value} onChange={(e) => onChange(e.target.value)} ref={inputRef}
      aria-invalid={error ? "true" : undefined} aria-describedby={describe(helpId, error ? errorId : null)}
      className={`input${error ? " is-err" : ""}`} />
  );
}
export function TextArea({ id, name, placeholder, minLength, maxLength, value, onChange, error, errorId, helpId, inputRef }) {
  return (
    <textarea id={id} name={name} rows={5} required minLength={minLength} maxLength={maxLength} placeholder={placeholder}
      value={value} onChange={(e) => onChange(e.target.value)} ref={inputRef}
      aria-invalid={error ? "true" : undefined} aria-describedby={describe(helpId, error ? errorId : null)}
      className={`input textarea${error ? " is-err" : ""}`} />
  );
}
// 숨긴 file input + 점선 상자 label. 초점 링은 .dz:focus-within (QA-HP-20261204-15).
// 끌어다 놓기·Enter·Space 선택은 지금 동작(P-03)과 같습니다(Enter·Space 는 file input 기본 동작).
export function FileDrop({ id, name, accept, title, hint, fileText, error, errorId, onPick, inputRef }) {
  const onDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) onPick(f);
  };
  return (
    <div className="dz" onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
      <label htmlFor={id} className={`dz-box${error ? " is-err" : ""}`}>
        <Icon name="upload" size={22} tone="reef" />
        <span className="dz-title">{fileText || title}</span>
        <span className="dz-hint">{hint}</span>
      </label>
      <input id={id} name={name} type="file" accept={accept} ref={inputRef} className="sr-file"
        aria-invalid={error ? "true" : undefined} aria-describedby={error ? errorId : undefined}
        onChange={(e) => onPick((e.target.files && e.target.files[0]) || null)} />
    </div>
  );
}
// 제출 오류 알림 (role="alert"). tone: error(일반), rate(요청 횟수 제한)
export function Alert({ tone = "error", children }) {
  return (
    <div role="alert" className={`alert alert-${tone}`}>
      <span className="alert-ic"><Icon name="alert" size={20} tone={tone === "rate" ? "warn" : "confirm"} /></span>
      <p className="alert-text">{children}</p>
    </div>
  );
}
// 성공 알림 자리 (aria-live="polite"). 비어 있으면 화면에서 자리를 차지하지 않습니다.
export function Status({ children }) {
  return (
    <div role="status" aria-live="polite" className={children ? "status" : "status is-empty"}>
      {children ? (
        <>
          <span className="alert-ic"><Icon name="ok" size={20} tone="tide" /></span>
          <p className="alert-text">{children}</p>
        </>
      ) : null}
    </div>
  );
}
export function SubmitButton({ sending, label, sendingLabel, describedBy }) {
  return (
    <button type="submit" className={`submit${sending ? " is-sending" : ""}`} aria-disabled={sending ? "true" : undefined} aria-describedby={describedBy}>
      {sending ? <><Icon name="loader" size={18} tone={null} className="spin" />{sendingLabel}</> : label}
    </button>
  );
}
