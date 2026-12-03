# 새결 홈페이지 v2 초안 아트보드 생성기 (디자인팀 팀원 작성, 코드 반영 전 시안용)
# 출력: /home/claude/homepage-work/canvas/project/*.dc.html, _boards.json
import json, os, sys

OUT = "/home/claude/homepage-work/canvas/project"

# ---- 토큰 (디자인 시스템 v5.0 3장) ----
NAVY = "#0F2742"; DEEP = "#081A2E"; NAVY_H = "#1E3A5C"; TIDE = "#2563C4"; SURF = "#6FA3E8"
TINT = "#E6EEFA"; FOAM = "#F5F8FB"; MIST = "#E3EAF2"; MUTED = "#EDF1F5"; REEF = "#56667A"
RED = "#C8323A"; WHITE = "#FFFFFF"
FONT = "Pretendard Variable, Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif"
MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"

HEIGHTS = {}
if os.path.exists(os.path.join(OUT, "_heights.json")):
    HEIGHTS = json.load(open(os.path.join(OUT, "_heights.json")))

# ---- 아이콘 (Lucide 꼴, stroke 1.5px) ----
ICONS = {
    "arrow": '<path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path>',
    "moon": '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>',
    "globe": '<circle cx="12" cy="12" r="10"></circle><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path><path d="M2 12h20"></path>',
    "filecheck": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="m9 15 2 2 4-4"></path>',
    "clipboard": '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="m9 14 2 2 4-4"></path>',
    "search": '<circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path>',
    "filetext": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path>',
    "refresh": '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path><path d="M8 16H3v5"></path>',
    "user": '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>',
    "minus": '<circle cx="12" cy="12" r="10"></circle><path d="M8 12h8"></path>',
    "upload": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><path d="m17 8-5-5-5 5"></path><path d="M12 3v12"></path>',
    "image": '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"></rect><circle cx="9" cy="9" r="2"></circle><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"></path>',
    "loader": '<path d="M21 12a9 9 0 1 1-6.219-8.56"></path>',
    "alert": '<circle cx="12" cy="12" r="10"></circle><path d="M12 8v4"></path><path d="M12 16h.01"></path>',
    "ok": '<circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path>',
    "mail": '<rect width="20" height="16" x="2" y="4" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>',
}

def ic(name, size=20, color=NAVY):
    return (f'<svg aria-hidden="true" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" '
            f'stroke="{color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" '
            f'style="flex:none;display:block">{ICONS[name]}</svg>')

# ---- 타입 스케일 (4.3 웹 스케일) ----
def T(m):
    if m:
        return dict(hero=30, h2=22, h3=17, body=15, lead=16, cap=13, pad=64, gx=20)  # 리더 검수: 모바일은 히어로를 4.3 h1 범위, 섹션 제목을 h2 범위로 한 단계씩 낮춤
    return dict(hero=44, h2=30, h3=18, body=16, lead=16, cap=13, pad=96, gx=32)  # 리더 검수: lead 17px은 4.3 body 범위(14~16px) 밖이라 16px

def wrap(inner, m):
    t = T(m)
    return f'<div style="max-width:1200px;margin:0 auto;padding:0 {t["gx"]}px;box-sizing:border-box">{inner}</div>'

def section(inner, bg, m, sid=None, extra=""):
    t = T(m)
    idattr = f' id="{sid}"' if sid else ""
    return (f'<section{idattr} style="background:{bg};padding:{t["pad"]}px 0;{extra}">'
            f'{wrap(inner, m)}</section>')

# 대표 지시(2026-12-03): 제목 위 파란색 카테고리 라벨(Eyebrow)은 쓰지 않습니다. label() 함수 삭제.

def h2(text, m, color=NAVY, mb=16):
    t = T(m)
    lh = round(t["h2"] * 1.35)
    return (f'<h2 style="margin:0 0 {mb}px;font-size:{t["h2"]}px;line-height:{lh}px;font-weight:700;'
            f'letter-spacing:-0.02em;color:{color};text-wrap:balance">{text}</h2>')

def h3(text, m, color=NAVY, mb=8):
    t = T(m)
    return (f'<h3 style="margin:0 0 {mb}px;font-size:{t["h3"]}px;line-height:{round(t["h3"]*1.45)}px;'
            f'font-weight:600;color:{color};text-wrap:balance">{text}</h3>')

def p(text, m, color=NAVY, mb=0, size=None, maxw=None):
    t = T(m)
    s = size or t["body"]
    mw = f"max-width:{maxw}px;" if maxw else ""
    return (f'<p style="margin:0 0 {mb}px;font-size:{s}px;line-height:{round(s*1.7)}px;color:{color};'
            f'{mw}text-wrap:pretty">{text}</p>')

def cap(text, mb=0, color=REEF):
    return f'<p style="margin:0 0 {mb}px;font-size:13px;line-height:20px;color:{color};text-wrap:pretty">{text}</p>'

def mono(text, color=NAVY, size=14):
    return (f'<span style="font-family:{MONO};font-size:{size}px;color:{color};word-break:normal;'
            f'overflow-wrap:anywhere">{text}</span>')

def btn(text, href, kind="primary", m=False, dark=False, full=False, arrow=True):
    h = 48
    w = "width:100%;justify-content:center;" if full else ""
    if kind == "primary":
        bg, fg, bd = (WHITE, NAVY, WHITE) if dark else (NAVY, WHITE, NAVY)
    else:
        bg, fg, bd = ("transparent", WHITE, SURF) if dark else (WHITE, NAVY, REEF)
    a = ic("arrow", 18, fg) if arrow else ""
    return (f'<a href="{href}" style="display:inline-flex;align-items:center;gap:8px;{w}box-sizing:border-box;'
            f'min-height:{h}px;padding:0 20px;border-radius:8px;background:{bg};color:{fg};'
            f'border:1px solid {bd};font-size:16px;font-weight:600;text-decoration:none;white-space:nowrap">'
            f'{text}{a}</a>')

def btn_row(btns, m):
    if m:
        return '<div style="display:flex;flex-direction:column;gap:12px">' + "".join(btns) + '</div>'
    return '<div style="display:flex;flex-wrap:wrap;gap:12px">' + "".join(btns) + '</div>'

def placeholder(fname, desc, height, m=False, note=None):
    """자리표시 상자. fname = 들어갈 이미지 파일 이름."""
    n = f'<span style="font-size:12px;line-height:18px;color:{REEF}">{note}</span>' if note else ""
    return (f'<div role="img" aria-label="자리표시: {desc}" style="height:{height}px;box-sizing:border-box;'
            f'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;'
            f'padding:16px;text-align:center;background:{WHITE};border:1px solid {MIST};border-radius:8px">'
            f'{ic("image", 28, REEF)}'
            f'<span style="font-size:12px;line-height:16px;font-weight:600;color:{TIDE};'
            f'background:{TINT};padding:2px 8px;border-radius:9999px">자리표시</span>'
            f'<span style="font-family:{MONO};font-size:13px;line-height:18px;color:{NAVY}">{fname}</span>'
            f'<span style="font-size:13px;line-height:20px;color:{REEF};max-width:420px">{desc}</span>{n}</div>')

def browser(fname, desc, height, m=False):
    """웹 화면 프레임 (안개 테두리 브라우저 창, v5.0 5.2)."""
    dots = "".join(f'<span style="width:10px;height:10px;border-radius:9999px;background:{MIST};display:block"></span>' for _ in range(3))
    bar = (f'<div style="display:flex;align-items:center;gap:12px;height:36px;padding:0 16px;'
           f'background:{FOAM};border-bottom:1px solid {MIST}">'
           f'<div style="display:flex;gap:6px">{dots}</div>'
           f'<div style="flex:1;height:20px;border-radius:6px;background:{WHITE};border:1px solid {MIST}"></div></div>')
    return (f'<div style="border:1px solid {MIST};border-radius:12px;overflow:hidden;background:{WHITE};'
            f'box-shadow:0 8px 24px rgba(15, 39, 66, 0.12)">{bar}'
            f'<div style="padding:12px;background:{FOAM}">{placeholder(fname, desc, height, m)}</div></div>')

def logo_ph(w, h, note="logo.png"):
    # 이미지 이름: logo.png (자리표시)
    return (f'<span role="img" aria-label="새결 로고 자리표시" style="display:inline-flex;align-items:center;'
            f'justify-content:center;width:{w}px;height:{h}px;box-sizing:border-box;border:1px solid {MIST};'
            f'border-radius:8px;background:{WHITE};font-family:{MONO};font-size:12px;color:{REEF}">{note}</span>')

# ---- 공통: 헤더 ----
# 리더 검수: 원고 1-2, 1-3대로 문의는 홈 #contact로 보냅니다. Contact 보드는 상태 명세용입니다.
CONTACT = "Main.dc.html#contact"
# 대표 지시(12-03 15:12): 회사 소개는 홈으로 옮기고(로고 = 홈), 자주 묻는 질문을 따로 뺌
NAV = [("여울", "Product.dc.html", "product"), ("자주 묻는 질문", "FAQ.dc.html", "faq"), ("문의", CONTACT, "contact")]

def header(active, m):
    t = T(m)
    links = []
    for text, href, key in NAV:
        cur = ' aria-current="page"' if key == active else ""
        col = TIDE if key == active else NAVY
        ub = f"border-bottom:2px solid {TIDE};" if key == active else "border-bottom:2px solid transparent;"
        links.append(f'<a href="{href}"{cur} style="display:inline-flex;align-items:center;min-height:44px;'
                     f'padding:0 {8 if m else 12}px;font-size:{15}px;font-weight:600;color:{col};'
                     f'text-decoration:none;{ub}box-sizing:border-box">{text}</a>')
    toggle = (f'<button type="button" aria-label="화면 모드 전환" style="display:inline-flex;align-items:center;'
              f'justify-content:center;width:44px;height:44px;border-radius:8px;border:1px solid {MIST};'
              f'background:{WHITE};cursor:pointer;padding:0">{ic("moon", 18)}</button>')
    home = "Main-mobile.dc.html" if m else "Main.dc.html"
    brand = (f'<a href="{home}" aria-label="새결 홈" style="display:inline-flex;align-items:center;gap:12px;min-height:44px;'  # 리더 검수: 터치 영역 44px
             f'text-decoration:none;color:{NAVY}">{logo_ph(88 if m else 96, 32)}'
             f'<span style="font-size:17px;font-weight:700;color:{NAVY}">새결</span></a>')
    navlist = f'<nav aria-label="주 메뉴" style="display:flex;flex-wrap:wrap;align-items:center;gap:{0 if m else 8}px">{"".join(links)}</nav>'
    if m:
        inner = (f'<div style="display:flex;align-items:center;justify-content:space-between;height:60px">{brand}{toggle}</div>'
                 f'<div style="border-top:1px solid {MIST};margin:0 -{t["gx"]}px;padding:0 {t["gx"] - 8}px">{navlist}</div>')
    else:
        inner = (f'<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;'
                 f'gap:16px;min-height:72px">{brand}<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">'
                 f'{navlist}{toggle}</div></div>')
    return f'<header style="background:{WHITE};border-bottom:1px solid {MIST}">{wrap(inner, m)}</header>'

# ---- 공통: 마무리 CTA (원고 2-1) ----
def closing(bg, m, second=("여울 소개", "Product.dc.html")):
    t = T(m)
    contact = CONTACT
    inner = (f'<div data-dark="1" style="background:{NAVY};border-radius:16px;padding:{40 if m else 64}px {24 if m else 64}px;'
             f'display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:32px">'
             f'<div style="flex:1 1 520px;min-width:0">'
             f'{h2("점검할 서비스가 있다면 알려 주십시오.", m, WHITE)}'
             f'{p("서비스 주소와 문의 내용을 보내 주십시오. 여울로 점검할 수 있는 서비스인지부터 확인해 드립니다.", m, TINT, maxw=640)}</div>'
             f'<div style="flex:0 1 auto;{"width:100%" if m else ""}">'
             f'{btn_row([btn("점검 문의", contact, "primary", m, dark=True, full=m), btn(second[0], second[1], "secondary", m, dark=True, full=m)], m)}</div></div>')
    return section(inner, bg, m)

# ---- 공통: 푸터 (원고 2-2) ----
def footer(bg, m):
    t = T(m)
    info = [("회사명", "새결 (Saegyeol)"), ("대표자", "황지후"), ("사업자등록번호", "101-30-53151"),
            ("주소", "부산광역시 해운대구 좌동순환로8번길 78"),
            ("문의", mono("contactsaegyeol@saegyeol.ai.kr", NAVY, 13)), ("보안 및 악용 신고", mono("watson@saegyeol.ai.kr", NAVY, 13))]
    rows = "".join(f'<div style="display:flex;gap:12px;font-size:13px;line-height:20px">'
                   f'<dt style="flex:none;width:104px;color:{REEF}">{k}</dt><dd style="margin:0;color:{NAVY};min-width:0">{v}</dd></div>'
                   for k, v in info)
    left = (f'<div style="flex:1 1 360px;min-width:0">{logo_ph(96, 32)}'
            f'<p style="margin:16px 0 16px;font-size:14px;font-weight:600;color:{NAVY}">Think Better Act Smarter</p>'
            f'<dl style="margin:0;display:flex;flex-direction:column;gap:6px">{rows}</dl></div>')
    groups = [("여울", [("여울 소개", "Product.dc.html"), ("점검 항목", "Product.dc.html#checks"), ("도입 문의", "Contact.dc.html"), ("자주 묻는 질문", "FAQ.dc.html")]),
              ("새결", [("회사 소개", "Main.dc.html"), ("문의", CONTACT)]),
              ("바로가기", [("Instagram<wbr>(@saegyeol_official)", "https://www.instagram.com/saegyeol_official"),
                          ("메일<wbr>(contactsaegyeol<wbr>@saegyeol.ai.kr)", "mailto:contactsaegyeol@saegyeol.ai.kr")])]  # 리더 검수: 좁은 열에서 글자 중간이 끊기지 않게 끊을 자리 지정
    cols = ""
    for g, items in groups:
        lis = "".join(f'<li><a href="{h}" style="display:inline-block;padding:4px 0;font-size:14px;line-height:22px;color:{NAVY};'
                      f'text-decoration:none;overflow-wrap:break-word">{x}</a></li>' for x, h in items)
        cols += (f'<div style="min-width:0"><p style="margin:0 0 8px;font-size:13px;font-weight:600;color:{REEF}">{g}</p>'
                 f'<ul style="list-style:none;margin:0;padding:0">{lis}</ul></div>')
    ncol = 1 if m else 3
    right = (f'<div style="flex:2 1 600px;min-width:0;display:grid;grid-template-columns:repeat({ncol}, minmax(0, 1fr));gap:24px">{cols}</div>')
    bottom = (f'<div style="margin-top:40px;padding-top:20px;border-top:1px solid {MIST};display:flex;flex-wrap:wrap;'
              f'justify-content:space-between;gap:12px;font-size:13px;line-height:20px;color:{REEF}">'
              f'<span>© 2026 Saegyeol. All rights reserved.</span>'
              f'<span><a href="#privacy" style="color:{REEF}">개인정보처리방침</a> · <a href="#terms" style="color:{REEF}">이용약관</a></span></div>')
    inner = f'<div style="display:flex;flex-wrap:wrap;gap:40px">{left}{right}</div>{bottom}'
    return f'<footer style="background:{bg};border-top:1px solid {MIST};padding:{48 if m else 64}px 0 32px">{wrap(inner, m)}</footer>'

def head_block(title, body_html, m, maxw=760):
    return f'<div style="max-width:{maxw}px">{h2(title, m)}{body_html}</div>'

def card(inner, bg=WHITE, pad=24, extra=""):
    return f'<div style="background:{bg};border:1px solid {MIST};border-radius:12px;padding:{pad}px;box-sizing:border-box;{extra}">{inner}</div>'

def flexrow(children, gap=24, basis=240):
    items = "".join(f'<div style="flex:1 1 {basis}px;min-width:0;display:flex">{c}</div>' for c in children)
    return f'<div style="display:flex;flex-wrap:wrap;gap:{gap}px">{items}</div>'

def twocol(left, right, m, gap=64, lb=420, rb=480):
    if m:
        return f'<div style="display:flex;flex-direction:column;gap:32px">{left}{right}</div>'
    return (f'<div style="display:flex;flex-wrap:wrap;gap:{gap}px;align-items:flex-start">'
            f'<div style="flex:1 1 {lb}px;min-width:0">{left}</div><div style="flex:1 1 {rb}px;min-width:0">{right}</div></div>')

# ================= 홈 =================
CHECK_CARDS = [
    ("01", "다른 회원 정보 조회", "한 회원 계정으로 다른 회원의 정보를 조회할 수 있는지 확인합니다."),
    ("02", "관리자 기능 접근", "일반 회원 계정으로 관리자 화면이나 기능에 접근할 수 있는지 봅니다. 접근 가능 여부만 검증하며, 관리자 기능은 실행하지 않습니다."),
    ("03", "로그인 없이 열리는 경로", "로그인이 필요한 화면이나 미보호 API 경로가 인증 없이 열리는지 확인합니다."),
    ("04", "SQL 인젝션", "입력값으로 DB 쿼리를 조작할 수 있는지 조회 요청만으로 확인합니다."),
]

# 대표 지시(12-03 15:12): 옛 홈 히어로(보고서 화면 자리표시)는 여울 히어로와 겹쳐 삭제. H1 문장은 여울 소개 섹션 제목으로 옮김

def home_what(m):
    prod = "Product-mobile.dc.html" if m else "Product.dc.html"
    head = head_block("소스 코드 없이 웹서비스의 보안 취약점을 점검합니다.",
                      p("새결의 점검 서비스 여울은 소유권이 확인된 웹서비스를 자동으로 점검하고, 수정 방법까지 한국어 보고서로 정리해 드립니다.", m, NAVY, 16)
                      + p("서비스 주소를 등록하고 발급된 확인 파일을 서비스에 올리면 운영자 인증이 완료되고, 그때부터 점검을 시작할 수 있습니다. 결과 보고서에는 문제 내용과 조치 시급도, AI 코딩 도구에 붙여 넣을 수정 요청문이 함께 담깁니다.", m, REEF), m)
    cards = []
    for n, tt, body in CHECK_CARDS:
        cards.append(f'<a href="{prod}#checks" style="display:flex;flex-direction:column;width:100%;box-sizing:border-box;'
                     f'background:{WHITE};border:1px solid {MIST};border-radius:12px;padding:24px;text-decoration:none;color:{NAVY}">'
                     f'<span style="font-family:{MONO};font-size:13px;font-weight:600;color:{TIDE};margin-bottom:16px">{n}</span>'
                     f'{h3(tt, m)}{p(body, m, REEF, 16, 15)}'
                     f'<span style="margin-top:auto">{ic("arrow", 18, TIDE)}</span></a>')
    inner = (f'{head}<div style="margin-top:40px">{flexrow(cards, 16, 240)}</div>'
             f'<div style="margin-top:32px">{btn("여울 소개", prod, "secondary", m, full=m)}</div>')
    return section(inner, WHITE, m)

def home_principle(m):
    prod = "Product-mobile.dc.html" if m else "Product.dc.html"
    left = f'{h2("여울은 조회 요청만 보냅니다.", m, mb=0)}'
    right = (p("여울은 점검 대상의 데이터를 생성, 수정, 삭제하지 않습니다. 조회 요청과 테스트 계정 로그인만 실행합니다.", m, NAVY, 16)
             + p("판정은 정해진 규칙에 따릅니다. 응답에 증거가 남은 경우에만 \"확정\"으로 기록하며, AI의 판단만으로는 확정하지 않습니다.", m, NAVY, 24)
             + f'<a href="{prod}#limits" style="display:inline-flex;align-items:center;gap:6px;min-height:44px;font-size:16px;'
               f'font-weight:600;color:{TIDE};text-decoration:underline;text-underline-offset:3px">점검 범위와 제한 보기{ic("arrow", 16, TIDE)}</a>')
    return section(twocol(left, right, m), FOAM, m)

# 대표 지시(12-03 15:12): "여울은 모의해킹 특화 기업 새결이 만듭니다." 배너 삭제(회사 소개가 홈 위에 있음)

def field_label(fid, text):
    return f'<label for="{fid}" style="display:block;margin:0 0 8px;font-size:14px;line-height:22px;font-weight:600;color:{NAVY}">{text}</label>'

def input_box(fid, ph, m, kind="input", err=False):
    bd = f"1.5px solid {RED}" if err else f"1px solid {REEF}"
    base = (f'width:100%;box-sizing:border-box;border:{bd};border-radius:8px;background:{WHITE};'
            f'font-family:{FONT};font-size:15px;line-height:22px;color:{NAVY};padding:10px 12px;')
    if kind == "textarea":
        return f'<textarea id="{fid}" name="{fid}" rows="5" required="required" aria-describedby="{fid}-help" placeholder="{ph}" style="{base}min-height:132px;resize:vertical"></textarea>'
    typ = "email" if fid.endswith("email") else "text"
    ac = "email" if typ == "email" else "name"
    inv = f' aria-invalid="true" aria-describedby="{fid}-err"' if err else ""
    return f'<input id="{fid}" name="{fid}" type="{typ}" autocomplete="{ac}" required="required"{inv} placeholder="{ph}" style="{base}height:44px" />'

def dropzone(fid, err=False):
    bd = f"1.5px dashed {RED}" if err else f"1px dashed {REEF}"
    return (f'<label for="{fid}" style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:20px 16px;'
            f'border:{bd};border-radius:8px;background:{FOAM};text-align:center;cursor:pointer">{ic("upload", 22, REEF)}'
            f'<span style="font-size:14px;line-height:22px;color:{NAVY}">파일을 선택하거나 여기로 끌어다 놓으십시오</span>'
            f'<span style="font-size:12px;line-height:18px;color:{REEF}">PDF, PPT, DOC, ZIP, 이미지 (최대 4.5MB)</span></label>'
            f'<input id="{fid}" name="{fid}" type="file" style="position:absolute;width:1px;height:1px;margin:-1px;'
            f'overflow:hidden;clip:rect(0 0 0 0);border:0;padding:0" />')

def contact_form(m, prefix="cf"):
    g = lambda c: f'<div style="display:flex;flex-direction:column">{c}</div>'
    body = (
        g(field_label(f"{prefix}-name", "이름") + input_box(f"{prefix}-name", "홍길동", m))
        + g(field_label(f"{prefix}-email", "이메일") + input_box(f"{prefix}-email", "you@company.kr", m))
        + g(field_label(f"{prefix}-msg", "문의 내용") + input_box(f"{prefix}-msg", "점검할 서비스 주소와 문의 내용을 적어 주십시오.", m, "textarea")
            + f'<p id="{prefix}-msg-help" style="margin:8px 0 0;font-size:13px;line-height:20px;color:{REEF}">토큰과 비밀번호는 적지 마십시오. 테스트 계정 비밀번호도 마찬가지입니다.</p>')
        + g(f'<p style="margin:0 0 8px;font-size:14px;line-height:22px;font-weight:600;color:{NAVY}">첨부파일 (선택)</p>'
            + f'<div style="position:relative">{dropzone(f"{prefix}-file")}</div>'
            + cap("4.5MB를 넘는 파일은 contactsaegyeol@saegyeol.ai.kr로 메일에 첨부해 보내 주십시오.").replace('margin:0 0 0px', 'margin:8px 0 0'))
        + f'<div style="display:flex;flex-direction:column;gap:10px">'
          f'<p style="margin:0;display:flex;align-items:center;gap:6px;font-size:13px;line-height:20px;color:{REEF}">{ic("mail", 16, REEF)}contactsaegyeol@saegyeol.ai.kr로 전송됩니다</p>'
          f'<button type="submit" style="display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:48px;'
          f'border-radius:8px;border:1px solid {NAVY};background:{NAVY};color:{WHITE};font-family:{FONT};font-size:16px;font-weight:600;cursor:pointer">문의 제출</button></div>'
    )
    return (f'<form aria-label="점검 문의 양식" style="background:{WHITE};border:1px solid {MIST};border-radius:16px;'
            f'padding:{20 if m else 32}px;display:flex;flex-direction:column;gap:20px">{body}</form>')

def contact_section(m, bg=FOAM, prefix="cf"):
    rows = [("문의", mono("contactsaegyeol@saegyeol.ai.kr", NAVY, 14)), ("보안 및 악용 신고", mono("watson@saegyeol.ai.kr", NAVY, 14)),
            ("문의 유형", "여울 점검 문의, 모의해킹 및 레드티밍 문의, 기타 문의")]
    tbl = "".join(f'<div style="display:flex;flex-wrap:wrap;gap:4px 16px;padding:16px 0;border-top:1px solid {MIST}">'
                  f'<dt style="flex:0 0 112px;font-size:14px;line-height:22px;color:{REEF}">{k}</dt>'
                  f'<dd style="margin:0;flex:1 1 200px;min-width:0;font-size:15px;line-height:22px;color:{NAVY}">{v}</dd></div>' for k, v in rows)
    left = (f'{h2("점검 문의는 메일이나 아래 양식으로 보내 주십시오.", m)}'
            f'{p("점검할 서비스 주소와 문의 내용을 적어 주십시오. 확인 후 메일로 회신드립니다.", m, REEF, 32)}'
            f'<dl style="margin:0;border-bottom:1px solid {MIST}">{tbl}</dl>'
            f'<p style="margin:16px 0 0;font-size:13px;line-height:21px;color:{REEF};text-wrap:pretty">동의하지 않은 점검 요청이 여울에서 들어온 것으로 보이면 '
            f'{mono("watson@saegyeol.ai.kr", REEF, 13)}로 신고해 주십시오. 해당 호스트와 발생 상황을 알려 주시면, 확인 후 그 호스트에 대한 점검을 중단합니다.</p>')
    return section(twocol(left, contact_form(m, prefix), m, gap=64, lb=400, rb=480), bg, m, sid="contact")

def page(title, body, w, h, m):
    root_style = (f"width:390px;" if m else "width:100%;") + (
        f"font-family:{FONT};color:{NAVY};background:{WHITE};word-break:keep-all;overflow-wrap:break-word;"
        f"font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased")
    props = json.dumps({"$preview": {"width": w, "height": h}}, ensure_ascii=False)
    return f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700&amp;family=JetBrains+Mono:wght@400;600&amp;display=swap">
<style>
body{{margin:0}}
a{{color:#2563C4}}a:hover{{color:#0F2742}}
a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible{{outline:2px solid #2563C4;outline-offset:2px}}
[data-dark] a:focus-visible{{outline-color:#6FA3E8}}
</style>
</helmet>
<div data-board-root="1" style="{root_style}">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''

# ================= 홈 (대표 지시 12-03 17:22: 첫 화면 겸 회사·제품 소개로 전면 개편, 5개 섹션) =================
CONFIRM = "#B42318"; CONFIRM_BG = "#FDE8E7"  # v5.0 3장 확정 상태색

def report_mock(m):
    """히어로 시각 영역: 비개발자 전용 보고서 핵심 요약을 HTML로 그린 예시 (이미지 없음, 예시 값은 가상)."""
    dots = "".join(f'<span style="width:10px;height:10px;border-radius:9999px;background:{MIST};display:block"></span>' for _ in range(3))
    bar = (f'<div style="display:flex;align-items:center;gap:12px;height:36px;padding:0 16px;background:{FOAM};border-bottom:1px solid {MIST}">'
           f'<div style="display:flex;gap:6px">{dots}</div>'
           f'<div style="flex:1;min-width:0;height:22px;border-radius:6px;background:{WHITE};border:1px solid {MIST};'
           f'display:flex;align-items:center;padding:0 10px;font-family:{MONO};font-size:11px;color:{REEF};overflow:hidden;white-space:nowrap">yeoul.saegyeol.ai.kr/report</div></div>')
    top = (f'<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:16px">'
           f'<div><p style="margin:0;font-size:12px;line-height:18px;color:{REEF}">비개발자 전용 보고서</p>'
           f'<p style="margin:2px 0 0;font-family:{MONO};font-size:13px;line-height:20px;font-weight:600;color:{NAVY}">shop.example.com</p></div>'
           f'<div style="display:flex;gap:6px;flex-wrap:wrap">{badge("확정 1건", CONFIRM, CONFIRM_BG)}{badge("찾지 못함 3건", TIDE, TINT)}</div></div>')
    chip = lambda k, v: (f'<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:9999px;'
                         f'background:{FOAM};border:1px solid {MIST};font-size:12px;line-height:18px;color:{REEF}">{k}'
                         f'<span style="font-family:{MONO};color:{NAVY}">{v}</span></span>')
    finding = (f'<div style="background:{WHITE};border:1px solid {MIST};border-left:4px solid {CONFIRM};border-radius:12px;padding:16px;margin-bottom:12px">'
               f'<p style="margin:0 0 4px;font-size:15px;line-height:22px;font-weight:600;color:{NAVY}">다른 회원의 주문 정보가 보입니다</p>'
               f'<p style="margin:0 0 12px;font-size:13px;line-height:20px;color:{REEF}">일반 회원 계정으로 다른 회원의 주문 상세를 조회할 수 있었습니다.</p>'
               f'<p style="margin:0 0 6px;font-size:12px;line-height:18px;font-weight:600;color:{NAVY}">노출된 정보</p>'
               f'<div style="display:flex;flex-wrap:wrap;gap:6px">{chip("이름", "박**")}{chip("연락처", "010-****-5678")}{chip("주소", "서울시 **구")}</div></div>')
    prompt = (f'<div data-dark="1" style="background:{NAVY};border-radius:12px;padding:16px">'
              f'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">'
              f'<span style="font-size:12px;line-height:18px;font-weight:600;color:{TINT}">AI 코딩 도구용 수정 요청문</span>'
              f'<span style="font-size:12px;line-height:18px;color:{SURF};border:1px solid {NAVY_H};border-radius:6px;padding:2px 8px">복사</span></div>'
              f'<p style="margin:0;font-family:{MONO};font-size:12px;line-height:20px;color:{WHITE};white-space:pre-wrap;overflow-wrap:anywhere">'
              f'GET /api/orders/{{id}} 응답 전에 요청한 사용자가 그 주문을 볼 권한이 있는지 확인하는 검사를 추가하십시오. 권한이 없으면 403을 반환하고, 이 경우를 확인하는 테스트도 작성하십시오.</p></div>')
    note = f'<p style="margin:12px 0 0;font-size:12px;line-height:18px;color:{REEF}">화면 예시입니다. 값은 가상의 서비스 기준입니다.</p>'
    return (f'<div role="img" aria-label="여울 비개발자 전용 보고서 예시: 확정 1건, 마스킹된 노출 정보, AI 코딩 도구용 수정 요청문" '
            f'style="border:1px solid {MIST};border-radius:12px;overflow:hidden;background:{WHITE};box-shadow:0 8px 24px rgba(15, 39, 66, 0.12)">{bar}'
            f'<div style="padding:{16 if m else 20}px;background:{FOAM}">{top}{finding}{prompt}</div></div>{note}')

def home_hero(m):
    t = T(m)
    prod = "Product.dc.html"
    left = (f'<h1 style="margin:0 0 20px;font-size:{t["hero"]}px;line-height:{round(t["hero"]*1.3)}px;font-weight:700;'
            f'letter-spacing:-0.02em;color:{NAVY};text-wrap:balance">코드를 직접 뒤지지 않고, 배포된 웹서비스의 보안 허점을 확인합니다.</h1>'
            f'{p("새결이 만든 여울은 소유권이 확인된 서비스만 비파괴 방식으로 점검하고, AI 코딩 도구에 바로 적용할 수정 요청문까지 한국어 보고서로 정리합니다.", m, REEF, 32, t["lead"], 600)}'
            f'{btn_row([btn("여울 살펴보기", prod, "primary", m, full=m), btn("점검 문의", "#contact", "secondary", m, full=m)], m)}')
    return section(twocol(left, report_mock(m), m, gap=56, lb=520, rb=480), FOAM, m)

GAPS = [
    ("보안을 따로 맡을 사람이 없습니다.", "작은 팀은 기능을 만든 사람이 배포와 운영까지 맡습니다. 보안 점검은 늘 다음 순서로 밀립니다."),
    ("외부 모의해킹은 비싸고 오래 걸립니다.", "일정을 잡고 보고서를 받기까지 시간이 걸리고, 비용도 작은 팀에게는 부담입니다. 배포가 잦으면 결과가 나올 즈음 코드가 이미 바뀌어 있습니다."),
    ("권한 확인이 빠진 API가 그대로 배포됩니다.", "AI 코딩 도구로 만든 API는 잘 동작합니다. 다만 요청한 사람에게 그 데이터를 볼 권한이 있는지 확인하는 코드는 빠지기 쉽고, 화면에서는 티가 나지 않습니다."),
]

def home_problem(m):
    left = (f'{h2("기능은 하루 만에 배포되지만, 권한 검증은 자주 빠집니다.", m)}'
            f'{p("빠르게 만들고 바로 내보내는 팀이 늘었습니다. 기능 테스트는 통과해도, 다른 사람의 데이터가 열리는지는 따로 확인하지 않으면 알 수 없습니다.", m, REEF)}')
    items = "".join(f'<div style="padding:{20 if m else 24}px 0;border-top:1px solid {MIST}">{h3(a, m)}{p(b, m, REEF, 0, 15)}</div>' for a, b in GAPS)
    right = f'<div style="border-bottom:1px solid {MIST}">{items}</div>'
    return section(twocol(left, right, m, gap=64, lb=420, rb=520), WHITE, m)

STEPS = [
    ("1", "filecheck", "확인 파일로 소유권 인증", "서비스 주소를 등록하고 발급된 확인 파일을 서비스에 올립니다. 운영자 인증이 끝나야 점검을 시작할 수 있습니다."),
    ("2", "search", "비파괴 자동 점검", "여울이 테스트 계정으로 로그인해 조회 요청만 보냅니다. 서비스의 데이터는 바꾸지 않습니다."),
    ("3", "filetext", "AI 수정 요청문 리포트", "확정된 문제마다 조치 시급도와, AI 코딩 도구에 그대로 붙여 넣을 수정 요청문을 정리해 드립니다."),
]
HOME_CHECKS = [
    ("타인 정보 노출", "한 회원 계정으로 다른 회원의 정보를 조회할 수 있는지 확인합니다."),
    ("관리자 권한 우회", "일반 회원 계정으로 관리자 화면이나 기능에 접근할 수 있는지 봅니다. 관리자 기능은 실행하지 않습니다."),
    ("비인가 경로 노출", "로그인이 필요한 화면이나 API 경로가 인증 없이 열리는지 확인합니다."),
    ("SQL 인젝션", "입력값으로 DB 쿼리를 조작할 수 있는지 조회 요청만으로 확인합니다."),
]

def home_product(m):
    prod = "Product.dc.html"
    steps = []
    for n, icn, tt, body in STEPS:
        steps.append(f'<div style="width:100%;box-sizing:border-box;background:{WHITE};border:1px solid {MIST};border-radius:12px;padding:24px">'
                     f'<div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">'
                     f'<span style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;'
                     f'background:{NAVY};color:{WHITE};font-family:{MONO};font-size:14px;font-weight:600">{n}</span>{ic(icn, 22, TIDE)}</div>'
                     f'{h3(tt, m)}{p(body, m, REEF, 0, 15)}</div>')
    if m:
        step_row = '<div style="display:flex;flex-direction:column;gap:12px">' + "".join(steps) + '</div>'
    else:
        arrow = f'<div style="flex:none;display:flex;align-items:center">{ic("arrow", 22, REEF)}</div>'
        step_row = ('<div style="display:flex;align-items:stretch;gap:12px">'
                    + arrow.join(f'<div style="flex:1 1 0;min-width:0;display:flex">{s_}</div>' for s_ in steps) + '</div>')
    cards = [f'<a href="{prod}#checks" style="display:flex;flex-direction:column;width:100%;box-sizing:border-box;background:{WHITE};'
             f'border:1px solid {MIST};border-radius:12px;padding:24px;text-decoration:none;color:{NAVY}">'
             f'{h3(tt, m)}{p(body, m, REEF, 16, 15)}<span style="margin-top:auto">{ic("arrow", 18, TIDE)}</span></a>'
             for tt, body in HOME_CHECKS]
    inner = (f'{h2("소유권이 확인된 서비스만 안전하게 점검합니다.", m, mb=32 if m else 40)}{step_row}'
             f'<div style="margin-top:{48 if m else 64}px">{h3("여울이 점검하는 네 가지", m, mb=16)}{flexrow(cards, 16, 240)}</div>'
             f'<div style="margin-top:32px">{btn("점검 항목 자세히 보기", prod + "#checks", "secondary", m, full=m)}</div>')
    return section(inner, FOAM, m)

PRINCIPLES = [
    ("minus", "조회 요청만 보냅니다", "점검 중에 데이터를 생성, 수정, 삭제하지 않습니다. 실행하는 것은 조회 요청과 테스트 계정 로그인뿐입니다."),
    ("ok", "정해진 규칙으로 판정합니다", "AI의 판단만으로 확정하지 않습니다. 규칙이 정한 증거가 실제 응답에 남았을 때만 확정으로 기록하고, 같은 응답에는 같은 판정이 나옵니다."),
    ("alert", "점검하지 못한 범위도 적습니다", "테스트 계정이 부족하거나 요청 상한에 닿아 확인하지 못한 항목은 \"확인 못 함\"과 그 사유를 보고서에 그대로 남깁니다."),
]

def home_principles(m):
    cards = [card(f'<div style="margin-bottom:16px">{ic(i, 24, TIDE)}</div>{h3(tt, m)}{p(body, m, REEF, 0, 15)}', WHITE, 24, "width:100%")
             for i, tt, body in PRINCIPLES]
    inner = f'{h2("추측하지 않고, 응답에 남은 증거로만 판정합니다.", m, mb=32 if m else 40)}{flexrow(cards, 16, 300)}'
    return section(inner, WHITE, m)

# 대표 지시(12-03 17:26, 17:28): "대표 1인 운영" 문구 대신 대표 포트폴리오 카드. 이력 목록 없이 기존 홈페이지의 노션 포트폴리오로 연결
CEO_NOTION = "https://www.notion.so/saegyeol/Hwang-Jihoo-31cb75833d178043a85ec6c11a1b2af8?source=copy_link"  # 기존 team.jsx 링크

def ceo_card(m):
    return (f'<a href="{CEO_NOTION}" target="_blank" rel="noopener noreferrer" aria-label="대표 황지후 포트폴리오 (노션, 새 창)" '
            f'style="display:flex;align-items:center;justify-content:space-between;gap:16px;background:{WHITE};border:1px solid {MIST};'
            f'border-radius:12px;padding:{20 if m else 24}px;margin:0 0 40px;text-decoration:none;color:{NAVY}">'
            f'<span style="min-width:0"><span style="display:block;font-size:18px;line-height:28px;font-weight:600;color:{NAVY}">대표 황지후</span>'
            f'<span style="display:block;margin-top:4px;font-size:15px;line-height:24px;color:{REEF}">대표 포트폴리오 보기 (노션)</span></span>'
            f'{ic("arrow", 20, TIDE)}</a>')

def home_contact(m):
    rows = [("문의", mono("contactsaegyeol@saegyeol.ai.kr", NAVY, 14)), ("보안 및 악용 신고", mono("watson@saegyeol.ai.kr", NAVY, 14)),
            ("문의 유형", "여울 점검 문의, 모의해킹 및 레드티밍 문의, 기타 문의")]
    tbl = "".join(f'<div style="display:flex;flex-wrap:wrap;gap:4px 16px;padding:16px 0;border-top:1px solid {MIST}">'
                  f'<dt style="flex:0 0 112px;font-size:14px;line-height:22px;color:{REEF}">{k}</dt>'
                  f'<dd style="margin:0;flex:1 1 200px;min-width:0;font-size:15px;line-height:22px;color:{NAVY};overflow-wrap:anywhere">{v}</dd></div>' for k, v in rows)
    left = (f'{h2("새결은 레드티밍과 모의해킹을 하는 보안 스타트업입니다.", m)}'
            f'{p("실제 공격자의 시선으로 서비스의 취약점과 공격 경로를 찾습니다. 여울은 그 경험 가운데 규칙으로 판정할 수 있는 점검을 골라 자동으로 돌리는 서비스입니다.", m, REEF, 24)}'
            f'<p style="margin:0 0 40px;font-size:18px;line-height:28px;font-weight:600;color:{NAVY}">Think Better Act Smarter</p>'
            f'{ceo_card(m)}'
            f'{h3("문의", m)}'
            f'{p("점검할 서비스 주소와 문의 내용을 보내 주십시오. 확인 후 메일로 회신드립니다.", m, REEF, 16, 15)}'
            f'<dl style="margin:0;border-bottom:1px solid {MIST}">{tbl}</dl>'
            f'<p style="margin:16px 0 0;font-size:13px;line-height:21px;color:{REEF};text-wrap:pretty">동의하지 않은 점검 요청이 여울에서 들어온 것으로 보이면 '
            f'{mono("watson@saegyeol.ai.kr", REEF, 13)}로 신고해 주십시오. 해당 호스트와 발생 상황을 알려 주시면, 확인 후 그 호스트에 대한 점검을 중단합니다.</p>')
    return section(twocol(left, contact_form(m, "home-cf"), m, gap=64, lb=400, rb=480), FOAM, m, sid="contact")

def main_page(m):
    # 대표 지시(12-03 17:22): 히어로(물보라) > 문제 정의(흰색) > 여울(물보라) > 검증 기준(흰색) > 회사 소개·문의(물보라) > 푸터(흰색). 다크 문의 배너 없음
    return (header("home", m) + "<main>" + home_hero(m) + home_problem(m) + home_product(m)
            + home_principles(m) + home_contact(m) + "</main>" + footer(WHITE, m))

# ================= 여울 =================
FLOW = [
    ("01", "globe", "서비스 주소 등록", "점검할 웹서비스 주소를 등록합니다. 사용 중인 배포 플랫폼의 약관이 외부 점검을 허용하지 않으면 이 단계에서 안내합니다."),
    ("02", "filecheck", "소유권 확인", "발급된 확인 파일을 서비스의 지정 경로에 올립니다. 여울이 이 파일로 소유권을 확인하기 전에는 점검 요청을 한 건도 보내지 않습니다."),
    ("03", "clipboard", "점검 전 동의", "테스트 계정을 등록하고 점검 항목, 요청 상한, 서비스에 미칠 수 있는 영향을 확인한 뒤 항목별로 동의합니다. 동의는 해당 점검 1회에만 적용됩니다."),
    ("04", "search", "자동 점검", "여울이 테스트 계정으로 로그인해 화면을 탐색하며 요청 목록을 수집하고, 네 가지 항목을 점검합니다. 진행 상황은 항목별 대기, 진행 중, 완료로 표시됩니다."),
    ("05", "filetext", "보고서", "판정 결과를 보고서로 제공합니다. 개발자를 위한 전문가용과 비개발자 전용 보고서, 두 종류입니다."),
    ("06", "refresh", "2차 검증", "수정 후 \"고친 뒤 다시 확인\"을 누르십시오. 해당 문제를 발견한 확인만 다시 실행해 조치 여부를 알려 드립니다."),
]
CHECKS = [
    ("1", "다른 회원의 정보가 조회되는가", None, "낮은 권한 계정으로 다른 계정의 정보를 요청하고, 응답에 다른 계정의 표식이 나타나는지 확인합니다."),
    ("2", "일반 회원이 관리자 기능에 접근할 수 있는가", "권한 상승", "최고 권한 계정에서만 확인된 관리자 요청을 낮은 권한 계정으로 보내 거부되는지 봅니다. 접근 가능 여부만 검증하며, 데이터를 변경하는 관리자 기능에는 요청을 보내지 않고 결과를 \"확인 못 함\"으로 표시합니다."),
    ("3", "로그인 없이 열리는 경로가 있는가", None, "로그인이 필요한 정보를 인증 없이, 또는 미보호 API 경로(이전 버전 경로 등)로 요청해 같은 정보가 반환되는지 확인합니다."),
    ("4", "입력값으로 DB 쿼리를 조작할 수 있는가", "SQL 인젝션", "입력 칸에 시험용 값을 넣은 조회 요청을 보내 DB가 반응하는 징후를 확인합니다. 서비스의 에러 응답과 에러 알림이 늘어날 수 있어 점검 전 동의 화면에서 미리 안내하며, 에러 응답이 정해진 수에 도달하면 이 항목만 중단합니다."),
]
LIMITS = [
    "데이터를 생성, 수정, 삭제하지 않습니다. 여울이 실행하는 것은 조회 요청과 테스트 계정 로그인뿐입니다.",
    "소유권이 확인된 서비스에만 요청을 보냅니다. 등록한 호스트 밖으로는 요청하지 않습니다.",
    "관리자 기능은 접근 가능 여부만 검증하며, 실행하지 않습니다.",
    "삭제, 해지, 결제, 발송, 로그아웃 관련 경로는 점검 대상에서 제외합니다.",
    "요청 상한: 점검 1회 기준 호스트당 2,000건, 초당 2건.",
    "점검 중 서버 에러가 연달아 발생하면 점검을 자동으로 중단합니다.",
]
VERDICTS = [
    ("확정", "#B42318", "#FDE8E7", "", "규칙이 정한 증거가 응답에서 확인되었습니다. 예를 들어 낮은 권한 계정의 응답에 다른 계정의 표식이 나타난 경우입니다."),
    ("확인 필요", "#8A5A00", "#FDF3D7", "", "징후는 있으나 확정하기에는 증거가 부족합니다."),
    ("찾지 못함", "#2563C4", "#E6EEFA", "", "요청이 거부되었거나 해당 계정 자신의 정보만 반환되었습니다."),
    ("확인 못 함", "#56667A", "#EDF1F5", "border:1px dashed #56667A;", "테스트 계정 부족, 요청 상한 도달 등의 사유로 점검하지 못한 항목입니다. 사유는 보고서에 함께 표시합니다."),
]
FAQ = [
    ("직접 운영하지 않는 서비스도 점검할 수 있습니까?", "점검할 수 없습니다. 확인 파일로 소유권이 확인된 서비스에만 요청을 보냅니다."),
    ("실제 회원 정보가 여울에 저장됩니까?", "응답 본문은 마스킹 사본으로만 저장하거나, 아예 저장하지 않도록 점검 전에 선택할 수 있습니다. 보고서에도 마스킹된 값만 표시됩니다."),
    ("DB나 API 서버가 다른 도메인에 있으면 어떻게 됩니까?", "여울은 등록한 호스트에만 요청을 보냅니다. 다른 도메인 서버에 있는 데이터나 기능은 \"확인 못 함(범위 밖 호스트)\"으로 표시합니다."),
    ("점검 중 서비스에 문제가 생기면 어떻게 됩니까?", "서버 에러가 연달아 발생하면 여울이 점검을 자동으로 중단합니다. 여울의 문의 화면에서 직접 점검 중단을 요청할 수도 있습니다."),
]

def badge(text, fg, bg, extra=""):
    return (f'<span style="display:inline-flex;align-items:center;min-height:26px;padding:0 10px;border-radius:8px;'
            f'background:{bg};color:{fg};font-size:13px;font-weight:600;white-space:nowrap;box-sizing:border-box;{extra}">{text}</span>')

def prod_hero(m):
    t = T(m)
    left = (f''
            f'<h1 style="margin:0 0 20px;font-size:{t["hero"] if m else 40}px;line-height:{round((t["hero"] if m else 40)*1.3)}px;font-weight:700;'
            f'letter-spacing:-0.02em;color:{NAVY};text-wrap:balance">웹서비스 취약점 점검부터 수정 방법까지, 한국어 보고서로 제공합니다.</h1>'
            f'{p("AI 코딩 도구로 서비스를 만드는 팀을 위해 설계했습니다. 보고서의 수정 요청문을 AI 코딩 도구에 그대로 붙여 넣으십시오. 수정할 위치와 수정 후 검증 방법이 함께 들어 있습니다.", m, REEF, 32, t["lead"])}'
            f'{btn_row([btn("점검 문의", CONTACT, "primary", m, full=m), btn("점검 흐름 보기", "#flow", "secondary", m, full=m)], m)}')
    # 이미지 이름: yeoul-consent-s07.png (자리표시, 파일 이름은 가칭)
    right = (browser("yeoul-consent-s07.png", "S-07 점검 전 동의 화면. 연습용 서비스 기준 화면만 씁니다.", 280 if m else 380, m)
             + cap("연습용 서비스로 구성한 예시 화면입니다.").replace("margin:0 0 0px", "margin:12px 0 0"))  # 리더 검수: 홈 히어로와 같은 출처 표시(판정서 W-2)
    return section(twocol(left, right, m, gap=56, lb=440, rb=480), FOAM, m)

def prod_flow(m):
    cards = []
    for n, icn, tt, body in FLOW:
        cards.append(card(
            f'<div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">'
            f'<span style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;'
            f'background:{NAVY};color:{WHITE};font-family:{MONO};font-size:13px;font-weight:600">{n}</span>'
            f'<span style="display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:8px;background:{TINT}">{ic(icn, 20, TIDE)}</span></div>'
            f'{h3(tt, m)}{p(body, m, REEF, 0, 15)}', WHITE, 24, "width:100%"))
    lis = "".join(f'<li style="display:flex;min-width:0">{c}</li>' for c in cards)  # 리더 검수: 순서가 있는 단계라 ol/li
    if m:
        grid = f'<ol aria-label="점검 단계" style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px">{lis}</ol>'
    else:
        grid = f'<ol aria-label="점검 단계" style="list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3, minmax(0, 1fr));gap:16px">{lis}</ol>'
    inner = f'{h2("점검은 여섯 단계로 진행합니다.", m, mb=40)}{grid}'
    return section(inner, WHITE, m, sid="flow")

def prod_prep(m):
    left = (f'{h2("점검 전에 테스트 계정을 준비해 주십시오.", m, mb=24)}'
            f'{p("실제 회원 계정 대신 점검 전용 테스트 계정을 최대 3개까지 등록합니다. 최저 권한, 중간 권한, 최고 권한 계정입니다.", m, NAVY, 16)}'
            f'{p("여울이 계정마다 고유 표식을 발급하며, 각 계정 정보에 표식을 넣어 두면 준비가 완료됩니다. 판정 기준은 한 계정의 응답에 다른 계정의 표식이 나타나는지 여부입니다.", m, NAVY, 16)}'
            f'{p("다른 회원 정보 조회는 계정이 2개 이상일 때, 관리자 기능 접근은 최고 권한 계정과 그보다 낮은 권한 계정이 함께 있을 때 점검합니다. 계정이 부족해 점검하지 못한 항목은 보고서에 \"확인 못 함\"으로 표시하고 사유를 함께 적습니다.", m, REEF, 0, 15)}')
    accts = ["최저 권한 계정", "중간 권한 계정", "최고 권한 계정"]
    rows = "".join(
        f'<li style="display:flex;align-items:center;gap:16px;padding:16px;border-radius:8px;background:{FOAM}">'
        f'<span style="display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:9999px;background:{TINT}">{ic("user", 20, TIDE)}</span>'
        f'<span style="flex:1;font-size:16px;font-weight:600;color:{NAVY}">{a}</span>'
        f'<span style="font-family:{MONO};font-size:13px;color:{REEF}">{i+1} / 3</span></li>' for i, a in enumerate(accts))
    right = card(f'<ul aria-label="테스트 계정 구성" style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px">{rows}</ul>', WHITE, 16)
    return section(twocol(left, right, m, gap=64, lb=480, rb=400), FOAM, m)

def prod_checks(m):
    head = f'{h2("현재 점검 항목은 네 가지입니다.", m, mb=32)}'
    if m:
        items = "".join(card(
            f'<span style="font-family:{MONO};font-size:13px;font-weight:600;color:{TIDE}">{n}</span>'
            f'<h3 style="margin:8px 0 4px;font-size:17px;line-height:25px;font-weight:600;color:{NAVY}">{tt}</h3>'
            + (f'<p style="margin:0 0 12px;font-size:13px;line-height:20px;color:{REEF}">({sub})</p>' if sub else '<div style="height:8px"></div>')
            + p(how, m, NAVY, 0, 15), WHITE, 20) for n, tt, sub, how in CHECKS)
        tbl = f'<div style="display:flex;flex-direction:column;gap:12px">{items}</div>'
    else:
        th = lambda x, w="": f'<th scope="col" style="text-align:left;padding:16px 20px;font-size:13px;font-weight:600;color:{REEF};background:{FOAM};{w}">{x}</th>'
        trs = "".join(
            f'<tr style="border-top:1px solid {MIST}">'
            f'<td style="padding:20px;vertical-align:top;font-family:{MONO};font-size:14px;font-weight:600;color:{TIDE}">{n}</td>'
            f'<td style="padding:20px;vertical-align:top"><span style="display:block;font-size:16px;line-height:24px;font-weight:600;color:{NAVY}">{tt}</span>'
            + (f'<span style="display:block;margin-top:2px;font-size:13px;line-height:20px;color:{REEF}">({sub})</span>' if sub else "")
            + f'</td><td style="padding:20px;vertical-align:top;font-size:15px;line-height:25px;color:{NAVY}">{how}</td></tr>' for n, tt, sub, how in CHECKS)
        tbl = (f'<div style="overflow-x:auto;border:1px solid {MIST};border-radius:12px">'
               f'<table style="width:100%;min-width:720px;border-collapse:collapse">'
               f'<thead><tr>{th("번호", "width:72px")}{th("항목", "width:32%")}{th("여울이 확인하는 방법")}</tr></thead><tbody>{trs}</tbody></table></div>')
    note = cap("점검 결과는 점검한 범위에 한정됩니다. 문제가 발견되지 않은 항목도 \"안전\"으로 표기하지 않습니다.").replace("margin:0 0 0px", "margin:16px 0 0")
    return section(head + tbl + note, WHITE, m, sid="checks")

def prod_limits(m):
    lis = "".join(f'<li style="display:flex;gap:12px;align-items:flex-start;padding:16px 0;border-top:1px solid {MIST}">'
                  f'<span style="margin-top:3px">{ic("minus", 20, TIDE)}</span>'
                  f'<span style="font-size:{T(m)["body"]}px;line-height:{round(T(m)["body"]*1.7)}px;color:{NAVY};text-wrap:pretty">{x}</span></li>' for x in LIMITS)
    # 리더 검수: 홈 3-3과 같은 제목이라 여울 쪽을 바꿈(판정서 W-5)
    left = f'{h2("요청 범위와 상한은 점검 전에 정해 둡니다.", m, mb=0)}'
    right = (f'<ul style="list-style:none;margin:0;padding:0;border-bottom:1px solid {MIST}">{lis}</ul>'
             f'<div style="margin-top:24px;padding:20px;border-radius:12px;background:{TINT}">'
             f'{p("이름이 붙지 않은 아이콘 버튼은 점검 중에 누를지 점검 전에 직접 정하실 수 있습니다. 누르도록 두면 버튼에 연결된 실제 기능이 서비스에서 실행될 수 있어, 동의 화면에서 미리 알려 드립니다.", m, NAVY, 0, 15)}</div>')
    return section(twocol(left, right, m, gap=64, lb=360, rb=560), FOAM, m, sid="limits")

def prod_verdict(m):
    head = (f'<div style="max-width:760px">{h2("결과는 응답에 남은 증거로만 확정합니다.", m)}'
            f'{p("판정은 정해진 규칙에 따릅니다. AI의 판단만으로는 확정하지 않으며, 같은 응답에는 항상 같은 판정이 나옵니다.", m, REEF, 32)}</div>')
    rows = "".join(
        f'<div style="display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px 24px;padding:20px;border-top:{"0" if i == 0 else "1px solid " + MIST}">'
        f'<div style="flex:0 0 120px">{badge(name, fg, bg, ex)}</div>'
        f'<p style="margin:0;flex:1 1 280px;min-width:0;font-size:15px;line-height:25px;color:{NAVY}">{desc}</p></div>'
        for i, (name, fg, bg, ex, desc) in enumerate(VERDICTS))
    tbl = (f'<div role="table" aria-label="판정과 의미" style="border:1px solid {MIST};border-radius:12px;overflow:hidden">'
           f'<div style="display:flex;gap:24px;padding:12px 20px;background:{FOAM};font-size:13px;font-weight:600;color:{REEF}">'
           f'<span style="flex:0 0 120px">판정</span><span>의미</span></div><div style="border-top:1px solid {MIST}">{rows}</div></div>')
    note = cap("관리자 기능 접근 결과는 \"가능\", \"불가\", \"확인 못 함\"으로 표시합니다.").replace("margin:0 0 0px", "margin:16px 0 0")
    return section(head + tbl + note, WHITE, m)

def prod_report(m):
    head = f'{h2("보고서는 개발자용과 비개발자 전용으로 나뉩니다.", m, mb=32)}'
    # 이미지 이름: yeoul-report-expert.png, yeoul-report-nonexpert.png (자리표시)
    c1 = card(f'{placeholder("yeoul-report-expert.png", "전문가용 보고서 화면. 연습용 서비스 결과만 씁니다.", 200 if m else 240, m)}'
              f'<div style="height:20px"></div>{h3("전문가용 보고서", m)}'
              f'{p("개발자를 위한 보고서입니다. 문제별 판정, 유형, 요청 경로, 노출된 정보(마스킹 값), 한 줄 재현 절차, 원인과 수정 원칙을 담습니다.", m, REEF, 0, 15)}', WHITE, 20, "width:100%")
    c2 = card(f'{placeholder("yeoul-report-nonexpert.png", "비개발자 전용 보고서 화면. 연습용 서비스 결과만 씁니다.", 200 if m else 240, m)}'
              f'<div style="height:20px"></div>{h3("비개발자 전용 보고서", m)}'
              f'{p("코드를 직접 다루지 않는 분을 위한 보고서입니다. 문제 요약과 조치 시급도(지금 바로, 이번 주), AI 코딩 도구에 붙여 넣을 수정 요청문을 담습니다.", m, REEF, 0, 15)}', WHITE, 20, "width:100%")
    cards = flexrow([c1, c2], 16, 400)
    sub = lambda tt, body: (f'<div style="flex:1 1 360px;min-width:0"><h3 style="margin:0 0 8px;font-size:16px;line-height:24px;font-weight:600;color:{NAVY}">{tt}</h3>'
                            f'{p(body, m, NAVY, 0, 15)}</div>')
    prompt = (f'<div style="margin-top:24px;padding:{20 if m else 28}px;border-radius:12px;background:{WHITE};border:1px solid {MIST};'
              f'display:flex;flex-wrap:wrap;gap:24px 40px">'
              + sub("수정 요청문 구성", "문제가 발생한 경로와 요청, 수정 후 기대 동작, 변경하지 말아야 할 부분, 유사 지점 점검 지시, 자체 검증 방법이 들어갑니다.")
              + sub("수정 요청문 제외 항목", "점검 대상이 반환한 응답 원문과 실제 회원의 개인정보는 넣지 않습니다. 응답에 심어 둔 지시문이 AI 코딩 도구로 전달되는 것을 막기 위해서입니다.")
              + '</div>')
    pii = (f'<div style="margin-top:16px;padding:20px;border-radius:12px;background:{TINT}">'
           f'{p("보고서에 나오는 개인정보는 가려진 값으로만 보입니다(예: 박**, 010-****-5678). 응답 본문은 가린 사본으로 남길지, 아예 남기지 않을지 점검 전에 고르실 수 있습니다.", m, NAVY, 0, 15)}</div>')
    return section(head + cards + prompt + pii, FOAM, m)

def prod_verify(m):
    # 대표 지시(12-03 17:16): 재점검은 요금제와 관계없이 무료임을 강조
    left = (f'<div style="margin-bottom:16px">{badge("요금제와 관계없이 무료", "#FFFFFF", TIDE)}</div>'
            f'{h2("고친 뒤 다시 확인은 무료입니다.", m, mb=0)}')
    right = (p("어떤 요금제를 쓰시든 재점검에는 비용이 들지 않습니다.", m, NAVY, 16, 20 if not m else 17)
             + p("보고서에서 \"고친 뒤 다시 확인\"을 누르면 해당 문제를 발견한 확인만 다시 실행합니다. 화면 탐색은 반복하지 않으며, 시작 전에 동의를 다시 받습니다.", m, NAVY, 16)
             + p("재확인하지 못한 문제는 조치 완료로 표시하지 않습니다.", m, REEF))
    return section(twocol(left, right, m, gap=64, lb=400, rb=520), WHITE, m)

def prod_pricing(m):
    # 대표 지시(12-03 17:16): 요금 준비 중 문구 삭제, 도입 문의로 문의 페이지 연결
    inner = (f'<div style="background:{WHITE};border:1px solid {MIST};border-radius:16px;padding:{28 if m else 48}px;'
             f'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px">'
             f'<div style="flex:1 1 560px;min-width:0">{h2("여울 도입을 검토하고 계신가요?", m, mb=0)}</div>'
             f'<div style="{"width:100%" if m else ""}">{btn("도입 문의", "Contact.dc.html", "primary", m, full=m)}</div></div>')
    return section(inner, FOAM, m, sid="pricing")

# 대표 지시(12-03 15:12): 여울 페이지 FAQ(원고 4-10)를 자주 묻는 질문 페이지로 옮김
def faq_page(m):
    t = T(m)
    items = "".join(
        f'<div style="padding:24px 0;border-top:1px solid {MIST}">'
        f'<h2 style="margin:0 0 8px;font-size:{t["h3"]}px;line-height:{round(t["h3"]*1.45)}px;font-weight:600;color:{NAVY}">{q}</h2>'
        f'{p(a, m, REEF, 0, 15, 820)}</div>' for q, a in FAQ)
    # 판단: H1은 리더 검수 때 정한 결론형 제목을 그대로 씀
    inner = (f'<h1 style="margin:0 0 {32 if m else 48}px;font-size:{t["hero"] if m else 40}px;line-height:{round((t["hero"] if m else 40)*1.3)}px;'
             f'font-weight:700;letter-spacing:-0.02em;color:{NAVY};text-wrap:balance">점검 전에 많이 확인하시는 내용입니다.</h1>'
             f'<div style="max-width:880px;border-bottom:1px solid {MIST}">{items}</div>')
    return (header("faq", m) + "<main>" + section(inner, WHITE, m, sid="faq")
            + closing(FOAM, m) + "</main>" + footer(WHITE, m))

def product_page(m):
    return (header("product", m) + "<main>" + prod_hero(m) + prod_flow(m) + prod_prep(m) + prod_checks(m) + prod_limits(m)
            + prod_verdict(m) + prod_report(m) + prod_verify(m) + prod_pricing(m)
            + closing(WHITE, m, ("회사 소개", "Main.dc.html")) + "</main>" + footer(FOAM, m))  # 대표 지시(12-03 15:12): FAQ는 FAQ 페이지로 옮김. 배경 교대 다시 맞춤

# ================= 회사 소개 =================
# 대표 지시(12-03 15:12): 회사 소개 페이지(Company 보드) 삭제, 아래 세 섹션을 홈 맨 위로 옮김
def company_sections(m=False):
    t = T(m)
    hero_left = (f''
                 f'<h1 style="margin:0 0 20px;font-size:{t["hero"]}px;line-height:{round(t["hero"]*1.3)}px;font-weight:700;'
                 f'letter-spacing:-0.02em;color:{NAVY};text-wrap:balance">정보보안을 더 쉽게, 새결</h1>'
                 f'{p("새결은 정보보안의 보편화, 간편화를 추구하는 모의해킹 특화 스타트업입니다. 모의해킹에서 쓰던 점검 방식을 고객이 직접 실행하고 결과를 읽을 수 있는 서비스로 만듭니다.", m, REEF, 0, t["lead"], 640)}')
    # 이미지 이름: logo.png (세로형, 자리표시)
    hero_right = placeholder("logo.png", "새결 로고 세로형(심볼 + 워드마크). 라이트 면 위 네이비판.", 260)
    hero = section(twocol(hero_left, hero_right, m, gap=64, lb=560, rb=360), FOAM, m)

    kv = [("모토", "Think Better Act Smarter"), ("비전", "보안 점검을 더 많은 팀이 직접 쓸 수 있게 만듭니다."), ("하는 일", "모의해킹과 레드티밍으로 서비스의 취약점과 공격 경로를 찾습니다."),
          ("대표 문구", "보안을 더 쉽게, 안전한 디지털 세상을 위하여")]
    cells = "".join(f'<div style="background:{FOAM};border-radius:12px;padding:24px">'
                    f'<dt style="font-size:13px;line-height:20px;font-weight:600;color:{REEF};margin-bottom:8px">{k}</dt>'
                    f'<dd style="margin:0;font-size:20px;line-height:30px;font-weight:600;color:{NAVY};text-wrap:balance">{v}</dd></div>' for k, v in kv)
    grid = f'<dl style="margin:0;display:grid;grid-template-columns:repeat({1 if m else 2}, minmax(0, 1fr));gap:16px">{cells}</dl>'  # 리더 검수: 390px에서 1열
    motto = section(
        f'{h2("더 깊이 생각하고, 더 현명하게 움직입니다.", m, mb=32)}'
        f'<div style="display:flex;flex-wrap:wrap;gap:32px 64px;align-items:flex-start">'
        f'<div style="flex:1 1 560px;min-width:0">{grid}</div>'
        f'<div style="flex:1 1 360px;min-width:0">'
        f'{p("여울은 새결의 웹서비스 점검 서비스입니다. 모의해킹에서 확인하던 문제 가운데 규칙으로 판정할 수 있는 항목부터 자동 점검으로 옮겼습니다.", m, NAVY, 24)}'
        f'<p style="margin:0;padding-top:16px;border-top:1px solid {MIST};font-size:13px;line-height:21px;color:{REEF}">'
        f'레드티밍: 실제 공격자처럼 목표 하나를 정하고, 서비스 전체를 대상으로 공격을 끝까지 수행해 보는 모의 훈련.</p></div></div>', WHITE, m)

    # 이미지 이름: logo.png (심볼, 자리표시)
    ops_card = (f'<div style="display:flex;align-items:center;gap:20px;background:{WHITE};border:1px solid {MIST};'
                f'border-radius:12px;padding:24px;max-width:420px">{logo_ph(72, 72, "logo.png")}'
                f'<span style="font-size:20px;line-height:28px;font-weight:600;color:{NAVY}">대표</span></div>')
    ops = section(f'{h2("새결은 대표 1인이 운영합니다.", m, mb=32)}{ops_card}', FOAM, m)
    return hero, motto, ops

# ================= 문의 (홈 #contact 확대 + 상태 변형) =================
def state_tag(text):
    return (f'<p style="margin:0 0 12px;display:inline-flex;font-family:{MONO};font-size:12px;line-height:18px;color:{REEF};'
            f'border:1px dashed {REEF};border-radius:9999px;padding:2px 10px">{text}</p>')

def contact_page():
    m = False
    note = (f'<div style="background:{WHITE};padding:16px 0;border-bottom:1px solid {MIST}">'
            + wrap(f'<p style="margin:0;font-size:13px;line-height:20px;color:{REEF}">'
                   f'<span style="font-family:{MONO};border:1px dashed {REEF};border-radius:9999px;padding:2px 10px;margin-right:8px">시안 설명</span>'
                   f'홈의 #contact 섹션을 따로 그린 보드입니다. 원고 1-2대로 문의는 별도 페이지를 두지 않습니다. 아래 상태 변형 영역은 화면에 올리지 않습니다.</p>', m)
            + '</div>')
    # 상태 변형
    sending = (f'<button type="button" aria-disabled="true" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;'
               f'width:100%;min-height:48px;border-radius:8px;border:1px solid {NAVY_H};background:{NAVY_H};color:{WHITE};'
               f'font-family:{FONT};font-size:16px;font-weight:600">{ic("loader", 18, WHITE)}전송 중</button>'
               f'<p style="margin:8px 0 0;font-size:12px;line-height:18px;color:{REEF}">버튼 폭은 "문의 제출"과 같게 고정합니다. 다시 누를 수 없습니다.</p>')
    success = (f'<div role="status" style="display:flex;gap:10px;align-items:flex-start;padding:16px;border-radius:12px;background:{TINT}">'
               f'<span style="margin-top:2px">{ic("ok", 20, TIDE)}</span>'
               f'<p style="margin:0;font-size:15px;line-height:24px;color:{NAVY}">문의를 제출했습니다. 확인 후 메일로 회신드립니다.</p></div>')
    def alert(text):
        return (f'<div role="alert" style="display:flex;gap:10px;align-items:flex-start;padding:16px;border-radius:12px;'
                f'background:#FDE8E7;border:1px solid {RED}">'
                f'<span style="margin-top:2px">{ic("alert", 20, "#B42318")}</span>'
                f'<p style="margin:0;font-size:15px;line-height:24px;color:{NAVY}">{text}</p></div>')
    err = alert("문의를 제출하지 못했습니다. 잠시 후 다시 제출하거나 메일로 보내 주십시오.")
    rate = (f'<div role="alert" style="display:flex;gap:10px;align-items:flex-start;padding:16px;border-radius:12px;background:#FDF3D7">'
            f'<span style="margin-top:2px">{ic("alert", 20, "#8A5A00")}</span>'
            f'<p style="margin:0;font-size:15px;line-height:24px;color:{NAVY}">1분 후에 다시 제출할 수 있습니다.</p></div>')
    size = (f'<p style="margin:0 0 8px;font-size:14px;line-height:22px;font-weight:600;color:{NAVY}">첨부파일 (선택)</p>'
            f'<div style="position:relative">{dropzone("st-file", err=True)}</div>'
            f'<p style="margin:8px 0 0;display:flex;gap:8px;align-items:center;font-size:13px;line-height:20px;color:#B42318">'
            f'{ic("alert", 16, "#B42318")}첨부 파일이 4.5MB를 넘습니다. 더 큰 파일은 메일로 보내 주십시오.</p>')
    # 리더 검수: 필수 칸과 이메일 형식 오류 문구 추가(판정서 W-3). 원인과 해결을 함께 적습니다.
    field = (field_label("st-email", "이메일") + input_box("st-email", "you@company.kr", m, err=True)
             + f'<p id="st-email-err" style="margin:8px 0 0;display:flex;gap:8px;align-items:flex-start;font-size:13px;line-height:20px;color:#B42318">'
             f'<span style="margin-top:2px">{ic("alert", 16, "#B42318")}</span>이메일 형식이 올바르지 않습니다. you@company.kr처럼 @와 도메인까지 입력해 주십시오.</p>'
             f'<p style="margin:12px 0 0;font-size:12px;line-height:18px;color:{REEF}">빈 칸으로 제출하면 그 칸 아래에 "이름을 입력해 주십시오.", "이메일을 입력해 주십시오.", "문의 내용을 입력해 주십시오."를 같은 모양으로 보여 주고, 첫 오류 칸으로 포커스를 옮깁니다.</p>')
    states = [("Loading: 전송 중", sending), ("Success: 성공", success), ("Error: 오류(일반)", err),
              ("Error: 오류(1분 제한)", rate), ("Error: 첨부 크기 초과", size), ("Error: 필수 칸, 이메일 형식", field)]
    cells = "".join(f'<div style="background:{WHITE};border:1px solid {MIST};border-radius:12px;padding:20px;min-width:0">{state_tag(n)}{c}</div>' for n, c in states)
    st = section(
        f'<p style="margin:0 0 8px;font-family:{MONO};font-size:12px;color:{REEF}">시안 설명 (화면에 올리지 않음)</p>'
        f'<h2 style="margin:0 0 8px;font-size:22px;line-height:30px;font-weight:700;color:{NAVY}">문의 양식 상태 변형</h2>'
        f'<p style="margin:0 0 24px;font-size:14px;line-height:22px;color:{REEF}">한 번에 하나만 보입니다. 알림은 "문의 제출" 버튼 바로 위에 놓고, 크기 초과는 첨부 칸 아래에 둡니다.</p>'
        f'<div style="display:grid;grid-template-columns:repeat(3, minmax(0, 1fr));gap:16px">{cells}</div>', FOAM, m)
    return header("contact", m) + note + "<main>" + contact_section(m, WHITE, "cf") + st + "</main>" + footer(WHITE, m)

BOARDS = [
    ("Main", "홈 (데스크톱)", 1440, False, "홈", "desktop", lambda: main_page(False)),
    ("Product", "여울 (데스크톱)", 1440, False, "여울", "desktop", lambda: product_page(False)),
    ("Contact", "문의 섹션과 양식 상태 (데스크톱)", 1440, False, "문의", "desktop", contact_page),
    ("FAQ", "자주 묻는 질문 (데스크톱)", 1440, False, "자주 묻는 질문", "desktop", lambda: faq_page(False)),
    ("Main-mobile", "홈 (모바일 390)", 390, True, "홈", "mobile", lambda: main_page(True)),
    ("Product-mobile", "여울 (모바일 390)", 390, True, "여울", "mobile", lambda: product_page(True)),
    ("FAQ-mobile", "자주 묻는 질문 (모바일 390)", 390, True, "자주 묻는 질문", "mobile", lambda: faq_page(True)),
]

if __name__ == "__main__":
    meta = []
    for name, title, w, m, group, kind, fn in BOARDS:
        body = fn()
        if m:
            # 모바일 보드에서는 데스크톱 아트보드 링크를 모바일 짝으로 돌립니다.
            body = body.replace('href="Product.dc.html', 'href="Product-mobile.dc.html')
            body = body.replace('href="Main.dc.html', 'href="Main-mobile.dc.html')
            body = body.replace('href="FAQ.dc.html', 'href="FAQ-mobile.dc.html')
        h = HEIGHTS.get(name, 4000)
        html = page(f"새결 홈페이지 v2 | {title}", body, w, h, m)
        open(os.path.join(OUT, f"{name}.dc.html"), "w", encoding="utf-8").write(html)
        meta.append({"file": f"{name}.dc.html", "title": title, "w": w, "h": h, "kind": kind, "group": group})
    json.dump({"boards": meta}, open(os.path.join(OUT, "_boards.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(json.dumps(meta, ensure_ascii=False))
