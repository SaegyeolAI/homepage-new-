// 사이트 안 이동 (명세 ADR-1). 해시 라우팅은 그대로 두고, 섹션 이동은 해시를 바꾸지 않고 스크롤만 합니다.
// 지금 chrome.jsx go(route, anchor) 와 같은 동작입니다.
import { createContext, useContext } from "react";

export const NavContext = createContext({ route: "home", go: () => {} });
export const useNav = () => useContext(NavContext);

const isModified = (e) => e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

// href 는 "#route" 그대로 둡니다(새 탭으로 열어도 같은 화면에 도착). 클릭하면 route 전환 + 선택적 섹션 스크롤.
export function RouteLink({ to, anchor, className, children, ...rest }) {
  const { go } = useNav();
  const onClick = (e) => {
    if (isModified(e)) return;
    e.preventDefault();
    go(to, anchor);
  };
  return <a href={`#${to}`} className={className} onClick={onClick} {...rest}>{children}</a>;
}

// 본문 바로가기: 해시를 바꾸지 않고 #main 에 초점만 옮깁니다(QA-HP-20261204-17).
export function SkipLink({ children }) {
  const onClick = (e) => {
    e.preventDefault();
    const main = document.getElementById("main");
    if (main) main.focus();
  };
  return <a className="skip" href="#main" onClick={onClick}>{children}</a>;
}

// 새 창 외부 링크 (P-07, P-10). rel 에 noopener noreferrer.
export function ExternalLink({ href, label, className, children }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className={className}>{children}</a>;
}
