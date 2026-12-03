import json, sys, os
from playwright.sync_api import sync_playwright
OUT = "/home/claude/homepage-work/canvas/project"
boards = {"Main":1440,"Product":1440,"Contact":1440,"FAQ":1440,"Main-mobile":390,"Product-mobile":390,"FAQ-mobile":390}
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=True)
    for n, w in boards.items():
        pg = b.new_page(viewport={"width": w, "height": 900})
        pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith("file:") else r.abort())
        pg.goto("file://" + os.path.join(OUT, n + ".dc.html"))
        pg.wait_for_timeout(300)
        h = pg.evaluate("document.querySelector('[data-board-root]').getBoundingClientRect().height")
        ow = pg.evaluate("""(()=>{const r=document.querySelector('[data-board-root]');const W=r.getBoundingClientRect().right;
          return [...r.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>W+1).slice(0,5).map(e=>e.tagName+' '+(e.textContent||'').slice(0,30))})()""")
        h1 = pg.evaluate("[...document.querySelectorAll('h1')].map(e=>Math.round(e.getBoundingClientRect().height))")
        res[n] = {"h": round(h), "overflow": ow, "h1": h1}
    b.close()
print(json.dumps(res, ensure_ascii=False, indent=1))
heights = {n: int((v["h"] + 40) // 10 * 10 + 10) for n, v in res.items()}
json.dump(heights, open(os.path.join(OUT, "_heights.json"), "w"))
