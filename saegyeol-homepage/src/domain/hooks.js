// 전역 UI 상태와 URL 상태 (명세 ADR-5). 저장 키와 해시 동작은 지금 코드(467db06 chrome.jsx, app.jsx)와 같습니다.
import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import { THEME_KEY, LANG_KEY } from "../content/limits.js";

// P-11: 지금 APP_ROUTES 9개를 하나도 빼지 않고 faq, contact 를 더합니다(ADR-1).
export const APP_ROUTES = [
  "home", "team", "product", "pricing", "privacy", "terms",
  "feature-shadow", "feature-pii", "feature-report",
  "faq", "contact",
];
// ADR-2: v1 경로의 v2 화면과 들어왔을 때 스크롤할 섹션
export const ROUTE_SCREEN = {
  home: ["home", null],
  product: ["product", null],
  pricing: ["product", "pricing"],
  "feature-shadow": ["product", "checks"],
  "feature-pii": ["product", "checks"],
  "feature-report": ["product", "checks"],
  team: ["team", null],
  privacy: ["privacy", null],
  terms: ["terms", null],
  faq: ["faq", null],
  contact: ["contact", null],
};

const readHash = () => {
  const hash = (window.location.hash || "").replace("#", "");
  return APP_ROUTES.includes(hash) ? hash : "home";
};

const reduceMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// P-11, P-12: 모르는 해시·해시 없음은 홈, route 가 바뀌면 해시를 맞추고 맨 위로(섹션 지정 시 그 섹션으로).
export function useHashRoute() {
  const [route, setRoute] = useState(readHash);
  const pending = useRef({ anchor: ROUTE_SCREEN[readHash()][1], smooth: false });

  useEffect(() => {
    const onHashChange = () => {
      const next = readHash();
      pending.current = { anchor: ROUTE_SCREEN[next][1], smooth: false };
      setRoute(next);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const nextHash = `#${route}`;
    if (window.location.hash !== nextHash) window.location.hash = route;
  }, [route]);

  const [tick, setTick] = useState(0);
  useLayoutEffect(() => {
    const { anchor, smooth } = pending.current;
    pending.current = { anchor: null, smooth: false };
    const el = anchor ? document.getElementById(anchor) : null;
    if (el) el.scrollIntoView({ behavior: smooth && !reduceMotion() ? "smooth" : "auto", block: "start" });
    else window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [route, tick]);

  const routeRef = useRef(route);
  routeRef.current = route;
  const go = useCallback((to, anchor) => {
    pending.current = { anchor: anchor || null, smooth: true };
    if (routeRef.current === to) setTick((t) => t + 1);
    else setRoute(to);
  }, []);

  return [route, go];
}

// P-15: 지금 chrome.jsx useTheme 과 같은 키·같은 속성. 첫 값은 theme-boot.js 가 이미 붙인 값과 같게 읽습니다(DSN-20261205-01 1.6).
const readTheme = () => {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "dark" || v === "light" ? v : "light";
  } catch {
    return "light";
  }
};

export function useTheme() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    // 모바일 주소창 색: tokens.css --c-theme-color(라이트 #FFFFFF, 다크 #081A2E)를 읽어 맞춥니다. 색 값은 tokens.css 에만 둡니다. 첫 그림 때 값은 theme-boot.js 가 먼저 넣고, 여기서는 전환할 때 바꿉니다
    const meta = document.querySelector('meta[name="theme-color"]');
    const color = getComputedStyle(root).getPropertyValue("--c-theme-color").trim();
    if (meta && color) meta.setAttribute("content", color);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* 저장소 막힘: 화면만 바꿈 */ }
  }, [theme]);
  return [theme, setTheme];
}

// P-18: 경로별 탭 제목·검색 설명
export function useRouteMeta(meta) {
  useEffect(() => {
    const [title, description] = meta;
    document.title = title;
    const el = document.querySelector('meta[name="description"]');
    if (el) el.setAttribute("content", description);
  }, [meta]);
}

// 화면 언어 (명세 HP-FE-05 FL-1, FL-2). 첫 값은 theme-boot.js 가 첫 그림 전에 붙인 <html data-lang> 입니다.
// 바꿀 때 <html lang>·data-lang 과 저장값을 함께 바꿉니다. 저장소가 막혀 있으면 화면만 바꿉니다(테마 버튼과 같은 처리).
const readLang = () => (document.documentElement.getAttribute("data-lang") === "en" ? "en" : "ko");

export function useLang() {
  const [lang, setLangState] = useState(readLang);
  const setLang = useCallback((next) => {
    const v = next === "en" ? "en" : "ko";
    const root = document.documentElement;
    root.setAttribute("lang", v);
    root.setAttribute("data-lang", v);
    try { localStorage.setItem(LANG_KEY, v); } catch { /* 저장소 막힘: 화면만 바꿈 */ }
    setLangState(v);
  }, []);
  return [lang, setLang];
}

// 고정 헤더 그림자 (명세 FL-9, design-spec 1.4): body 맨 위 1×1px 감시 요소가 화면 밖으로 나가면 스크롤된 것으로 봅니다.
// 스크롤 이벤트 핸들러를 쓰지 않습니다(IntersectionObserver 만).
export function useScrolled(sentinelRef) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) setScrolled(!e.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [sentinelRef]);
  return scrolled;
}

// 스크롤 스냅 (명세 FL-8, design-spec 4.1·4.2). <html data-snap> 을 화면마다 정하고, CSS(base.css)가 값을 고릅니다(인라인 style 없음).
// 홈·팀 PC(784 이상)는 자동 판정: 첫 값 proximity, 화면이 바뀐 다음 프레임과 창 크기 변화가 멈추고 150ms 뒤에만
// 모든 main .sec 높이 <= innerHeight - --hd-h 이면 mandatory. 판정 결과는 data-snap-auto 에도 남깁니다(시험·M-4).
// 스크롤 이벤트에서는 판정하지 않습니다(ResizeObserver, matchMedia 만).
const SNAP_FIXED = { product: "proximity", faq: "proximity", contact: "none", privacy: "none", terms: "none" };
const SNAP_AUTO = ["home", "team"];

function judgeSnap() {
  const root = document.documentElement;
  const hd = parseFloat(getComputedStyle(root).getPropertyValue("--hd-h")) || 0;
  const room = window.innerHeight - hd;
  const secs = [...document.querySelectorAll("main .sec")];
  const fits = secs.length > 0 && secs.every((s) => s.getBoundingClientRect().height <= room);
  return fits ? "mandatory" : "proximity";
}

export function useSnapMode(screen) {
  useEffect(() => {
    const root = document.documentElement;
    if (!SNAP_AUTO.includes(screen)) {
      root.setAttribute("data-snap", SNAP_FIXED[screen] || "proximity");
      root.removeAttribute("data-snap-auto");
      return undefined;
    }
    const wide = window.matchMedia("(min-width: 784px)");
    let timer = 0;
    let frame = 0;
    const apply = () => {
      if (!wide.matches) {
        root.setAttribute("data-snap", "proximity");
        root.removeAttribute("data-snap-auto");
        return;
      }
      const v = judgeSnap();
      root.setAttribute("data-snap", v);
      root.setAttribute("data-snap-auto", v);
    };
    root.setAttribute("data-snap", "proximity");
    root.removeAttribute("data-snap-auto");
    frame = requestAnimationFrame(apply);
    const later = () => { clearTimeout(timer); timer = setTimeout(apply, 150); };
    let first = true;
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      if (first) { first = false; return; } // observe 직후 한 번 오는 알림은 다음 프레임 판정과 겹치므로 건너뜀
      later();
    });
    if (ro) ro.observe(root);
    wide.addEventListener("change", later);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if (ro) ro.disconnect();
      wide.removeEventListener("change", later);
    };
  }, [screen]);
}
