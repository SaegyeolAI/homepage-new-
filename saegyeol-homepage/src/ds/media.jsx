// 이미지 자리표시와 브라우저 창 틀 (gen_boards.py placeholder(), browser()).
// 들어갈 이미지 파일이 아직 없어 시안처럼 자리표시를 그립니다. fname 이 들어갈 이미지 이름입니다.
import { Icon } from "./icons.jsx";
import { common } from "../content/copy.ko.js";

// height: ph-200-240(보고서 카드), ph-280-380(여울 히어로)
export function Placeholder({ fname, desc, height }) {
  return (
    <div role="img" aria-label={common.placeholderLabel(desc)} className={`ph ${height}`}>
      <Icon name="image" size={28} tone="reef" />
      <span className="ph-badge">{common.placeholderBadge}</span>
      <span className="ph-file">{fname}</span>
      <span className="ph-desc">{desc}</span>
    </div>
  );
}

export function BrowserDots() {
  return (
    <div className="bw-dots">
      <span className="bw-dot" /><span className="bw-dot" /><span className="bw-dot" />
    </div>
  );
}

export function BrowserFrame({ children, url }) {
  return (
    <div className="bw">
      <div className="bw-bar">
        <BrowserDots />
        <div className={url ? "bw-url has-url" : "bw-url"}>{url || null}</div>
      </div>
      <div className="bw-body">{children}</div>
    </div>
  );
}
