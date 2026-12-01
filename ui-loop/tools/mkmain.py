#!/usr/bin/env python3
"""1 Dec: publish the preview as the main site. Inverse of mkpreview.py:
public/preview/index.html -> public/index.html, with the live backend (/navigator-claude = D workflows),
the main storage key, no noindex and the normal title."""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parents[2] / 'public'
s = (root / 'preview' / 'index.html').read_text(encoding='utf-8')
subs = [
    ("navigator: '/navigator-test'", "navigator: '/navigator-claude'"),
    ("storageKey: 'bevnav.preview.v1'", "storageKey: 'bevnav.v1'"),
    ('<meta name="robots" content="noindex">\n', ''),
    ('<title>BEV Navigator (preview)</title>', '<title>BEV Navigator</title>'),
]
for a, b in subs:
    if s.count(a) != 1: sys.exit(f'pattern not found once: {a}')
    s = s.replace(a, b)
(root / 'index.html').write_text(s, encoding='utf-8')
print('main built', len(s))
