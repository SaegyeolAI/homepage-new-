// 버튼 모양 링크 (gen_boards.py btn, btn_row). kind: primary, secondary / dark: 어두운 면 위 / fullMobile: 783px 이하에서 폭 100%
import { Icon } from "./icons.jsx";
import { RouteLink } from "./route.jsx";

export function Button({ to, anchor, kind = "primary", dark = false, fullMobile = false, arrow = true, children }) {
  const cls = `btn btn-${kind}${dark ? "-dark" : ""}${fullMobile ? " btn-fm" : ""}`;
  return (
    <RouteLink to={to} anchor={anchor} className={cls}>
      {children}{arrow ? <Icon name="arrow" size={18} tone={null} /> : null}
    </RouteLink>
  );
}
export function ButtonRow({ children }) {
  return <div className="btn-row">{children}</div>;
}
