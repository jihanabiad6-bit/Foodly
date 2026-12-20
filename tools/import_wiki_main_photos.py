import json,re,urllib.parse as p,urllib.request as u,time,html
from pathlib import Path
root=Path(__file__).resolve().parents[1]
articles=dict(x.strip().split('|',1) for x in (root/'tools/photo_articles.txt').read_text(encoding='utf8').splitlines() if '|' in x)
def query(host,params):
    url='https://'+host+'/w/api.php?'+p.urlencode(dict(action='query',format='json',**params))
    for i in range(2):
        try:
            with u.urlopen(u.Request(url,headers={'User-Agent':'FoodlyPhotoProject/1.0'}),timeout=8) as r: return json.load(r)
        except Exception:
            if i: return {}
            time.sleep(1)
    return {}
titles=list(dict.fromkeys(articles.values())); pages={}
for i in range(0,len(titles),40):
    batch=titles[i:i+40]
    data=query('en.wikipedia.org',{'titles':'|'.join(batch),'redirects':'1','prop':'pageimages','piprop':'name|original|thumbnail','pithumbsize':'800'})
    q=data.get('query',{}); alias={x['from']:x['to'] for x in q.get('normalized',[])+q.get('redirects',[])}
    found={x['title']:x for x in q.get('pages',{}).values()}
    for t in batch:
        c=t
        for _ in range(5): c=alias.get(c,c)
        if c in found: pages[t]=found[c]
    time.sleep(.5)
selected={}; used=set()
for slug,t in articles.items():
    d=pages.get(t,{})
    name=d.get('pageimage',''); url=d.get('original',{}).get('source','').split('?')[0]
    if not re.search(r'\.(jpe?g|webp)$',name,re.I) or '/wikipedia/commons/' not in url or name in used: continue
    if re.search(r'\b(logo|painting|illustration|diagram|drawing|map|icon)\b',name,re.I): continue
    thumb=d.get('thumbnail',{}).get('source','').split('?')[0]
    used.add(name); selected[slug]={'name':name,'url':thumb if '/wikipedia/commons/' in thumb else url}
names=[v['name'] for v in selected.values()]; meta={}
for i in range(0,len(names),40):
    batch=names[i:i+40]
    data=query('commons.wikimedia.org',{'titles':'|'.join('File:'+n for n in batch),'prop':'imageinfo','iiprop':'extmetadata|url'})
    q=data.get('query',{}); aliases={x['from']:x['to'] for x in q.get('normalized',[])+q.get('redirects',[])}
    found={x['title']:x for x in q.get('pages',{}).values()}
    for n in batch:
        k='File:'+n
        for _ in range(5): k=aliases.get(k,k)
        info=(found.get(k,{}).get('imageinfo') or [{}])[0]; m=info.get('extmetadata',{})
        val=lambda key:html.unescape(re.sub('<[^>]+>','',m.get(key,{}).get('value',''))).strip()
        lic=val('LicenseShortName')
        if lic and (lic.startswith('CC BY') or lic.lower() in ('cc0','public domain')) and 'NC' not in lic and 'ND' not in lic:
            meta[n]={'source':info.get('descriptionurl','https://commons.wikimedia.org/wiki/File:'+p.quote(n)),
              'author':val('Artist')[:300] or 'Wikimedia contributor','license':lic,'licenseUrl':val('LicenseUrl')}
    time.sleep(.5)
out={}
for slug,v in selected.items():
    if v['name'] in meta: out[slug]=dict(url=v['url'],title=v['name'],**meta[v['name']])
old=json.loads((root/'server/recipe-images.json').read_text(encoding='utf8'))
for slug,v in old.items():
    if slug not in out and v.get('license') and v.get('url') and not any(x.get('title')==v.get('title') for x in out.values()): out[slug]=v
(root/'server/recipe-photos.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
print('Licensed real photos',len(out),'of',len(articles),flush=True)
