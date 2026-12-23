#!/usr/bin/env python3
"""Bundle the game (kindred/proto) into Kindred/Web/index.html for the iOS app.

Runs automatically as an Xcode pre-build step; you can also run it by hand:
    python3 kindred/ios/build_web.py
Everything is inlined into one HTML file except the fonts, which live in Web/fonts/ so the app
works fully offline.
"""
import pathlib
import re

here = pathlib.Path(__file__).resolve().parent
proto = here.parent / 'proto'
web = here / 'Kindred' / 'Web'

html = (proto / 'play.html').read_text()
fonts = (web / 'fonts' / 'fonts.css').read_text()

# drop the Google Fonts links: the app uses the bundled copies
html = re.sub(r'<link rel="(?:preconnect|stylesheet)" href="https://fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>\n?', '', html)
html = html.replace('<style>\n', '<style>\n' + fonts + '\n', 1)
html = html.replace('<title>Kindred – Test Levels</title>', '<title>Kindred</title>')
html = re.sub(r'<script src="([\w.-]+)"></script>',
              lambda m: '<script>\n' + (proto / m.group(1)).read_text() + '\n</script>', html)
assert '<script src=' not in html and 'fonts.googleapis' not in html

out = web / 'index.html'
if not out.exists() or out.read_text() != html:
    out.write_text(html)
    print(f'wrote {out} ({len(html) // 1024} KB)')
else:
    print('Web/index.html up to date')

# Website edition (first trip + daily + weekly, the rest links to the App Store): kindred/site/play/
import shutil
site = here.parent / 'site' / 'play'
site.mkdir(parents=True, exist_ok=True)
page = html.replace('<script>', '<script>window.__KINDRED_WEB__ = true;</script>\n<script>', 1)
page = page.replace('<title>Kindred</title>', '<title>Kindred: play the daily word puzzle</title>\n<meta name="description" content="Sort the words that belong together. A calm word puzzle played like solitaire: a free daily puzzle, a weekly themed trip and the first 10 levels.">')
(site / 'index.html').write_text(page)
shutil.copytree(web / 'fonts', site / 'fonts', dirs_exist_ok=True)
print(f'wrote {site / "index.html"} (website edition)')
