# Pretendard 400·600·700 부분 글꼴 만들기 (명세 ADR-7, 리뷰 B-1).
# 부분 집합은 OFL상 수정판이라 Reserved Font Name "Pretendard"를 쓸 수 없습니다(OFL 3항).
# 그래서 저장 전에 name 표와 CFF 이름을 "SaegyeolText"로 바꾸고, 글꼴 안에 "Pretendard" 글자가 0건인지 확인합니다.
# name ID 0(저작권), 13·14(라이선스)는 원 값 그대로 둡니다. 원 저작권 줄 전체(RFN 포함)는 public/fonts/OFL.txt에 둡니다.
# 입력: 남길 글자 파일(UTF-8), 출력 폴더. 출력: SaegyeolText-<굵기>.<내용 해시8>.woff, 결과 JSON(표준 출력)
# 도구: 작업 환경의 fontTools(내려받기 없음). brotli 모듈이 없어 WOFF2 대신 WOFF(zlib)로 만듭니다.
# 사용: python3 -I scripts/subset_fonts.py <chars.txt> <out_dir> [font_dir]
import hashlib, io, json, os, sys
import fontTools
from fontTools import subset
from fontTools.ttLib import TTFont

chars_path, out_dir = sys.argv[1], sys.argv[2]
font_dir = sys.argv[3] if len(sys.argv) > 3 else os.path.expanduser("~/.fonts")
WEIGHTS = [(400, "Regular"), (600, "SemiBold"), (700, "Bold")]
RFN, NEW = "Pretendard", "SaegyeolText"
KEEP_IDS = {0, 13, 14}  # 저작권·라이선스: 원 값 유지
TM_CLAUSE = "Pretendard is a trademark of Kil Hyung-jin; "  # 쓰지 않는 이름의 상표 고지. 원문은 OFL.txt에 그대로 둡니다
DESIGNER_OLD = "Combined and redesigned to Pretendard by Kil Hyung-jin."
DESIGNER_NEW = "Combined and redesigned by Kil Hyung-jin. Subset and renamed by Saegyeol under SIL OFL 1.1 (see OFL.txt)."


def rename(font):
    name = font["name"]
    for rec in name.names:
        if rec.nameID in KEEP_IDS:
            continue
        s = rec.toUnicode()
        if RFN not in s:
            continue
        if rec.nameID == 7:
            s = s.replace(TM_CLAUSE, "")
        elif rec.nameID == 9:
            s = s.replace(DESIGNER_OLD, DESIGNER_NEW)
        s = s.replace(RFN, NEW)
        rec.string = s
    if "CFF " in font:
        cff = font["CFF "].cff
        cff.fontNames = [n.replace(RFN, NEW) for n in cff.fontNames]
        td = cff.topDictIndex[0]
        for key in ("FullName", "FamilyName", "Notice"):
            v = getattr(td, key, None)
            if isinstance(v, str):
                setattr(td, key, v.replace(TM_CLAUSE, "").replace(RFN, NEW))
        # CID 글꼴: FDArray 각 FontDict의 FontName도 바꿉니다
        for fd in (getattr(td, "FDArray", None) or []):
            v = getattr(fd, "FontName", None)
            if isinstance(v, str):
                fd.FontName = v.replace(RFN, NEW)


def rfn_hits(data):
    # 저장한 파일을 fontTools로 다시 열어 모든 표의 원 바이트에서 "Pretendard"(ASCII, UTF-16BE)를 셉니다
    f = TTFont(io.BytesIO(data))
    pats = [RFN.encode("ascii"), RFN.encode("utf-16-be")]
    hits = {}
    for tag in f.keys():
        if tag == "GlyphOrder":
            continue
        raw = f.getTableData(tag)
        n = sum(raw.count(p) for p in pats)
        if n:
            hits[tag] = n
    for rec in f["name"].names:
        if RFN in rec.toUnicode():
            hits[f"name{rec.nameID}"] = hits.get(f"name{rec.nameID}", 0) + 1
    return hits, f["name"].getDebugName(0) or "", f["name"].getDebugName(1) or "", f["name"].getDebugName(16) or ""


text = open(chars_path, encoding="utf-8").read()
codepoints = sorted({ord(c) for c in text if ord(c) >= 0x20})
os.makedirs(out_dir, exist_ok=True)
result = {"fontTools": fontTools.version, "glyphs": len(codepoints), "files": []}
for weight, style in WEIGHTS:
    src = os.path.join(font_dir, f"Pretendard-{style}.otf")
    opts = subset.Options()
    opts.flavor = "woff"
    opts.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "tnum"]
    opts.name_IDs = ["*"]  # 라이선스 문자열(name 13, 14) 유지
    opts.name_languages = ["*"]
    opts.notdef_outline = True
    opts.recalc_timestamp = False
    font = subset.load_font(src, opts)
    lic = font["name"].getDebugName(13) or ""
    lic_url = font["name"].getDebugName(14) or ""
    ver = font["name"].getDebugName(5) or ""
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=codepoints)
    sub.subset(font)
    rename(font)
    buf = io.BytesIO()
    subset.save_font(font, buf, opts)
    data = buf.getvalue()
    h = hashlib.sha256(data).hexdigest()[:8]
    hits, n0, n1, n16 = rfn_hits(data)
    if hits:
        sys.exit(f"RFN 남음 {weight}: {hits}")
    name = f"{NEW}-{weight}.{h}.woff"
    open(os.path.join(out_dir, name), "wb").write(data)
    result["files"].append({"weight": weight, "file": name, "bytes": len(data), "version": ver, "license": lic, "licenseUrl": lic_url, "nameID0": n0, "nameID1": n1, "nameID16": n16, "rfnHits": 0})
print(json.dumps(result, ensure_ascii=False))
