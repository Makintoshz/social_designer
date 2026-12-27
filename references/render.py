#!/usr/bin/env python3
"""
render.py — يحوّل تصميم HTML إلى صورة PNG بالمقاس المطلوب، مع خطوط وهوية البراند.

    python3 render.py design.html --size post --brand brands/q8line.json --fonts fonts
    python3 render.py design.html --size 1080x1920 --brand brands/client.json --fonts fonts --out final.png

What it adds automatically to the page <head>:
  - @font-face for every static font in --fonts
  - CSS variables from the brand .json file (--brand):
      --primary --primary-dark --accent --bg --surface --ink --muted
      --f-display --f-text --f-deco   and  --W --H
  - base reset, html{font-size} so 1rem = 10px on a 1080px-wide canvas, dir=rtl
  - auto-fit: any element with data-fit shrinks its text until it fits its box
      data-fit            shrink to fit width and height
      data-fit="w"        width only (one-line headlines); add data-grow="2" to enlarge first
      data-lines="3"      also cap the number of lines
Images: use paths relative to the HTML file (they are inlined).
"""
import argparse, base64, glob, json, mimetypes, os, re, sys
from pathlib import Path

KIT = Path(__file__).resolve().parent
SIZES = {
    "post": (1080, 1350), "square": (1080, 1080), "story": (1080, 1920),
    "x": (1600, 900), "wide": (1920, 1080), "banner": (1500, 500), "og": (1200, 630),
    "a4": (2480, 3508),
}
WEIGHTS = {"thin": 100, "extralight": 200, "light": 300, "regular": 400, "medium": 500,
           "semibold": 600, "bold": 700, "extrabold": 800, "black": 900}


FONT_DIRS = [KIT / "fonts", KIT.parent / "fonts"]


def font_faces():
    from PIL import ImageFont
    out, seen = [], set()
    for d in FONT_DIRS:
        for p in sorted(glob.glob(str(d / "**" / "*.[ot]tf"), recursive=True)):
            if "Variable" in p:
                continue
            try:
                fam, style = ImageFont.truetype(p, 12).getname()
            except Exception:
                continue
            s = style.lower().replace(" ", "")
            it = "italic" in s
            w = WEIGHTS.get(s.replace("italic", "") or "regular", 400)
            if (fam, w, it) in seen:
                continue
            seen.add((fam, w, it))
            out.append(f"@font-face{{font-family:'{fam}';src:url('{Path(p).resolve().as_uri()}');"
                       f"font-weight:{w};font-style:{'italic' if it else 'normal'};font-display:block}}")
    return "\n".join(out)


def brand_css(brand_file, w, h):
    b = json.loads(brand_file.read_text(encoding="utf-8"))
    col = b.get("colors", {})
    # colours a small brand file may leave out
    col.setdefault("primary_dark", col.get("primary-dark", col.get("primary")))
    col.setdefault("surface", col.get("bg"))
    col.setdefault("ink", "#111111")
    col.setdefault("muted", col["ink"])
    fonts = b.get("fonts", {})
    q = lambda arr, fb: ",".join(f"'{f}'" for f in arr) + "," + fb
    v = [f"--{k.replace('_','-')}:{val}" for k, val in col.items()]
    v += [f"--f-display:{q(fonts.get('display',['Cairo']),'sans-serif')}",
          f"--f-text:{q(fonts.get('text',['Tajawal']),'sans-serif')}",
          f"--f-deco:{q(fonts.get('decorative',['Aref Ruqaa']),'serif')}",
          f"--W:{w}px", f"--H:{h}px"]
    unit = min(w, h * 1.35) / 1080 * 10
    return f"""
:root{{{';'.join(v)}}}
*{{box-sizing:border-box;margin:0;padding:0}}
html{{font-size:{unit:.4f}px}}
html,body{{width:{w}px;height:{h}px;overflow:hidden}}
body{{font-family:var(--f-text);color:var(--ink,#111);background:var(--bg,#fff);position:relative;
  -webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}}
img{{display:block}}
.latin{{direction:ltr;unicode-bidi:isolate}}
""", b


FIT_JS = r"""
<script>
window.__warnings=[];
function fitEl(el){
  let fs=parseFloat(getComputedStyle(el).fontSize);
  if(el.dataset.grow){fs*=parseFloat(el.dataset.grow);el.style.fontSize=fs+'px';}
  const min=fs*(el.dataset.grow?.25:.45), wOnly=el.dataset.fit==='w', maxL=parseInt(el.dataset.lines||0);
  const lines=()=>Math.round(el.scrollHeight/(parseFloat(getComputedStyle(el).lineHeight)||fs*1.3));
  const over=()=>(!wOnly&&el.scrollHeight>el.clientHeight+Math.max(2,fs*.4))||el.scrollWidth>el.clientWidth+2||(maxL&&lines()>maxL);
  let g=250; while(over()&&fs>min&&g--){fs*=.985;el.style.fontSize=fs+'px';}
  if(over())window.__warnings.push('text does not fit: "'+el.textContent.trim().slice(0,40)+'"');
}
Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode().catch(()=>{}))]).then(()=>{
  document.querySelectorAll('[data-fit]').forEach(fitEl);
  // report anything that spills outside the canvas
  const W=innerWidth,H=innerHeight;
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),range=document.createRange();
  while(walker.nextNode()){const n=walker.currentNode;if(!n.data.trim()||n.parentElement.closest('[data-bleed],script,style'))continue;
    range.selectNodeContents(n);const r=range.getBoundingClientRect();
    if(r.width&&(r.right>W+1||r.left<-1||r.bottom>H+1||r.top<-1))window.__warnings.push('text outside canvas: "'+n.data.trim().slice(0,30)+'"');}
  window.__ready=true;
});
</script>"""


def inline_images(html, base):
    def rep(m):
        attr, q, src = m.group(1), m.group(2), m.group(3)
        if src.startswith(("data:", "http", "file:")):
            return m.group(0)
        p = (base / src).resolve()
        if not p.exists():
            print(f"  ! image not found: {src}", file=sys.stderr)
            return m.group(0)
        mime = mimetypes.guess_type(p.name)[0] or "image/png"
        return f'{attr}={q}data:{mime};base64,{base64.b64encode(p.read_bytes()).decode()}{q}'
    html = re.sub(r'(src)=(["\'])([^"\']+)\2', rep, html)
    def rep_url(m):
        src = m.group(2)
        if src.startswith(("data:", "http", "file:", "#")):
            return m.group(0)
        p = (base / src).resolve()
        if not p.exists():
            print(f"  ! image not found: {src}", file=sys.stderr)
            return m.group(0)
        mime = mimetypes.guess_type(p.name)[0] or "image/png"
        return f"url('data:{mime};base64,{base64.b64encode(p.read_bytes()).decode()}')"
    return re.sub(r"url\((['\"]?)([^'\")]+)\1\)", rep_url, html)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("html")
    ap.add_argument("--size", default="post")
    ap.add_argument("--brand", required=True, help="path to the brand .json file")
    ap.add_argument("--fonts", help="folder with .ttf fonts")
    ap.add_argument("--out")
    ap.add_argument("--scale", type=float, default=1)
    a = ap.parse_args()

    src = Path(a.html).resolve()
    if a.size in SIZES:
        w, h = SIZES[a.size]
    else:
        w, h = map(int, re.split(r"[x×]", a.size))
    if a.fonts:
        FONT_DIRS.insert(0, Path(a.fonts).resolve())
    brand_file = Path(a.brand).resolve()
    brand_dir = brand_file.parent
    css, brand = brand_css(brand_file, w, h)

    html = src.read_text(encoding="utf-8")
    # brand logo shortcut: {{logo}} / {{logo_on_dark}} / {{name}} / {{handle}}
    for key in ("logo", "logo_on_dark"):
        if brand.get(key) and (brand_dir / brand[key]).exists():
            html = html.replace("{{%s}}" % key, str((brand_dir / brand[key]).resolve()))
    html = html.replace("{{name}}", brand.get("name_ar", brand.get("name", "")))
    html = html.replace("{{handle}}", (brand.get("handles") or {}).get("x", ""))
    html = html.replace("{{website}}", (brand.get("handles") or {}).get("website", ""))
    html = inline_images(html, src.parent)
    head = f"<meta charset='utf-8'><style>{font_faces()}\n{css}</style>"
    if "<head>" in html:
        html = html.replace("<head>", "<head>" + head, 1)
    else:
        html = f"<!doctype html><html lang='ar' dir='rtl'><head>{head}</head><body>{html}</body></html>"
    if "dir=" not in html.split("<head>")[0]:
        html = html.replace("<html", "<html dir='rtl' lang='ar'", 1)
    html = html.replace("</body>", FIT_JS + "</body>")

    tmp = src.with_suffix(".render.html")
    tmp.write_text(html, encoding="utf-8")
    out = Path(a.out).resolve() if a.out else src.with_suffix(".png")
    out.parent.mkdir(parents=True, exist_ok=True)

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        exe = next((e for e in ("/opt/pw-browsers/chromium",
                                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome") if os.path.isfile(e)), None)
        b = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
        pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=a.scale)
        pg.goto(tmp.as_uri())
        pg.wait_for_function("window.__ready===true", timeout=30000)
        pg.screenshot(path=str(out), clip={"x": 0, "y": 0, "width": w, "height": h})
        for m in pg.evaluate("window.__warnings"):
            print("  ! " + m, file=sys.stderr)
        b.close()
    tmp.unlink()
    print(f"✓ {out} ({w}×{h})")


if __name__ == "__main__":
    main()
