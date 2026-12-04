# Pretendard 400·600·700 부분 글꼴 만들기 (명세 ADR-7).
# 입력: 남길 글자 파일(UTF-8), 출력 폴더. 출력: Pretendard-<굵기>.<내용 해시8>.woff, 결과 JSON(표준 출력)
# 도구: 작업 환경의 fontTools(내려받기 없음). brotli 모듈이 없어 WOFF2 대신 WOFF(zlib)로 만듭니다.
# 사용: python3 -I scripts/subset_fonts.py <chars.txt> <out_dir> [font_dir]
import hashlib, io, json, os, sys
import fontTools
from fontTools import subset
from fontTools.ttLib import TTFont

chars_path, out_dir = sys.argv[1], sys.argv[2]
font_dir = sys.argv[3] if len(sys.argv) > 3 else os.path.expanduser("~/.fonts")
WEIGHTS = [(400, "Regular"), (600, "SemiBold"), (700, "Bold")]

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
    buf = io.BytesIO()
    subset.save_font(font, buf, opts)
    data = buf.getvalue()
    h = hashlib.sha256(data).hexdigest()[:8]
    name = f"Pretendard-{weight}.{h}.woff"
    open(os.path.join(out_dir, name), "wb").write(data)
    result["files"].append({"weight": weight, "file": name, "bytes": len(data), "version": ver, "license": lic, "licenseUrl": lic_url})
print(json.dumps(result, ensure_ascii=False))
