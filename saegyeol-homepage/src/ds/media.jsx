// 제품 화면 그림과 브라우저 창 틀 (gen_boards.py browser()).
// 여울 실제 화면 3장(HP-FE-03)은 Screenshot 으로 넣습니다. 이미지 이름: yeoul-consent.png, yeoul-report-expert.png, yeoul-report-nonexpert.png
// src·srcSet·sizes 는 src/content/shots.js 값(경로 그대로), alt 는 copy.ko.js·copy.en.js 에서만 받습니다. width·height 속성으로 자리를 먼저 잡아 CLS 를 막습니다.
// priority: 첫 화면 그림이면 eager + fetchpriority high, 아니면 lazy. 다크에서도 filter 를 쓰지 않습니다(디자인 명세 1.4).
export function Screenshot({ src, srcSet, sizes, alt, width, height, priority = false }) {
  return (
    <img className="shot" src={src} srcSet={srcSet} sizes={sizes} alt={alt} width={width} height={height}
      loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />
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
