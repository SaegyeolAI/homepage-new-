# .dc.html 아트보드를 일반 HTML로 바꿉니다 (외부 요청 없음)
# 출력: /mnt/user-data/outputs/homepage-v2-draft/<이름>.html, 같은 폴더의 zip
import os, re, glob, shutil
SRC = "/home/claude/homepage-work/canvas/project"
DST = "/mnt/user-data/outputs/homepage-v2-draft"
os.makedirs(DST, exist_ok=True)
for f in sorted(glob.glob(os.path.join(SRC, "*.dc.html"))):
    name = os.path.basename(f)[:-len(".dc.html")]
    s = open(f, encoding="utf-8").read()
    title = re.search(r"<title>(.*?)</title>", s, re.S).group(1)
    helmet = re.search(r"<helmet>(.*?)</helmet>", s, re.S).group(1).strip()
    body = re.search(r"</helmet>(.*?)</x-dc>", s, re.S).group(1).strip()
    out = (f'<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n'
           f'<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>{title}</title>\n'
           f'{helmet}\n</head>\n<body>\n{body}\n</body>\n</html>\n')
    out = re.sub(r'href="([A-Za-z0-9_\-]+)\.dc\.html', r'href="\1.html', out)
    open(os.path.join(DST, name + ".html"), "w", encoding="utf-8").write(out)
    print("wrote", name + ".html")
zp = DST + ".zip"
if os.path.exists(zp): os.remove(zp)
shutil.make_archive(DST, "zip", os.path.dirname(DST), os.path.basename(DST))
print("zip", zp)
