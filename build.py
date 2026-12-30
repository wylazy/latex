#!/usr/bin/env python3
"""把 index.html + app.css + data.js + app.js + MathJax 打包成单个可离线打开的 HTML。"""
import pathlib

ROOT = pathlib.Path(__file__).parent
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def inline_script(js):
    # 防止 JS 字符串里的 </script> 提前结束标签
    return js.replace("</script", "<\\/script")


html = read("index.html")
html = html.replace(
    '<link rel="stylesheet" href="app.css">',
    "<style>\n" + read("app.css") + "\n</style>",
)
html = html.replace(
    '<script src="vendor/tex-svg.js"></script>',
    "<script>\n" + inline_script(read("vendor/tex-svg.js")) + "\n</script>",
)
html = html.replace(
    '<script src="data.js"></script>',
    "<script>\n" + inline_script(read("data.js")) + "\n</script>",
)
html = html.replace(
    '<script src="app.js"></script>',
    "<script>\n" + inline_script(read("app.js")) + "\n</script>",
)

out = DIST / "latex-editor.html"
out.write_text(html, encoding="utf-8")
print(f"{out}  {out.stat().st_size / 1024 / 1024:.2f} MB")
