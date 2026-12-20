"""Find reusable Commons photographs for the seeded recipes. Run from project root."""
import concurrent.futures, html, json, re, subprocess, time, unicodedata, urllib.parse, urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
raw=subprocess.check_output(['node','--import','tsx','-e',
    "import('./server/seedRecipes.ts').then(m=>console.log(JSON.stringify(m.ALL_SEED_RECIPES.map(r=>[r.slug,r.title_en]))))"],cwd=ROOT,encoding='utf8')
recipes=json.loads(raw.strip().splitlines()[-1])
stop=set('moroccan korean italian japanese mediterranean french mexican indian turkish chinese american classic homemade quick budget easy fresh healthy traditional style simple with and the a of to in for served creamy spicy crispy spicy pan seared skillet student light'.split())
def tokens(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
    return [w for w in re.findall(r'[a-z0-9]+',s) if w not in stop and len(w)>2]
def lookup(recipe):
    slug,title=recipe
    words=tokens(title)
    query=' '.join(words[:5])
    params={'action':'query','format':'json','generator':'search','gsrsearch':query,
        'gsrnamespace':'6','gsrlimit':'12','prop':'imageinfo','iiprop':'url|extmetadata|sha1','iiurlwidth':'900'}
    url='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params)
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'FoodlyRecipeResearch/1.0 (educational recipe attribution project)'})
            with urllib.request.urlopen(req,timeout=15) as response: data=json.load(response)
            break
        except Exception:
            if attempt==2: return slug,[]
            time.sleep(1+attempt)
    choices=[]
    for page in data.get('query',{}).get('pages',{}).values():
        info=(page.get('imageinfo') or [{}])[0]; meta=info.get('extmetadata',{})
        get=lambda k:html.unescape(re.sub('<[^>]+>','',meta.get(k,{}).get('value',''))).strip()
        license=get('LicenseShortName')
        if not (license.startswith('CC BY') or license in ('CC0','Public domain','Public Domain')) or 'NC' in license or 'ND' in license: continue
        name=page.get('title','').removeprefix('File:')
        if not re.search(r'\.(jpe?g|png|webp)$',name,re.I): continue
        found=set(tokens(re.sub(r'\.[^.]+$','',name))); target=set(words)
        overlap=len(found & target)
        if overlap<min(2,len(target)) or not info.get('thumburl'): continue
        score=overlap*3-len(target-found)*1.5-len(found-target)*0.15
        choices.append({'score':score,'title':name,'url':info['thumburl'],'source':info['descriptionurl'],
            'author':get('Artist')[:250] or 'Wikimedia contributor','license':license,'licenseUrl':get('LicenseUrl'),
            'sha1':info.get('sha1') or info['url']})
    return slug,sorted(choices,key=lambda x:-x['score'])
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    results=list(pool.map(lookup,recipes))
used=set(); output={}; review=[]
for slug,choices in sorted(results,key=lambda x:len(x[1])):
    selected=next((c for c in choices if c['sha1'] not in used),None)
    if selected:
        used.add(selected['sha1']); output[slug]={k:v for k,v in selected.items() if k not in ('score','sha1')}
        review.append([slug,selected['title'],selected['score']])
    else: review.append([slug,None,0])
(ROOT/'server/recipe-images.json').write_text(json.dumps(output,ensure_ascii=False,indent=2),encoding='utf8')
(ROOT/'docs/recipe-image-review.json').write_text(json.dumps(review,ensure_ascii=False,indent=2),encoding='utf8')
print(f'{len(output)}/{len(recipes)} images found; review required for visual accuracy')
