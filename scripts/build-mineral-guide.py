"""Rebuild the static Mongolian guide after editing guide-content.tsv."""
from pathlib import Path
import json,re
root=Path(__file__).resolve().parent.parent
rows={}
for line in (root/'scripts/guide-content.tsv').read_text().splitlines():
    name,summary,occurrence,extraction,uses=line.split('\t')
    rows[name]=dict(summary=summary,occurrence=occurrence,extraction=extraction,uses=uses)
minerals=json.loads(re.search(r'const M\s*=\s*(\[.*?\]);',(root/'index.html').read_text(),re.S)[1])
assert set(rows)=={m['n'] for m in minerals},'Эрдэс бүрд тайлбар байх ёстой'
(root/'mineral-guide.js').write_text('const MINERAL_GUIDES = '+json.dumps(rows,ensure_ascii=False,indent=2)+';\n')
print(len(rows),'эрдсийн тайлбар бэлтгэв')
