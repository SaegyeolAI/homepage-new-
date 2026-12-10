// 문의 전송 알림 토스트 (명세 HP-FE-05 FL-7, design-spec 6장). 한 번에 하나, 새 것이 오면 바꿉니다.
// 알림 자리(role="status" 상자, role="alert" 상자)는 App 이 처음 그릴 때부터 비워 둡니다(나중에 만들면 읽기 프로그램이 놓침).
// 성공은 6초 뒤 사라지고 포인터가 올라가 있거나 초점이 안에 있으면 멈춥니다. 오류·요청 제한은 닫을 때까지 남습니다(WCAG 2.2.1).
// "메일로 보내기"는 mailto: 뒤에 CS 주소만 둡니다. 입력 내용을 주소 인자로 넣지 않습니다(design-spec 6.2).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../ds/icons.jsx";
import { useCopy } from "../ds/lang.jsx";
import { links, mailto } from "../content/links.js";

export const TOAST_SUCCESS_MS = 6000; // design-spec 0.3 motion.toast-success-dismiss
const LEAVE_MS = 150; // design-spec 6.4 사라짐

export const ToastContext = createContext({ show: () => {}, clear: () => {} });
export const useToast = () => useContext(ToastContext);

// 종류별 역할·모양·문구 (design-spec 6.2, copy-review 토스트 문구 대응)
const KINDS = {
  success: { role: "status", tone: "success", icon: "ok", iconTone: "tide", text: (F) => F.success, mail: false, autoMs: TOAST_SUCCESS_MS },
  network: { role: "alert", tone: "error", icon: "alert", iconTone: "confirm", text: (F) => F.error.network, mail: true, autoMs: 0 },
  error: { role: "alert", tone: "error", icon: "alert", iconTone: "confirm", text: (F) => F.error.general, mail: true, autoMs: 0 },
  tooLarge: { role: "alert", tone: "error", icon: "alert", iconTone: "confirm", text: (F) => F.error.fileSize, mail: true, autoMs: 0 },
  rate: { role: "alert", tone: "rate", icon: "alert", iconTone: "warn", text: (F) => F.error.rateLimit, mail: true, autoMs: 0 },
};

// App 이 갖는 토스트 상태. show({ kind, returnFocus }) 의 returnFocus 는 닫을 때 초점을 돌려줄 요소를 돌려주는 함수입니다.
export function useToastState() {
  const [toast, setToast] = useState(null);
  const seq = useRef(0);
  const show = useCallback((t) => { if (KINDS[t.kind]) setToast({ ...t, id: (seq.current += 1) }); }, []);
  const clear = useCallback(() => setToast(null), []);
  const api = useMemo(() => ({ show, clear }), [show, clear]);
  return [toast, api];
}

const reduceMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function ToastItem({ spec, text, closeLabel, mailLabel, onDone }) {
  const [leaving, setLeaving] = useState(false);
  const timer = useRef(0);
  const leaveTimer = useRef(0);
  const remaining = useRef(spec.autoMs);
  const startedAt = useRef(0);
  const holds = useRef({ hover: false, focus: false });

  const leave = useCallback((returnFocus) => {
    clearTimeout(timer.current);
    setLeaving(true);
    leaveTimer.current = setTimeout(() => onDone(returnFocus), reduceMotion() ? 0 : LEAVE_MS);
  }, [onDone]);
  const run = useCallback(() => {
    if (!spec.autoMs || holds.current.hover || holds.current.focus) return;
    clearTimeout(timer.current);
    startedAt.current = Date.now();
    timer.current = setTimeout(() => leave(false), remaining.current);
  }, [spec.autoMs, leave]);
  const pause = useCallback(() => {
    if (!spec.autoMs || !startedAt.current) return;
    clearTimeout(timer.current);
    remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current));
    startedAt.current = 0;
  }, [spec.autoMs]);
  const hold = (k, on) => {
    const wasHeld = holds.current.hover || holds.current.focus;
    holds.current[k] = on;
    const held = holds.current.hover || holds.current.focus;
    if (held && !wasHeld) pause();
    if (!held && wasHeld) run();
  };

  useEffect(() => {
    run();
    return () => { clearTimeout(timer.current); clearTimeout(leaveTimer.current); };
  }, [run]);

  const onKeyDown = (e) => { if (e.key === "Escape") { e.stopPropagation(); leave(true); } };
  const onBlur = (e) => { if (!e.currentTarget.contains(e.relatedTarget)) hold("focus", false); };
  return (
    <div className={`toast toast-${spec.tone}${leaving ? " is-leaving" : ""}`} onMouseEnter={() => hold("hover", true)} onMouseLeave={() => hold("hover", false)}
      onFocus={() => hold("focus", true)} onBlur={onBlur} onKeyDown={onKeyDown}>
      <span className="toast-ic"><Icon name={spec.icon} size={20} tone={spec.iconTone} /></span>
      <div className="toast-body">
        <p className="toast-text">{text}</p>
        {spec.mail ? <a className="toast-mail" href={mailto(links.csMail)}>{mailLabel}</a> : null}
      </div>
      <button type="button" className="toast-close" aria-label={closeLabel} onClick={() => leave(true)}>
        <Icon name="x" size={18} tone={null} />
      </button>
    </div>
  );
}

// main 밖(푸터 뒤)에 늘 있는 알림 자리. 비어 있으면 자리를 차지하지 않습니다.
export function ToastRegion({ toast, onClear }) {
  const C = useCopy();
  const spec = toast ? KINDS[toast.kind] : null;
  const onDone = useCallback((returnFocus) => {
    const target = returnFocus && toast && toast.returnFocus ? toast.returnFocus() : null;
    onClear();
    if (target) target.focus();
  }, [toast, onClear]);
  const item = spec ? (
    <ToastItem key={toast.id} spec={spec} text={spec.text(C.contact.form)} closeLabel={C.common.toastClose} mailLabel={C.toast.mailAction} onDone={onDone} />
  ) : null;
  return (
    <div className={`toast-region${spec ? " has-toast" : ""}`}>
      <div role="status" className="toast-slot">{spec && spec.role === "status" ? item : null}</div>
      <div role="alert" className="toast-slot">{spec && spec.role === "alert" ? item : null}</div>
    </div>
  );
}
