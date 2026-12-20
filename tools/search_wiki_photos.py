"""Find licensed dish photographs on Wikipedia and record their Commons credits."""
import concurrent.futures, html, json, re, subprocess, time, sys
import urllib.request as u, urllib.parse as p
from pathlib import Path
root=Path(__file__).resolve().parents[1]
recipes=json.loads(subprocess.check_output(['node','--import','tsx','-e',
 "import('./server/seedRecipes.ts').then(m=>console.log(JSON.stringify(m.ALL_SEED_RECIPES.map(r=>[r.slug,r.title_en]))))"],cwd=root,encoding='utf8').strip().splitlines()[-1])
if len(sys.argv)>1: recipes=[r for r in recipes if r[0] in sys.argv[1:]]
articles=dict(x.strip().split('|',1) for x in (root/'tools/photo_articles.txt').read_text(encoding='utf8').splitlines() if '|' in x)
baseline=json.loads((root/'server/recipe-photos-v2.json').read_text(encoding='utf8'))
old=json.loads((root/'server/recipe-photos.json').read_text(encoding='utf8'))
latest=json.loads((root/'server/recipe-photos-reviewed.json').read_text(encoding='utf8'))
# Only retain captions that name the prepared dish sufficiently clearly.
safe=set('harira-marocaine-express zaalouk-marocain bibimbap-coreen-equilibre ratatouille-francaise poulet-roti-pommes-terre bissara-marocaine kimchi-fried-rice-express korean-spicy-chicken-wings pates-arrabbiata salade-caprese-economique bruschetta-tomate-ail focaccia-express-poele yakisoba-nouilles-sautees katsu-poulet-croustillant mujaddara-riz-lentilles houmous-maison-pain omelette-espagnole-patatas soupe-tomate-rotie gratin-pommes-terre croque-monsieur-poele huevos-rancheros fajitas-poulet-poivrons chana-masala-pois-chiches naan-rapide-yaourt lahmacun-express-viande soupe-chinoise-oeuf mac-and-cheese-etudiant pates-ail-huile-olive panna-cotta-express-it dorayaki-japonais'.split())
approved_old=set('couscous-royal-marocain donburi-poulet-riz salade-grecque-mediterraneenne menemen-turc-matin maakouda-pommes-terre korean-egg-roll minestrone-legumes okonomiyaki-chou-oeuf aloo-gobi-pommes-terre baghrir-miel-maroc pain-perdu-francais flan-espagnol-express'.split())
excluded=set('soupe-semoule-lait soupe-nouilles-claire dahl-lentilles-indien burger-poulet-maison borek-fromage-epinards'.split())
headers={'User-Agent':'FoodlyRecipeResearch/1.0 (recipe photograph attribution)'}
def fetch(url):
    for attempt in range(2):
        try:
            with u.urlopen(u.Request(url,headers=headers),timeout=12) as r: return json.load(r)
        except Exception:
            if not attempt: time.sleep(1)
    return {}
def clean(s):
    return html.unescape(re.sub('<[^>]+>',' ',str(s or ''))).strip()
def words(s):
    return set(re.findall(r'[a-z]{3,}',str(s).lower()))
protein=[{'chicken','poulet','pollo'}, {'beef','lamb','mutton','meatball','meatballs'}, {'tuna','thon'}, {'salmon'}, {'egg','eggs','omelette','omelet'}]
def permitted(title, article, caption):
    t=words(title); c=words(article+' '+caption)
    for group in protein:
        if t & group and not c & group: return False
    return True
def lookup(row):
    slug,title=row
    if slug in excluded: return slug,None
    if slug in safe and slug in baseline: return slug,baseline[slug]
    if slug in latest and slug not in baseline: return slug,latest[slug]
    if slug in approved_old and slug in old: return slug,old[slug]
    article=articles.get(slug,'')
    if not article: return slug,None
    for name in dict.fromkeys([article,title]):
        page=fetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+p.quote(name.replace(' ','_'),safe=''))
        original=page.get('originalimage',{}).get('source','')
        if not original or '/commons/' not in original: continue
        filename=p.unquote(p.urlparse(original).path.split('/')[-1])
        if not re.search(r'\.(jpe?g|png|webp)$',filename,re.I): continue
        caption=page.get('title','')+' '+filename.replace('_',' ')
        if re.search(r'painting|drawing|illustration|diagram|poster|logo|recipe book|menu|flag|map of',caption,re.I): continue
        if not permitted(title,page.get('title',''),filename): continue
        params={'action':'query','format':'json','titles':'File:'+filename,'prop':'imageinfo','iiprop':'url|extmetadata|mime','iiurlwidth':960}
        data=fetch('https://commons.wikimedia.org/w/api.php?'+p.urlencode(params))
        pages=data.get('query',{}).get('pages',{})
        info=next((v['imageinfo'][0] for v in pages.values() if v.get('imageinfo')),None)
        if not info or not info.get('mime','').startswith('image/'): continue
        meta=info.get('extmetadata',{})
        val=lambda k: clean(meta.get(k,{}).get('value',''))
        license=val('LicenseShortName')
        if not re.search(r'^(CC BY(?:-SA)?(?: [\d.]+)?|CC0(?: [\d.]+)?|Public domain|PD(?:[- ].*)?)$',license,re.I): continue
        if re.search(r'painting|drawing|illustration|diagram|poster|logo|map of|engraving',val('Categories'),re.I): continue
        return slug,{'url':info.get('thumburl',info['url']),'title':caption,'source':info['descriptionurl'],
          'author':val('Artist') or 'See source','license':license,'licenseUrl':val('LicenseUrl')}
    return slug,None
out={}; used=set()
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    for slug,photo in pool.map(lookup,recipes):
        if photo and photo['source'] not in used:
            used.add(photo['source']);out[slug]=photo
        print(slug, 'OK' if slug in out else 'review',flush=True)
report={slug:out.get(slug,{}).get('title') for slug,_ in recipes}
if len(sys.argv)>1:
    print(json.dumps(out,ensure_ascii=True)); sys.exit()
(root/'server/recipe-photos-reviewed.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
(root/'docs/photo-match-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
print('Matched',len(out),'of',len(recipes),flush=True)
