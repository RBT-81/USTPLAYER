#!/usr/bin/env python3
"""
UST Player — build.

    python3 tools/build.py                 # → dist/index.html
    python3 tools/build.py --release v121 [name]  # also writes index.html, versions/v121/index.html, ust_player_v121.html at the repository root

The player ships as ONE self-contained HTML file (it must open from the disk, offline, in a browser or Electron).
For people working on it, the sources live in src/ as small files; this script puts them back together:

    src/index.template.html   the page skeleton with placeholders  <!--@CSS-->  <!--@BODY-->  <!--@EMBED:…-->  <!--@JS-->
    src/css/*.css             styles, in the order of src/build.json → manifest.css
    src/body.html             the markup of the page
    src/js/*.js               the script, in the order of src/build.json → manifest.js (ONE classic script: the files share
                              one global scope, exactly as before the split — order matters, see docs/ARCHITECTURE.md)
    src/ustp1/generateur.html the USTp sign generator / editor (a complete page, embedded as base64, run in an iframe)
    src/ustp2/ustp2.html      the USTp.2 matter / physics editor (idem)

No dependency: Python 3 only.
"""
import base64, json, os, sys, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')


def read(p):
    with open(os.path.join(SRC, p), encoding='utf-8') as f:
        return f.read()


def joined(files):
    """Concatenates source files; each file ends with a newline, the block is inserted without the last one."""
    return ''.join(read(f) for f in files).rstrip('\n')


def with_shared(text):
    """Pages embedded in the player (USTp.2…) receive the shared modules where they say <!--@SHARED:name-->."""
    out = []
    for line in text.split('\n'):
        t = line.strip()
        if t.startswith('<!--@SHARED:') and t.endswith('-->'):
            name = t[len('<!--@SHARED:'):-3]
            out.append('<script>\n' + read('shared/%s.js' % name).rstrip('\n') + '\n</script>')
        else:
            out.append(line)
    return '\n'.join(out)


def page(path):
    """An embedded page, ready (shared modules in): its text."""
    return with_shared(read(path))


def b64(path):
    return base64.b64encode(page(path).encode('utf-8')).decode('ascii')


def build():
    cfg = json.loads(read('build.json'))
    out = []
    for line in read('index.template.html').split('\n'):
        t = line.strip()
        if t == '<!--@CSS-->':
            out.append(joined(cfg['manifest']['css']))
        elif t == '<!--@JS-->':
            out.append(joined(cfg['manifest']['js']))
        elif t == '<!--@BODY-->':
            out.append(read('body.html').rstrip('\n'))
        elif t == '<!--@EMBED:ustp2-->':
            out.append(cfg['embed']['ustp2']['tag'] + b64('ustp2/ustp2.html') + '</script>')
        elif t == '<!--@EMBED:ustp1-->':
            e, w = cfg['embed']['ustp1'], cfg['embed']['ustp1'].get('width', 120)
            data = b64('ustp1/generateur.html')
            rows = [data[i:i + w] for i in range(0, len(data), w)]
            out.append(e['tag'] + '\n' + '\n'.join(rows) + '\n</script>')
        else:
            out.append(line)
    return '\n'.join(out), cfg


def main():
    html, cfg = build()
    os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
    dst = os.path.join(ROOT, 'dist', 'index.html')
    with open(dst, 'w', encoding='utf-8') as f:
        f.write(html)
    print('built', dst, len(html), 'characters')
    # the embedded editors, also as standalone pages (to work on them alone: open dist/ustp2.html)
    for name, path in (('ustp2.html', 'ustp2/ustp2.html'), ('generateur_ustp1.html', 'ustp1/generateur.html')):
        with open(os.path.join(ROOT, 'dist', name), 'w', encoding='utf-8') as f:
            f.write(page(path))
    if '--release' in sys.argv:
        i = sys.argv.index('--release')
        v = sys.argv[i + 1]
        name = sys.argv[i + 2] if len(sys.argv) > i + 2 and not sys.argv[i + 2].startswith('-') else ''
        app = ROOT   # the repository root is the app folder (index.html, versions/)
        for p in (os.path.join(app, 'index.html'), os.path.join(app, 'versions', v, 'index.html'), os.path.join(app, 'ust_player_%s%s.html' % (v, '_' + name if name else ''))):
            os.makedirs(os.path.dirname(p), exist_ok=True)
            shutil.copyfile(dst, p)
            print('  →', p)


if __name__ == '__main__':
    main()
