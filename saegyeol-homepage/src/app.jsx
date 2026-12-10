// 앱 틀: 해시 라우팅(ADR-1), 화면 모드(P-15), 경로별 메타(P-18), 화면 언어(HP-FE-05 FL-2), 토스트(FL-7), 스냅(FL-8), 고정 헤더(FL-9)
import { useEffect, useMemo, useRef } from "react";
import { NavContext } from "./ds/route.jsx";
import { LangContext } from "./ds/lang.jsx";
import { SiteHeader, SiteFooter } from "./domain/chrome.jsx";
import { ToastContext, ToastRegion, useToastState } from "./domain/toast.jsx";
import { useHashRoute, useTheme, useRouteMeta, useLang, useScrolled, useSnapMode, ROUTE_SCREEN } from "./domain/hooks.js";
import { HomePage } from "./pages/HomePage.jsx";
import { YeoulPage } from "./pages/YeoulPage.jsx";
import { FaqPage } from "./pages/FaqPage.jsx";
import { ContactPage } from "./pages/ContactPage.jsx";
import { TeamPage } from "./pages/TeamPage.jsx";
import { PrivacyPage, TermsPage } from "./pages/LegalPage.jsx";
import { copyFor } from "./content/copy.js";

// 화면별 컴포넌트와 푸터 배경 (시안: 홈·자주 묻는 질문·문의 흰색, 여울 물보라)
const SCREENS = {
  home: [HomePage, "white"],
  product: [YeoulPage, "foam"],
  faq: [FaqPage, "white"],
  contact: [ContactPage, "white"],
  team: [TeamPage, "foam"],
  privacy: [PrivacyPage, "foam"],
  terms: [TermsPage, "foam"],
};

export function App() {
  const [route, go] = useHashRoute();
  const [theme, setTheme] = useTheme();
  const [lang, setLang] = useLang();
  const [toast, toastApi] = useToastState();
  const sentinel = useRef(null);
  const scrolled = useScrolled(sentinel);
  const screen = ROUTE_SCREEN[route][0];
  useRouteMeta(copyFor(lang).pages[screen]);
  useSnapMode(screen);
  // 다른 화면으로 가면 토스트를 지웁니다(design-spec 6.5)
  const { clear } = toastApi;
  useEffect(() => { clear(); }, [screen, clear]);
  const nav = useMemo(() => ({ route, go }), [route, go]);
  const [Screen, footerBg] = SCREENS[screen];
  return (
    <LangContext.Provider value={lang}>
      <NavContext.Provider value={nav}>
        <ToastContext.Provider value={toastApi}>
          {/* 고정 헤더 그림자 판정용 감시 요소(body 맨 위 1×1px, FL-9) */}
          <div ref={sentinel} className="scroll-sentinel" aria-hidden="true" />
          <SiteHeader theme={theme} onToggleTheme={() => setTheme(theme === "light" ? "dark" : "light")}
            lang={lang} onToggleLang={() => setLang(lang === "en" ? "ko" : "en")} scrolled={scrolled} />
          <main id="main" tabIndex={-1}>
            <Screen key={screen} />
          </main>
          <SiteFooter bg={footerBg} />
          <ToastRegion toast={toast} onClear={clear} />
        </ToastContext.Provider>
      </NavContext.Provider>
    </LangContext.Provider>
  );
}
