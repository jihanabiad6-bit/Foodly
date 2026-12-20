"""Review recipe photos against dish names, then search Openverse for replacements."""
import concurrent.futures as cf, json, re, subprocess, time, unicodedata, urllib.parse as p, urllib.request as u
from pathlib import Path
root=Path(__file__).resolve().parents[1]
recipes=json.loads(subprocess.check_output(['node','--import','tsx','-e',
 "import('./server/seedRecipes.ts').then(m=>console.log(JSON.stringify(m.ALL_SEED_RECIPES.map(r=>[r.slug,r.title_en]))))"],cwd=root,encoding='utf8').strip().splitlines()[-1])
old=json.loads((root/'server/recipe-photos.json').read_text(encoding='utf8'))
articles=dict(x.strip().split('|',1) for x in (root/'tools/photo_articles.txt').read_text(encoding='utf8').splitlines() if '|' in x)
def tokens(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()
    return set(re.findall('[a-z]{3,}',s))
groups=[
 {'chicken','poulet','pollo','hen'}, {'beef','lamb','mutton','pork','carnitas','alpastor'},
 {'tuna','thon','atun'}, {'salmon','saumon'}, {'fish','poisson','seafood','shrimp','prawn'},
 {'vegetarian','vegan','veggie','vegetable','vegetables','legumes'}, {'egg','eggs','omelette','omelet'},
]
aliases={'tagine':{'tagine','tajine','tangine'},'tajine':{'tagine','tajine','tangine'},
 'couscous':{'couscous','cuscus','cous cous'},'omelette':{'omelette','omelet'},
 'salad':{'salad','salade'},'noodles':{'noodles','noodle','nouilles'},
 'pancake':{'pancake','pancakes'},'pasta':{'pasta','spaghetti','penne'},
 'yogurt':{'yogurt','yoghurt','joghurt'},'ramen':{'ramen','ramen'},
 'soup':{'soup','soupe','broth'},'curry':{'curry','kari'},
 'sandwich':{'sandwich','sandwiches'},'rice':{'rice','riz'},
 'wrap':{'wrap','wraps','durum'},'pizza':{'pizza','margherita'},
 'lentils':{'lentils','lentil','lentilles','dal','dahl'}}
stop=set('moroccan korean japanese italian french indian mexican turkish chinese mediterranean classic homemade quick budget simple fresh traditional style with and the a of to in for served creamy spicy crispy pan seared skillet food dish meal recipe'.split())
def expanded(w):
    out=set(w)
    for k,v in aliases.items():
        if k in w: out.update(v)
    return out
def requirements(slug,title):
    t=tokens(title)-stop; a=tokens(articles.get(slug,''))-stop
    # The dish name must occur, with extra ingredients checked separately.
    return t,a
def score(slug,title,photo_title):
    t,a=requirements(slug,title); f=expanded(tokens(photo_title))
    if not f: return -100
    core=expanded(a)
    if core and not (core & f): return -100
    for g in groups:
        if t & g and not (f & g): return -100
    if any((f & g) and not (t & g) for g in groups[:5]) and not (t & groups[0] or t & groups[1] or t & groups[2] or t & groups[3] or t & groups[4]):
        return -100
    return 4*len(core&f)+2*len(t&f)-.05*len(f-t-core)
def search(query):
    url='https://api.openverse.org/v1/images/?'+p.urlencode({'q':query,'license_type':'commercial','category':'photograph','page_size':15})
    for attempt in range(2):
        try:
            with u.urlopen(u.Request(url,headers={'User-Agent':'FoodlyPhotoAudit/1.0'}),timeout=10) as r: return json.load(r).get('results',[])
        except Exception as e:
            if attempt: return []
            time.sleep(2)
    return []
def review(row):
    slug,title=row; existing=old.get(slug)
    options=[]
    if existing and score(slug,title,existing.get('title',''))>0:
        options.append((score(slug,title,existing['title'])+2,existing))
    # Search the expanded catalogue whenever the existing caption lacks key ingredients.
    if not options:
        query=' '.join(sorted(tokens(title)-stop))
        for item in search(query):
            caption=item.get('title') or ''
            s=score(slug,title,caption)
            if s<=0 or not item.get('url') or not item.get('foreign_landing_url'): continue
            if item.get('license') not in ('by','by-sa','cc0','pdm'): continue
            options.append((s,{'url':item['url'],'title':caption,'source':item['foreign_landing_url'],
                'author':item.get('creator') or 'See source','license':item['license'].upper(),
                'licenseUrl':item.get('license_url') or ''}))
    return slug,sorted(options,key=lambda x:-x[0])
with cf.ThreadPoolExecutor(max_workers=3) as pool: results=list(pool.map(review,recipes))
used=set(); out={}; report={}
for slug,options in sorted(results,key=lambda r:len(r[1])):
    for _,photo in options:
        key=photo.get('source') or photo['url']
        if key in used: continue
        used.add(key);out[slug]=photo;break
    report[slug]=out.get(slug,{}).get('title')
(root/'server/recipe-photos-reviewed.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
(root/'docs/photo-match-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
print('Matched',len(out),'of',len(recipes),'photos. Unmatched require review.',flush=True)
