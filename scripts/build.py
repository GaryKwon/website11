"""Offline bundler for local-file and GitHub Pages use. Independent ES modules remain as source."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
files=['js/core/util.js','js/core/storage.js','js/core/export.js','js/core/gallery.js','js/engines/algorithm-core.js','js/engines/kinetic.js','js/engines/particles.js','js/engines/posters.js','js/engines/algorithms.js','js/app.js']
output=['/* MOTION LAB offline runtime. Generated from ES modules by scripts/build.py */','(function(){\n"use strict";']
for path in files:
    content=(root/path).read_text(encoding='utf-8')
    content=re.sub(r'^import .*?;\s*$', '', content,flags=re.MULTILINE)
    content=re.sub(r'^export\s+(?=(?:const|let|class|function|async)\b)', '', content,flags=re.MULTILINE)
    output.append(f'\n/* SOURCE: {path} */\n{content}')
output.append('\n})();')
target=root/'js/app.bundle.js'
target.write_text('\n'.join(output), encoding='utf-8')
print(f'Built {target.relative_to(root)}: {target.stat().st_size:,} bytes')
