#!/usr/bin/env python3
"""Bundle the browser test build into one HTML file (scripts and CSS inlined, Google Fonts kept).
Usage: python3 historical_td/tools/build_artifact.py OUT.html"""
import pathlib, re, sys
game = pathlib.Path(__file__).resolve().parent.parent / 'game'
html = (game / 'play.html').read_text()
html = html.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + (game / 'style.css').read_text() + '\n</style>')
html = re.sub(r'<script src="([\w.-]+)"></script>', lambda m: '<script>\n' + (game / m.group(1)).read_text() + '\n</script>', html)
assert '<script src=' not in html
pathlib.Path(sys.argv[1]).write_text(html)
print('wrote', sys.argv[1], len(html) // 1024, 'KB')
