export type FoundPhoto={url:string;title:string;source:string;author:string;license:string;licenseUrl:string};
const clean=(v:unknown)=>String(v??'').replace(/<[^>]*>/g,' ')
  .replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
  .replace(/&#(\d+);/g,(_,n)=>Number(n)<=0x10ffff?String.fromCodePoint(Number(n)):'').trim();
const terms=(s:string)=>new Set((s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z]{3,}/g)||[])
  .filter(w=>!['avec','pour','les','des','the','and','with','une','dans','maison','recette','style'].includes(w))
  .map(w=>w.replace(/s$/,'').replace(/e$/,'')));
function related(query:string,title:string) {
  const q=terms(query), t=terms(title);
  return q.size>0 && [...q].filter(w=>t.has(w)).length>=Math.max(1,Math.ceil(q.size/2));
}
async function get(url:string):Promise<any> {
  const response=await fetch(url,{headers:{'User-Agent':'Foodly/1.0 recipe-photo-search'},signal:AbortSignal.timeout(10000)});
  if(!response.ok) throw new Error('Photo source unavailable');
  return response.json();
}
export async function searchRecipePhotos(query:string):Promise<FoundPhoto[]> {
  const openverse=async():Promise<FoundPhoto[]>=>{
    const params=new URLSearchParams({q:query,category:'photograph',license_type:'commercial',page_size:'12'});
    const data=await get('https://api.openverse.org/v1/images/?'+params);
    return (data.results||[]).filter((p:any)=>['by','by-sa','cc0','pdm'].includes(p.license)
      && /^https:\/\//i.test(p.url||'') && /^https:\/\//i.test(p.foreign_landing_url||''))
      .map((p:any)=>({url:p.url,title:p.title||query,source:p.foreign_landing_url,author:p.creator||'See source',
        license:p.license.toUpperCase(),licenseUrl:p.license_url||''}));
  };
  const openversePhotos=openverse().catch(()=>[] as FoundPhoto[]);
  const search=async(lang:'fr'|'en')=>{
    const params=new URLSearchParams({action:'opensearch',search:query,limit:'8',namespace:'0',format:'json'});
    const data=await get('https://'+lang+'.wikipedia.org/w/api.php?'+params);
    return (data[1] as string[]||[]).map(title=>({lang,title}));
  };
  const results=await Promise.allSettled([search('fr'),search('en')]);
  const lists=results.map(r=>r.status==='fulfilled'?r.value:[]);
  const pages=Array.from({length:4},(_,i)=>[lists[0][i],lists[1][i]]).flat().filter((p):p is NonNullable<typeof p>=>!!p);
  const inspect=async({lang,title}:typeof pages[number]):Promise<FoundPhoto|null>=>{
    try {
      const page=await get('https://'+lang+'.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(title.replaceAll(' ','_')));
      const original=page.originalimage?.source as string|undefined;
      if(!original || !original.includes('/commons/')) return null;
      const filename=decodeURIComponent(new URL(original).pathname.split('/').pop()||'');
      if(!/\.(jpe?g|png|webp)$/i.test(filename) || /drawing|painting|illustration|diagram|poster|logo|flag|map of/i.test(filename)) return null;
      const params=new URLSearchParams({action:'query',format:'json',titles:'File:'+filename,prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'960'});
      const data=await get('https://commons.wikimedia.org/w/api.php?'+params);
      const info:any=Object.values(data.query?.pages||{}).map((p:any)=>p.imageinfo?.[0]).find(Boolean);
      if(!info) return null;
      const value=(key:string)=>clean(info.extmetadata?.[key]?.value);
      const license=value('LicenseShortName');
      if(!/^(CC BY(?:-SA)?(?: [\d.]+)?|CC0(?: [\d.]+)?|Public domain|PD(?:[- ].*)?)$/i.test(license)) return null;
      if(/painting|drawing|illustration|diagram|poster|logo|map of|engraving/i.test(value('Categories'))) return null;
      return {url:info.thumburl||info.url,title,source:info.descriptionurl,author:value('Artist')||'See source',license,licenseUrl:value('LicenseUrl')};
    } catch {return null;}
  };
  const photos:Array<FoundPhoto|null>=[];
  for(let i=0;i<pages.length;i+=3) photos.push(...await Promise.all(pages.slice(i,i+3).map(inspect)));
  photos.push(...await openversePhotos);
  const seen=new Set<string>();
  return photos.filter((p):p is FoundPhoto=>!!p && related(query,p.title) && !seen.has(p.source) && !!seen.add(p.source));
}
