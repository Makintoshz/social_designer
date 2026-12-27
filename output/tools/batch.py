#!/usr/bin/env python3
"""The one standard procedure for a library batch: N new designs in each of the six sections.

  python3 tools/batch.py status                      # what is open/unfinished and what to do next
  python3 tools/batch.py new <key> --label "<Arabic name>" [--per-section 4]
  python3 tools/batch.py assets <key>                # bundle output/assets/<key>/* into editor/<key>-assets.js
  python3 tools/batch.py integrate <key>             # wire the exported batch into the library
  python3 tools/batch.py verify <key>                # final technical check (files, sizes, editor, older files untouched)
  python3 tools/batch.py drop <key>                  # move an unfinished batch to output/.trash/ (nothing is deleted)

Order: status → new → write editor/<key>-<file>.js (one per section) → node tools/build-variety.cjs --batch=<key>
       → integrate → node tools/check-batch.cjs <key> → verify
"""
import argparse
import base64
import datetime
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
from collections import Counter
from html import escape
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent
TOOLS, EDITOR, DOCS, PREVIEWS = OUT / 'tools', OUT / 'editor', OUT / 'docs', OUT / 'previews'
REQUEST = DOCS / 'current-design-request.json'
# section folder → (editor file suffix, Arabic label); the order also sets the id ranges
SECTIONS = {
    'q8line': ('q8line', 'كويت لاين'),
    'lawyers': ('lawyers', 'المحاماة'),
    'salons-women': ('salons-women', 'الصالونات النسائية'),
    'salons-men': ('salons-men', 'الصالونات الرجالية'),
    'news': ('news', 'الأخبار'),
    'general': ('general', 'التصاميم العامة'),
}
SIZES = {3: ['1080x1350', '1080x1080', '1080x1920'], 4: ['1080x1350', '1080x1350', '1080x1080', '1080x1920']}
RESERVED = {'latest', 'original', 'reference', 'logo', 'design'}  # window.<KEY>_TEMPLATES of the library itself
SIZE_WORDS = {3: 'بوست ومربع وستوري', 4: 'بوستان ومربع وستوري'}
ARTWORK = ('.png', '.svg', '.json', '.txt')
ar = lambda x: str(x).translate(str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩'))
DESIGNS = ('تصميم واحد', 'تصميمان', 'تصاميم', 'تصميمًا', 'تصميم')
BATCHES = ('مجموعة واحدة', 'مجموعتين', 'مجموعات', 'مجموعة', 'مجموعة')  # after «في»


def counted(n, forms):
    """Arabic nouns change with the number: تصميم واحد، تصميمان، ٣ تصاميم، ١١ تصميمًا، ١٠٠ تصميم."""
    if n in (1, 2):
        return forms[n - 1]
    return f'{ar(n)} {forms[2 if 3 <= n % 100 <= 10 else 3 if n % 100 > 10 else 4]}'


def in_batches(designs, batches):
    return f'{counted(designs, DESIGNS)} في {counted(batches, BATCHES)}'


def die(msg):
    sys.exit('✗ ' + msg)


def configs():
    """Every batch registered for tools/build-variety.cjs (tools/<key>-config.json)."""
    merged = {}
    for p in sorted(TOOLS.glob('*-config.json')):
        merged.update(json.loads(p.read_text()))
    return merged


def integrated(key):
    return f'src="{key}-q8line.js"' in (EDITOR / 'index.html').read_text()


def verified(key):
    return (DOCS / f'{key}-delivery.json').is_file()


def editor_files(key):
    return {sec: EDITOR / f'{key}-{suffix}.js' for sec, (suffix, _) in SECTIONS.items()}


def template_ids(path, cfg):
    """Numbers of the batch's designs that this file holds."""
    if not path.is_file():
        return set()
    own = range(cfg['first'], cfg['first'] + 6 * cfg.get('perSection', 4))
    return {int(x) for x in re.findall(r'''["'](\d{3,4})-[a-z0-9]''', path.read_text())} & set(own)


def max_id():
    ids = [1000]  # batches start at 1001; the numbers below belong to the examples of the project
    for sec in SECTIONS:
        for p in (OUT / sec).glob('*/*.png'):
            m = re.match(r'\d{4}-\d\d-\d\d-(\d{3,4})-', p.name)
            if m:
                ids.append(int(m.group(1)))
    for p in EDITOR.glob('*.js'):
        if not p.name.endswith('-assets.js'):
            ids += [int(x) for x in re.findall(r'''["'](\d{3,4})-[a-z][a-z0-9-]*["']''', p.read_text(errors='ignore'))]
    return max(ids)


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def section_totals():
    totals, keys = {}, configs()
    examples = Counter(re.findall(r'"section":"([\w-]+)"', (EDITOR / 'examples.js').read_text()))  # they come with the project
    for sec, (_, label) in SECTIONS.items():
        batches = [d for d in (OUT / sec).glob('[0-9][0-9]-*') if d.name[3:] in keys]  # not the one-off jobs saved next to them
        designs = sum(1 for d in batches for f in d.glob('*.png') if '-print-a4' not in f.name)
        totals[sec] = (label, len(batches) + bool(examples[sec]), designs + examples[sec])
    return totals


def run(cmd):
    print('  $ ' + ' '.join(Path(c).name if c.startswith('/') else c for c in cmd), flush=True)
    return subprocess.run(cmd, cwd=OUT).returncode


def update_request(**fields):
    req = json.loads(REQUEST.read_text()) if REQUEST.is_file() else {}
    req.update(fields)
    REQUEST.write_text(json.dumps(req, ensure_ascii=False, indent=2))


# ---------------------------------------------------------------- status
def cmd_status(_):
    cfgs = configs()
    open_keys = [k for k in cfgs if not verified(k)]
    req = json.loads(REQUEST.read_text()) if REQUEST.is_file() else {}
    print(f'Library: {sum(t[2] for t in section_totals().values())} designs. Registered batches: {len(cfgs)}.')
    if not open_keys:
        print('No unfinished batch. Next: python3 tools/batch.py new <key> --label "<Arabic name>" [--per-section 4]')
        return
    for key in open_keys:
        cfg, n = cfgs[key], cfgs[key].get('perSection', 4)
        print(f'\nUNFINISHED batch "{key}" ({cfg.get("label", "")}), {n} per section, started {cfg.get("date")}:')
        for sec, path in editor_files(key).items():
            ids = template_ids(path, cfg)
            folder = OUT / sec / cfg['folders'][sec]
            pngs = [p for p in folder.glob('*.png')] if folder.is_dir() else []
            print(f'  {sec:<28} templates {len(ids)}/{n}   exported {len(pngs)}/{n}   {path.name}')
        quality = DOCS / f'{key}-quality.json'
        steps = [('templates written', all(len(template_ids(p, cfg)) == n for p in editor_files(key).values()), f'write the missing designs in editor/{key}-<section>.js'),
                 ('exported', quality.is_file(), f'node tools/build-variety.cjs --batch={key}'),
                 ('integrated', integrated(key), f'python3 tools/batch.py integrate {key}'),
                 ('editor checked', (DOCS / f'{key}-editor-checks.json').is_file(), f'node tools/check-batch.cjs {key}'),
                 ('verified', False, f'python3 tools/batch.py verify {key}')]
        print('  ' + '   '.join(f'[{"x" if ok else " "}] {name}' for name, ok, _ in steps))
        print('  Next step: ' + next(cmd for _, ok, cmd in steps if not ok))
        if not integrated(key):
            print(f'  Or set it aside: python3 tools/batch.py drop {key}')
    if req.get('batch') in open_keys:
        print(f'\nPlan and progress: docs/current-design-request.json (status: {req.get("status")})')


# ---------------------------------------------------------------- new
def cmd_new(a):
    key, n = a.key, a.per_section
    if not re.fullmatch(r'[a-z][a-z0-9]{2,15}', key):
        die('key must be 3-16 lowercase English letters/digits, e.g. "harbor"')
    if key in RESERVED:
        die(f'"{key}" is a name the library uses itself — pick another name')
    cfgs = configs()
    if key in cfgs or list(EDITOR.glob(f'{key}-*.js')) or list(DOCS.glob(f'{key}-*')) or list(OUT.glob(f'*/[0-9][0-9]-{key}')):
        die(f'"{key}" is already used — pick another name')
    open_keys = [k for k in cfgs if not verified(k)]
    if open_keys:
        die(f'unfinished batch "{open_keys[0]}" — run python3 tools/batch.py status and finish or drop it first')
    if run(['node', str(TOOLS / 'check-batch.cjs'), key, '--baseline']) != 0:
        die('could not open the library in Chrome (see the message above); nothing was created')
    date = a.date or datetime.date.today().isoformat()
    first = max_id() + 1
    folders = {}
    for sec in SECTIONS:
        nums = [int(d.name[:2]) for d in (OUT / sec).glob('*') if d.is_dir() and re.match(r'\d\d-', d.name)]
        folders[sec] = f'{max(nums, default=0) + 1:02d}-{key}'
    (TOOLS / f'{key}-config.json').write_text(json.dumps(
        {key: {'label': a.label, 'first': first, 'perSection': n, 'date': date, 'folders': folders}}, ensure_ascii=False, indent=2) + '\n')
    print('Recording the current artwork so verify can prove nothing older changed …')
    rows = [{'path': str(p.relative_to(OUT)), 'sha256': sha256(p)}
            for sec in SECTIONS for p in sorted((OUT / sec).rglob('*')) if p.is_file() and p.suffix in ARTWORK]
    (DOCS / f'{key}-preserved-files.json').write_text(json.dumps(rows, indent=1))
    ids, nxt = {}, first
    for sec in SECTIONS:
        ids[sec] = list(range(nxt, nxt + n))
        nxt += n
    KEY = key.upper()
    REQUEST.write_text(json.dumps({
        'date': date, 'batch': key, 'label': a.label, 'perSection': n, 'status': 'designing',
        'sizesPerSection': SIZES[n],
        'sections': {sec: {'ids': ids[sec], 'folder': f'{sec}/{folders[sec]}',
                           'file': f'editor/{key}-{suffix}.js', 'global': f'window.{KEY}_{suffix.upper().replace("-", "_")}',
                           'plan': []} for sec, (suffix, _) in SECTIONS.items()},
        'note': 'Fill each section "plan" with one entry per design (id, size, job, archetype, hero, type, colour, device, headline) BEFORE drawing; update status as you go.'
    }, ensure_ascii=False, indent=2))
    print(f'\n✓ batch "{key}" ({a.label}): {n} per section, sizes {", ".join(SIZES[n])}, date {date}')
    for sec, (suffix, _) in SECTIONS.items():
        print(f'  {sec:<28} ids {ids[sec][0]}–{ids[sec][-1]}  →  editor/{key}-{suffix}.js  (window.{KEY}_{suffix.upper().replace("-", "_")})  →  {sec}/{folders[sec]}/')
    print('Plan file: docs/current-design-request.json')


# ---------------------------------------------------------------- assets
def cmd_assets(a):
    folder = OUT / 'assets' / a.key
    if not folder.is_dir():
        die(f'put the images for this batch in output/assets/{a.key}/ first')
    types = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp'}
    assets = {f'../assets/{a.key}/{p.name}': f'data:{types[p.suffix.lower()]};base64,{base64.b64encode(p.read_bytes()).decode()}'
              for p in sorted(folder.iterdir()) if p.suffix.lower() in types}
    (EDITOR / f'{a.key}-assets.js').write_text('window.DESIGN_ASSETS=Object.assign(window.DESIGN_ASSETS||{},' + json.dumps(assets, separators=(',', ':')) + ');\n')
    print(f'✓ bundled {len(assets)} images into editor/{a.key}-assets.js — reference them in templates as "../assets/{a.key}/<file>"')


# ---------------------------------------------------------------- integrate
def cmd_integrate(a):
    key = a.key
    cfg = configs().get(key) or die(f'no tools/{key}-config.json — start with: python3 tools/batch.py new {key} …')
    n, label, date = cfg.get('perSection', 4), cfg['label'], cfg['date']
    total = 6 * n
    quality_path = DOCS / f'{key}-quality.json'
    if not quality_path.is_file():
        die(f'export first: node tools/build-variety.cjs --batch={key}')
    report = json.loads(quality_path.read_text())
    if report['errors'] or len(report['designs']) != total:
        die(f'{quality_path.name}: {len(report["designs"])}/{total} designs, errors: {report["errors"]}')
    if sorted(Counter(d['section'] for d in report['designs']).values()) != [n] * 6:
        die(f'every section needs exactly {n} designs')
    files =[f'{key}-{suffix}.js' for suffix, _ in SECTIONS.values()]
    if (EDITOR / f'{key}-assets.js').is_file():
        files.insert(0, f'{key}-assets.js')
    exported = {d['png'] for d in report['designs']}
    stale = [p.relative_to(OUT).as_posix() for sec in SECTIONS for p in (OUT / sec / cfg['folders'][sec]).glob('*.png')]
    stale = [p for p in stale if p not in exported and '-print-a4' not in p]
    if stale:
        die('these pictures belong to a design that was renamed or removed; move them and their source/ files to output/.trash/ first:\n  ' + '\n  '.join(stale))
    totals = section_totals()

    p = EDITOR / 'index.html'
    s = p.read_text()
    if f'src="{key}-q8line.js"' not in s:
        s = s.replace('<script src="collections.js">', ''.join(f'<script src="{f}"></script>\n' for f in files) + '<script src="collections.js">', 1)
    # The page is bilingual: English text, Arabic in data-ar (see editor/lang.js).
    nav = '<nav class="collection-links" aria-label="Collections" data-ar-aria-label="المجموعات">'
    if f'/{key}-collection.html' not in s:
        s = s.replace(nav, f'{nav}\n      <a class="logo-collection-link" href="../previews/{key}-collection.html"><span data-ar="مجموعة {escape(label)} — {ar(total)} تصميمًا، {ar(n)} لكل قسم">'
                           f'{key.capitalize()} collection — {total} designs, {n} per section</span> <span aria-hidden="true">↗</span></a>', 1)
    for sec, (_, batches, designs) in totals.items():
        s = re.sub(rf'(data-section="{sec}">.*?<span class="section-count") data-ar=".*?">.*?</span>',
                   rf'\g<1> data-ar="{in_batches(designs, batches) if batches > 1 else counted(designs, DESIGNS)}">{designs} design{"s" if designs != 1 else ""}{f" in {batches} collections" if batches > 1 else ""}</span>', s, count=1)
    p.write_text(s)
    (OUT / 'index.html').write_text(s.replace('<head>', '<head>\n  <base href="./editor/">', 1))

    p = EDITOR / 'collections.js'
    s = p.read_text()
    KEY = key.upper()
    if f'window.{KEY}_TEMPLATES=' not in s:
        names = ','.join(f'...(window.{KEY}_{suffix.upper().replace("-", "_")}||[])' for suffix, _ in SECTIONS.values())
        s = s.replace('window.LATEST_TEMPLATES=', f'window.{KEY}_TEMPLATES=[{names}].sort((x,y)=>parseInt(y.id,10)-parseInt(x.id,10)); // newest first\n'
                      f'window.LATEST_TEMPLATES=window.{KEY}_TEMPLATES.length?window.{KEY}_TEMPLATES:', 1)
        s = s.replace('window.ORIGINAL_TEMPLATES=[', f'window.ORIGINAL_TEMPLATES=[...window.{KEY}_TEMPLATES,', 1)
    p.write_text(s)

    # The collection page groups the artworks into six labelled sections.
    preview = PREVIEWS / f'{key}-collection.html'
    html = preview.read_text()
    main = re.search(r'<main class="grid">(.*?)</main>', html, re.S)
    if main:
        cards = re.findall(r'<article>.*?</article>', main.group(1), re.S)
        by_section = {sec: [c for c, d in zip(cards, report['designs']) if d['section'] == sec] for sec in SECTIONS}
        blocks = [f'<section id="{sec}" class="design-section"><h2 class="section-title">{escape(sec_label)} <small>{ar(n)} تصاميم</small></h2>'
                  f'<div class="grid">{"".join(by_section[sec])}</div></section>' for sec, (_, sec_label) in SECTIONS.items()]
        html = html[:main.start()] + '<main>' + ''.join(blocks) + '</main>' + html[main.end():]
        html = html.replace('</style>', '.design-section{margin:0 0 55px;scroll-margin-top:25px}.section-title{font-family:Alexandria;font-weight:700;font-size:26px;margin-bottom:20px;display:flex;align-items:center;justify-content:space-between;gap:12px}.section-title small{font-family:Readex;font-weight:400;font-size:13px;color:#abb3be}</style>', 1)
        html = re.sub(r'<h1>.*?</h1>', f'<h1>{escape(label)}: {ar(total)} تصميمًا جديدًا</h1>', html, count=1)
        preview.write_text(html)

    for sec, (sec_label, batches, designs) in totals.items():
        entry = next(d for d in report['designs'] if d['section'] == sec)
        page = PREVIEWS / f'{sec}.html'
        s = page.read_text()
        s = re.sub(r'<span class="edition".*?</span>', f'<span class="edition" aria-label="{in_batches(designs, batches)}">{batches:02} — {designs}</span>', s, count=1)
        s = re.sub(r'(<p class="summary"><strong>).*?(</strong>)', rf'\g<1>{in_batches(designs, batches)}،\g<2>', s, count=1)
        if f'data-{key}-batch' not in s:
            folder = entry['png'].rsplit('/', 1)[0]
            card = (f'<article data-{key}-batch="{sec}"><a class="preview" href="{sec}-{key}.html" aria-label="عرض مجموعة {escape(label)}">'
                    f'<img loading="lazy" src="../{entry["png"]}" alt="مجموعة {escape(label)}"></a><div class="caption"><h2>مجموعة {escape(label)} '
                    f'<span class="new">جديد</span></h2><span class="number" aria-hidden="true">{batches:02}</span></div>'
                    f'<p class="size">{ar(n)} تصاميم · {SIZE_WORDS[n]} · <bdi>{date}</bdi></p><nav aria-label="روابط مجموعة {escape(label)}">'
                    f'<a class="edit" href="{sec}-{key}.html">عرض المجموعة ↗</a><a href="../{folder}/">فتح المجلد ↗</a></nav></article>')
            s = s.replace('<main aria-label="كل المجموعات">', '<main aria-label="كل المجموعات">' + card, 1)
        page.write_text(s)

    library_total = sum(t[2] for t in totals.values())
    p = OUT / 'readme-ar.md'
    s = p.read_text()
    paragraph = (f'المكتبة تضم **{library_total} تصميمًا**. تبويب «آخر الإضافات» يعرض مجموعة {label} ({date}): '
                 f'**{total} تصميمًا جديدًا، {n} لكل قسم** ({SIZE_WORDS[n]}). [عرض المجموعة الجديدة](previews/{key}-collection.html). '
                 'فوق المعرض روابط لجميع المجموعات السابقة لكل قسم.')
    s = re.sub(r'المكتبة تضم .*?(?=\n\n)', paragraph, s, count=1, flags=re.S)
    p.write_text(s)

    guide = [f'# مجموعة {label} — {date}', '', f'{total} تصميمًا جديدًا، {n} لكل قسم: {SIZE_WORDS[n]}.', '',
             f'[عرض التصاميم كلها](../previews/{key}-collection.html) · [المكتبة والمحرر](../index.html)', '']
    for sec, (_, sec_label) in SECTIONS.items():
        guide += [f'## {sec_label}', '', f'[عرض التصاميم](../previews/{sec}-{key}.html)', '']
        guide += [f'- [{d["name"]}](../{d["png"]}) · [تعديل](../index.html?template={d["id"]}) · [البرومبت](../{d["prompt"]})'
                  for d in report['designs'] if d['section'] == sec]
        guide.append('')
    (DOCS / f'{key}-guide-ar.md').write_text('\n'.join(guide))
    update_request(status='integrated')
    print(f'✓ integrated {total} designs. Next: node tools/check-batch.cjs {key}')


# ---------------------------------------------------------------- verify
def cmd_verify(a):
    key = a.key
    cfg = configs().get(key) or die(f'unknown batch "{key}"')
    n = cfg.get('perSection', 4)
    total = 6 * n
    if not (DOCS / f'{key}-quality.json').is_file():
        die(f'export first: node tools/build-variety.cjs --batch={key}')
    quality = json.loads((DOCS / f'{key}-quality.json').read_text())
    entries, problems = quality['designs'], []
    if quality['errors']:
        problems.append(f'render errors: {quality["errors"]}')
    if len(entries) != total or len({e['id'] for e in entries}) != total:
        problems.append(f'expected {total} unique designs, found {len(entries)}')
    files = []
    tail = 'Write the Arabic text exactly as given, correct right-to-left letter joining, no extra text, no logos, no watermarks.'
    for e in entries:
        if e['duplicateLayerIds'] or e['missingImages']:
            problems.append(f'{e["id"]}: duplicate layer ids or missing images')
        problems += [f'{e["id"]}: text "{t["text"][:30]}" outside canvas / story safe zone / font missing'
                     for t in e['texts'] if not (t['inside'] and t['fontReady'] and t['storySafe'])]
        for k in ('png', 'svg', 'json', 'prompt'):
            f = OUT / e[k]
            if not f.is_file() or not f.stat().st_size:
                problems.append(f'{e["id"]}: missing {k}')
                continue
            files.append({'path': e[k], 'bytes': f.stat().st_size, 'sha256': sha256(f)})
            if k == 'png' and struct.unpack('>II', f.read_bytes()[16:24]) != (e['width'], e['height']):
                problems.append(f'{e["id"]}: PNG has the wrong size')
            if k == 'prompt' and not f.read_text().rstrip().endswith(tail):
                problems.append(f'{e["id"]}: prompt must end with the standard last line')
    preserved = json.loads((DOCS / f'{key}-preserved-files.json').read_text())
    problems += [f'older file changed or missing: {r["path"]}' for r in preserved
                 if not (OUT / r['path']).is_file() or sha256(OUT / r['path']) != r['sha256']]
    checks = DOCS / f'{key}-editor-checks.json'
    if not checks.is_file() or not json.loads(checks.read_text()).get('passed'):
        problems.append(f'editor check missing — run: node tools/check-batch.cjs {key}')
    if problems:
        print('\n'.join('  ✗ ' + p for p in problems))
        die(f'{len(problems)} problem(s) — fix them. After a new export, run integrate and check-batch again before verify')
    (DOCS / f'{key}-delivery.json').write_text(json.dumps({
        'date': cfg['date'], 'batch': key, 'designs': total, 'sections': dict(Counter(e['section'] for e in entries)),
        'artworkFiles': len(files), 'previousFilesPreserved': len(preserved), 'editorVerified': True,
        'preview': f'previews/{key}-collection.html', 'files': files}, ensure_ascii=False, indent=2))
    update_request(status='complete')
    print(f'✓ verified {total} designs ({len(files)} files), editor checks, {len(preserved)} older files untouched.')


# ---------------------------------------------------------------- drop
def cmd_drop(a):
    key = a.key
    if key not in configs():
        die(f'unknown batch "{key}"')
    if integrated(key):
        die(f'"{key}" is already in the library; drop only works on unfinished batches')
    trash = OUT / '.trash' / f'{key}-{datetime.datetime.now():%Y%m%d-%H%M%S}'
    moved = []
    # Exact names only: a pattern such as *sun* would also take the files of a batch called "sunset".
    own = [TOOLS / f'{key}-config.json', PREVIEWS / f'{key}-collection.html', *(PREVIEWS / f'{sec}-{key}.html' for sec in SECTIONS)]
    candidates = [*EDITOR.glob(f'{key}-*.js'), *DOCS.glob(f'{key}-*'), *(p for p in [*own, OUT / 'assets' / key] if p.exists()),
                  *[d for sec in SECTIONS for d in (OUT / sec).glob(f'[0-9][0-9]-{key}')]]
    for p in candidates:
        dest = trash / p.relative_to(OUT)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(p), str(dest))
        moved.append(str(p.relative_to(OUT)))
    if REQUEST.is_file() and json.loads(REQUEST.read_text()).get('batch') == key:
        update_request(status='dropped')
    print(f'✓ moved {len(moved)} item(s) of "{key}" to {trash.relative_to(OUT)}/')


def main():
    if os.name == 'nt' and not sys.flags.utf8_mode:  # Windows reads and prints in the system code page; the library is UTF-8
        sys.exit(subprocess.run([sys.executable, '-X', 'utf8', *sys.argv]).returncode)
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('status')
    p = sub.add_parser('new')
    p.add_argument('key')
    p.add_argument('--label', required=True, help='Arabic collection name shown in the library')
    p.add_argument('--per-section', type=int, default=4, choices=(3, 4))
    p.add_argument('--date')
    for name in ('assets', 'integrate', 'verify', 'drop'):
        sub.add_parser(name).add_argument('key')
    a = ap.parse_args()
    {'status': cmd_status, 'new': cmd_new, 'assets': cmd_assets, 'integrate': cmd_integrate,
     'verify': cmd_verify, 'drop': cmd_drop}[a.cmd](a)


if __name__ == '__main__':
    main()
