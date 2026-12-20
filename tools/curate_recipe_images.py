import json,html,re,urllib.parse,urllib.request
from pathlib import Path
root=Path(__file__).resolve().parents[1]
files={
 'couscous-royal-marocain':'Moroccan couscous with chicken chickpeas and vegetables in a large dish.jpg',
 'tajine-poulet-citron-olives':'Moroccan food-Chicken tagine with preserved lemons and olives-01.jpg',
 'harira-marocaine-express':'Moroccan harira soup on a tiled table with salad and accompaniments.jpg',
 'zaalouk-marocain':'Zaalouk Moroccan cooked eggplant and tomato salad garnished with herbs.jpg',
 'maakouda-pommes-terre':'Liat Portal for Foodie Disorder - Maakuda (North African potato cake).jpg',
 'japchae-nouilles-legumes':'Homemade Japchae in a white bawl 01.jpg',
 'pates-tomate-basilic-fromage':'Pasta al Pomodoro 01.jpg',
 'pates-ail-huile-olive':'Spaghetti aglio e olio KB.jpg',
 'korean-egg-roll':'Korean cuisine rolled omelette.jpg'
}
params={'action':'query','format':'json','titles':'|'.join('File:'+f for f in files.values()),'prop':'imageinfo','iiprop':'url|extmetadata','iiurlwidth':'900'}
url='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params)
req=urllib.request.Request(url,headers={'User-Agent':'FoodlyRecipeResearch/1.0'})
with urllib.request.urlopen(req,timeout=12) as response: pages=json.load(response)['query']['pages'].values()
out={}
for page in pages:
    if not page.get('imageinfo'): continue
    info=page['imageinfo'][0]; meta=info.get('extmetadata',{})
    get=lambda k:html.unescape(re.sub('<[^>]+>','',meta.get(k,{}).get('value',''))).strip()
    lic=get('LicenseShortName')
    if not (lic.startswith('CC BY') or lic in ('CC0','Public domain','Public Domain')) or 'NC' in lic or 'ND' in lic: continue
    name=page['title'].removeprefix('File:')
    for slug,f in files.items():
        if name.replace('_',' ').casefold()==f.replace('_',' ').casefold():
            out[slug]={'title':name,'url':info.get('thumburl',info['url']),'source':info['descriptionurl'],'author':get('Artist') or 'Wikimedia contributor','license':lic,'licenseUrl':get('LicenseUrl')}
(root/'server/recipe-images.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
print(len(out),'licensed images')
