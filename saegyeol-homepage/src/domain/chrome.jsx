// 공통 크롬: 머리, 푸터, 마무리 CTA (gen_boards.py header(), footer(), closing()).
import { useState } from "react";
import { Icon } from "../ds/icons.jsx";
import { RouteLink, SkipLink, ExternalLink, useNav } from "../ds/route.jsx";
import { Button, ButtonRow } from "../ds/button.jsx";
import { H2, Text, MailLink, LangText } from "../ds/text.jsx";
import { useCopy } from "../ds/lang.jsx";
import { SITE_FLAGS } from "../content/copy.ko.js";
import { links } from "../content/links.js";
import { ROUTE_SCREEN } from "./hooks.js";

// 이미지 이름: logo-h64.png (헤더·푸터 로고, 원본 logo.png 를 빌드가 64px 로 줄인 파일)
const LOGO_SRC = "/logo-h64.png"; // 이미지 이름: logo-h64.png
// 이미지 이름: logo-white-h64.png (다크 화면 로고, 흰 심볼 symbol-white.png 를 빌드가 64px 로 만든 투명 파일. DSN-20261205-01 1.4)
const LOGO_WHITE_SRC = "/logo-white-h64.png"; // 이미지 이름: logo-white-h64.png

// 두 장을 같이 두고 CSS 로 한 장만 보입니다(JS 로 src 를 바꾸면 첫 그림에서 깜빡임). 안 보이는 쪽은 display:none 이라
// 읽기 프로그램에도 한 장만 읽힙니다. 그래서 대체 글은 두 장에 같은 값을 둡니다(어느 모드에서도 한 번만 읽힘).
function Logo({ alt = "" }) {
  return (
    <>
      {/* 이미지 이름: logo-h64.png (라이트) */}
      <img className="logo logo-light" src={LOGO_SRC} width="32" height="32" alt={alt} />
      {/* 이미지 이름: logo-white-h64.png (다크) */}
      <img className="logo logo-dark" src={LOGO_WHITE_SRC} width="32" height="32" alt={alt} />
    </>
  );
}

const NAV_KEYS = ["product", "faq", "contact"];

// 머리 (HP-FE-05 FL-9, design-spec 1장): 안쪽 틀 .wrap-hd(최대 1440), DOM 순서 로고 → nav(링크 3) → 구분선 → 언어 버튼 → 다크 모드 버튼.
// position: sticky. 스크롤 여부(scrolled)는 App 의 감시 요소(IntersectionObserver)가 정합니다.
export function SiteHeader({ theme, onToggleTheme, lang, onToggleLang, scrolled }) {
  const { route } = useNav();
  const { common } = useCopy();
  const screen = ROUTE_SCREEN[route][0];
  const [announced, setAnnounced] = useState(false);
  const nextLang = lang === "en" ? "ko" : "en";
  const onLang = () => { onToggleLang(); setAnnounced(true); };
  return (
    <>
      <SkipLink>{common.skip}</SkipLink>
      <header className="hd" data-scrolled={scrolled ? "true" : "false"}>
        <div className="wrap-hd">
          <div className="hd-in">
            {/* P-12: 로고 클릭 → 홈 */}
            <RouteLink to="home" className="brand" aria-label={common.brandLabel}>
              <Logo />
              <span className="brand-name">{common.brand}</span>
            </RouteLink>
            <nav aria-label={common.navLabel} className="hd-nav">
              {NAV_KEYS.map((key) => (
                <RouteLink key={key} to={key} className="hd-link" aria-current={screen === key ? "page" : undefined}>{common.nav[key]}</RouteLink>
              ))}
            </nav>
            <span className="hd-sep" aria-hidden="true" />
            {/* 언어 버튼 (design-spec 1.5): 글자는 바뀔 언어 이름(2.11), lang 은 바뀔 언어. 보이는 글자가 이름이라 aria-label·aria-pressed 없음 */}
            <button type="button" className="hd-lang" lang={nextLang} onClick={onLang}>{common.langToggle}</button>
            {SITE_FLAGS.themeToggle ? (
              // P-15: 화면 모드 전환 (대표 결정 2026-12-05 15:54, DSN-20261205-01 1.6). 라벨 "다크 모드" + aria-pressed 로 켜짐을 알림
              <button type="button" className="hd-toggle" aria-label={common.themeToggle} aria-pressed={theme === "dark"} onClick={onToggleTheme}>
                <Icon name={theme === "dark" ? "sun" : "moon"} size={18} tone={null} />
              </button>
            ) : null}
            {/* 언어를 바꾼 뒤 읽기 프로그램에만 알림(2.12). 토스트와 별개 */}
            <span role="status" className="sr-only">{announced ? common.langChanged : ""}</span>
          </div>
        </div>
      </header>
    </>
  );
}

// second: "product"(여울 소개) | "company"(회사 소개, 여울 화면)
export function ClosingCTA({ bg, second = "product" }) {
  const { closing } = useCopy();
  return (
    <section className={`sec bg-${bg}`}>
      <div className="wrap">
        <div className="closing on-dark">
          <div className="closing-text">
            <H2 tone="white">{closing.title}</H2>
            <Text tone="tint" className="maxw-640">{closing.body}</Text>
          </div>
          <div className="closing-btns">
            <ButtonRow>
              <Button to="contact" kind="primary" dark fullMobile>{closing.primary}</Button>
              {second === "company"
                ? <Button to="home" anchor="company" kind="secondary" dark fullMobile>{closing.secondaryCompany}</Button>
                : <Button to="product" kind="secondary" dark fullMobile>{closing.secondaryProduct}</Button>}
            </ButtonRow>
          </div>
        </div>
      </div>
    </section>
  );
}

function FooterLink({ to, anchor, children }) {
  return <li><RouteLink to={to} anchor={anchor} className="ft-link">{children}</RouteLink></li>;
}

// 메일(local<wbr>@domain) 꼴. 좁은 열에서 글자 중간이 끊기지 않게 끊을 자리를 둡니다.
function MailText({ label, addr }) {
  const [local, domain] = addr.split(/@(.*)/s);
  return <>{label}<wbr />({local}<wbr />@{domain})</>;
}

export function SiteFooter({ bg }) {
  const { common, footer } = useCopy();
  const L = footer.links;
  return (
    <footer className={`ft bg-${bg}`}>
      <div className="wrap">
        <div className="ft-top">
          <div className="ft-left">
            <Logo alt={common.logoAlt} />
            <p className="ft-motto">{footer.motto}</p>
            <dl className="ft-info">
              {footer.business.map(([k, v]) => (
                <div key={k} className="ft-row"><dt>{k}</dt><dd><LangText text={v} /></dd></div>
              ))}
              {/* P-06: CS 주소 글자는 links.csMail. v2 에서 새로 생긴 CS 주소 글자라 mailto 링크로 둠 */}
              <div className="ft-row"><dt>{footer.csLabel}</dt><dd><MailLink addr={links.csMail} size={13} /></dd></div>
              <div className="ft-row"><dt>{footer.abuseLabel}</dt><dd><MailLink addr={links.abuseMail} size={13} /></dd></div>
            </dl>
          </div>
          <div className="ft-right">
            <div className="ft-col">
              <p className="ft-gh">{footer.groups.yeoul}</p>
              <ul className="ft-list">
                <FooterLink to="product">{L.yeoulIntro}</FooterLink>
                <FooterLink to="product" anchor="checks">{L.checks}</FooterLink>
                <FooterLink to="contact">{L.adopt}</FooterLink>
                <FooterLink to="faq">{L.faq}</FooterLink>
              </ul>
            </div>
            <div className="ft-col">
              <p className="ft-gh">{footer.groups.company}</p>
              <ul className="ft-list">
                <FooterLink to="home" anchor="company">{L.company}</FooterLink>
                <FooterLink to="contact">{L.contact}</FooterLink>
                {SITE_FLAGS.footerTeamLinks ? (
                  <>
                    {/* P-16: 팀 소개 (채용 링크는 대표 결정 2026-12-05 18:50 으로 삭제) */}
                    <FooterLink to="team">{L.team}</FooterLink>
                  </>
                ) : null}
              </ul>
            </div>
            <div className="ft-col">
              <p className="ft-gh">{footer.groups.quick}</p>
              <ul className="ft-list">
                {/* P-10: 인스타그램 새 창 */}
                <li><ExternalLink href={links.instagram} label={footer.instagramLabel} className="ft-link">{L.instagram}<wbr />({links.instagramHandle})</ExternalLink></li>
                {/* P-05: 푸터 메일 링크. 주소는 links.csMail */}
                <li><a href={`mailto:${links.csMail}`} className="ft-link"><MailText label={L.mail} addr={links.csMail} /></a></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="ft-bottom">
          <span>{footer.copyright}</span>
          {/* P-13: 법률 링크. href 는 해시 경로 그대로 */}
          <span><RouteLink to="privacy" className="ft-legal">{footer.privacy}</RouteLink>{footer.legalSep}<RouteLink to="terms" className="ft-legal">{footer.terms}</RouteLink></span>
        </div>
      </div>
    </footer>
  );
}

