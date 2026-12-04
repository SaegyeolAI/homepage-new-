// 앱 틀: 해시 라우팅(ADR-1), 화면 모드(P-15), 경로별 메타(P-18)
import { useMemo } from "react";
import { NavContext } from "./ds/route.jsx";
import { SiteHeader, SiteFooter } from "./domain/chrome.jsx";
import { useHashRoute, useTheme, useRouteMeta, ROUTE_SCREEN } from "./domain/hooks.js";
import { HomePage } from "./pages/HomePage.jsx";
import { YeoulPage } from "./pages/YeoulPage.jsx";
import { FaqPage } from "./pages/FaqPage.jsx";
import { ContactPage } from "./pages/ContactPage.jsx";
import { TeamPage } from "./pages/TeamPage.jsx";
import { PrivacyPage, TermsPage } from "./pages/LegalPage.jsx";
import { pages } from "./content/copy.ko.js";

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
  const screen = ROUTE_SCREEN[route][0];
  useRouteMeta(pages[screen]);
  const nav = useMemo(() => ({ route, go }), [route, go]);
  const [Screen, footerBg] = SCREENS[screen];
  return (
    <NavContext.Provider value={nav}>
      <SiteHeader theme={theme} onToggleTheme={() => setTheme(theme === "light" ? "dark" : "light")} />
      <main id="main" tabIndex={-1}>
        <Screen key={screen} />
      </main>
      <SiteFooter bg={footerBg} />
    </NavContext.Provider>
  );
}
