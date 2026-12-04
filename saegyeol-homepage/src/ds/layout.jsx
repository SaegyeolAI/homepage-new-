// 틀 부품. gen_boards.py section(), wrap(), twocol(), flexrow(), card(), badge() 와 1:1.
export function Section({ id, bg = "white", className = "", children }) {
  return (
    <section id={id} className={`sec bg-${bg} ${className}`.trim()}>
      <div className="wrap">{children}</div>
    </section>
  );
}
// variant: 섹션마다 간격·기준 폭이 달라 CSS 변수 묶음 클래스로 고릅니다(tc-hero, tc-problem ...).
export function TwoCol({ variant, left, right }) {
  return (
    <div className={`tc tc-${variant}`}>
      <div className="tc-l">{left}</div>
      <div className="tc-r">{right}</div>
    </div>
  );
}
// basis: 240, 300, 400
export function FlexRow({ basis = 240, items }) {
  return (
    <div className={`fr fr-${basis}`}>
      {items.map(([key, node]) => <div key={key} className="fr-i">{node}</div>)}
    </div>
  );
}
export function Card({ pad = 24, full = false, className = "", children }) {
  return <div className={`card pad-${pad} ${full ? "w-full" : ""} ${className}`.replace(/\s+/g, " ").trim()}>{children}</div>;
}
// kind: confirmed, review, notfound, unchecked, urgent, free, chip-confirmed, chip-tide
export function Badge({ kind, children }) {
  return <span className={`badge badge-${kind}`}>{children}</span>;
}
