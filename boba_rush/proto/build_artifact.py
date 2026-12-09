#!/usr/bin/env python3
"""Inline engine.js into play.html -> dist/rush.html (one self-contained file for sharing)."""
import pathlib, re
here = pathlib.Path(__file__).resolve().parent
html = (here / 'play.html').read_text()
html = re.sub(r'<script src="([\w.-]+)"></script>', lambda m: '<script>\n' + (here / m.group(1)).read_text() + '\n</script>', html)
out = here / 'dist' / 'rush.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html)
print('wrote', out, len(html) // 1024, 'KB')
