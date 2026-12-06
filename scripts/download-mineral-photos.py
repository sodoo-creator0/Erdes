"""Download openly licensed specimen photos with author and license attribution.
Run at the repository root. Existing pairs are reused; no runtime service is needed.
Only public Wikimedia Commons pages and their image hosts are requested.
"""
import argparse, concurrent.futures, html, json, re, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HEADERS = {'User-Agent': 'ErdesEducationalReference/1.0'}
refs = json.loads((ROOT/'scripts/mineral-references.json').read_text())
minerals = json.loads(re.search(r'const M\s*=\s*(\[.*?\]);', (ROOT/'index.html').read_text(), re.S)[1])
output_path = ROOT/'mineral-photos.js'
selections = json.loads((ROOT/'scripts/photo-selections.json').read_text())
existing = json.loads(output_path.read_text().split('=',1)[1].strip().removesuffix(';')) if output_path.exists() else {}

def fetch(url, binary=False):
    host = urllib.parse.urlsplit(url).hostname
    if host not in ['commons.wikimedia.org','upload.wikimedia.org','thumb.wikimedia.org']:
        raise ValueError('Зөвшөөрөгдөөгүй зургийн хаяг')
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as response:
        data = response.read()
        return data if binary else html.unescape(data.decode())

def plain(value):
    return html.unescape(re.sub(r'<[^>]+>', '', value)).strip()

def collect(item):
    i,(title,category)=item
    name=minerals[i]['n']
    result=existing.get(name, {'reference':'https://en.wikipedia.org/wiki/'+urllib.parse.quote(title.replace(' ','_')), 'photos':[]})
    photos=result['photos'][:]
    used={p.get('source') for p in photos}
    for cat in dict.fromkeys([category,title]):
        if len(photos)>=2: break
        try:
            page=fetch('https://commons.wikimedia.org/wiki/Category:'+urllib.parse.quote(cat.replace(' ','_')))
        except Exception: page=''
        entries=re.findall(r'<li class="gallerybox".*?</li>',page,re.S)
        if cat == category:
            entries = [f'<a href="/wiki/File:{urllib.parse.quote(f.replace(" ","_"))}"></a>' for f in selections.get(name,[])] + entries
        keyword=re.sub(r'[^a-z]','',title.lower().split('(')[0].split()[0])[:5]
        if keyword == 'nativ': keyword = re.sub(r'[^a-z]','',title.lower().split()[-1])[:5]
        def score(entry):
            match=re.search(r'href="(/wiki/File:[^"]+)"',entry)
            filename=urllib.parse.unquote(match[1].split('/wiki/File:')[-1]).lower() if match else ''
            stem=re.sub(r'[^a-z]','',filename)
            return (0 if stem.startswith(keyword) else 1 if keyword in stem else 2, len(filename))
        entries.sort(key=lambda e: (-1,0) if any(urllib.parse.quote(f.replace(' ','_')) in e for f in selections.get(name,[])) else score(e))
        for entry in entries[:20]:
            match=re.search(r'href="(/wiki/File:[^"]+)"',entry)
            if not match: continue
            source='https://commons.wikimedia.org'+match[1]
            filename=urllib.parse.unquote(match[1].split('/wiki/File:')[-1])
            if not re.search(re.escape(keyword), re.sub(r'[^a-z]', '', filename.lower())): continue
            if source in used or not re.search(r'\.(?:jpe?g|png)$',filename,re.I): continue
            if re.search(r'diagram|structure|thin.section|XPL|PPL|map|schema|periodic|1911|logo|spectr|phase|unit.cell|chart|molec|synthesi|drawing|BSE|triangle|DiTri|sculpture|sedan|treemap|poster|fertilizer|density|advertisement|logo',filename,re.I): continue
            try:
                filepage=fetch(source)
                license_match=re.search(r'<span[^>]*class="licensetpl_short"[^>]*>(.*?)</span>',filepage,re.S)
                license_url=re.search(r'<span[^>]*class="licensetpl_link"[^>]*>(.*?)</span>',filepage,re.S)
                author_match=re.search(r'<td[^>]*id="fileinfotpl_aut"[^>]*>.*?</td>\s*<td[^>]*>(.*?)</td>',filepage,re.S)
                if not license_match: continue
                license_name=plain(license_match[1])
                if not license_name.startswith(('CC BY','CC0','Public domain','PD')): continue
                image_match=re.search(r'<div class="fullImageLink".*?<img[^>]*src="([^"]+)"',filepage,re.S)
                if not image_match: continue
                raw=fetch(image_match[1],binary=True)
                if not(raw.startswith(b'\xff\xd8') or raw.startswith(b'\x89PNG')): continue
                suffix='jpg' if raw.startswith(b'\xff\xd8') else 'png'
                slot=next(j for j in (1,2) if not any(f'/{i:03d}-{j}.' in p['src'] for p in photos))
                path=f'assets/minerals/{i:03d}-{slot}.{suffix}'
                (ROOT/path).write_bytes(raw)
                photos.append({'src':path,'caption':f'{name} — дээж','author':plain(author_match[1]) if author_match else 'Wikimedia Commons','license':license_name,'licenseUrl':plain(license_url[1]) if license_url else source,'source':source,'originalTitle':filename})
                used.add(source)
                if len(photos)>=2: break
            except Exception: continue
    result['photos']=photos
    return name,result

parser=argparse.ArgumentParser()
parser.add_argument('--only',nargs='*',help='Зөвхөн заасан эрдсийн зураг бэлтгэх')
args=parser.parse_args()
needed=[(i,ref) for i,ref in enumerate(refs) if len(existing.get(minerals[i]['n'],{}).get('photos',[]))<2 and (not args.only or minerals[i]['n'] in args.only)]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    for name,result in pool.map(collect,needed):
        existing[name]=result
        print(f'{name}: {len(result["photos"])} зураг',flush=True)
        output_path.write_text('const MINERAL_PHOTOS = '+json.dumps(existing,ensure_ascii=False,indent=2)+';\n')
print('Нийт зураг:',sum(len(v['photos']) for v in existing.values()),flush=True)
