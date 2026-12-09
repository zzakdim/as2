#!/usr/bin/env python3
"""Bundle the game (historical_td/game) into Muster/Web/index.html for the iOS app.

Runs automatically as an Xcode pre-build step; you can also run it by hand:
    python3 historical_td/ios/build_web.py
Everything is inlined into one HTML file except the fonts, which live in Web/fonts/ so the app
works fully offline.
"""
import pathlib
import re

here = pathlib.Path(__file__).resolve().parent
game = here.parent / 'game'
web = here / 'Muster' / 'Web'

html = (game / 'play.html').read_text()
fonts = (web / 'fonts' / 'fonts.css').read_text()
css = (game / 'style.css').read_text()

# drop the Google Fonts links: the app uses the bundled copies
html = re.sub(r'<link rel="(?:preconnect|stylesheet)" href="https://fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>\n?', '', html)
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + fonts + '\n' + css + '\n</style>')
html = re.sub(r'<title>[^<]*</title>', '<title>Muster</title>', html)
html = re.sub(r'<meta name="claude:search"[^>]*>\n?', '', html)
html = re.sub(r'<script src="([\w.-]+)"></script>',
              lambda m: '<script>\n' + (game / m.group(1)).read_text() + '\n</script>', html)
for bad in ('<script src=', 'fonts.googleapis', 'href="style.css"'):
    assert bad not in html, bad

out = web / 'index.html'
if not out.exists() or out.read_text() != html:
    out.write_text(html)
    print(f'wrote {out} ({len(html) // 1024} KB)')
else:
    print('Web/index.html up to date')
