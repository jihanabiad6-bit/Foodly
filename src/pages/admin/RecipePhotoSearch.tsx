import React,{useState} from 'react';
import {apiFetch} from '@/lib/api';
import {Button,Input} from '@/components/ui';

type Photo={url:string;title:string;source:string;author:string;license:string;licenseUrl:string};
export function RecipePhotoSearch({title,onSelect}:{title:string;onSelect:(photo:Photo)=>void}) {
  const [query,setQuery]=useState(title),[photos,setPhotos]=useState<Photo[]>([]);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  const [manual,setManual]=useState({url:'',source:'',author:'',license:'',licenseUrl:''});
  async function search() {
    if(query.trim().length<3) return;
    setBusy(true);setMessage('');setPhotos([]);
    try {
      const data=await apiFetch<{photos:Photo[]}>('/admin/manage/recipe-photos/search?q='+encodeURIComponent(query.trim()));
      setPhotos(data.photos);
      if(!data.photos.length) setMessage('Aucune photo trouvée. Essayez le nom du plat en anglais ou en français.');
    } catch(e) {setMessage((e as Error).message);}
    finally {setBusy(false);}
  }
  return <div className="space-y-3 rounded-xl border p-3">
    <strong>Rechercher une photo du plat</strong>
    <div className="flex flex-wrap gap-2">
      <Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nom du plat"/>
      <Button disabled={busy} onClick={()=>void search()}>{busy?'Recherche…':'Chercher'}</Button>
    </div>
    <p className="text-sm">Vérifiez la photo et son crédit avant de la sélectionner.</p>
    <div className="flex flex-wrap gap-3 text-sm underline">
      <a target="_blank" rel="noreferrer" href={'https://www.youtube.com/results?search_query='+encodeURIComponent(query)}>Chercher sur YouTube</a>
      <a target="_blank" rel="noreferrer" href={'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(query+' photo')}>Chercher sur le Web</a>
      <a target="_blank" rel="noreferrer" href={'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(query+' site:instagram.com')}>Chercher sur Instagram</a>
    </div>
    {message && <p role="status">{message}</p>}
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{photos.map(p=><div key={p.source} className="border rounded-lg p-2 space-y-2">
      <img src={p.url} alt={p.title} loading="lazy" className="h-32 w-full object-cover rounded"/>
      <p className="text-sm font-semibold">{p.title}</p>
      <a className="text-sm underline" href={p.source} target="_blank" rel="noreferrer">{p.author} · {p.license}</a>
      <Button size="sm" onClick={()=>{onSelect(p);setMessage('Photo ajoutée au brouillon. Enregistrez la recette.');}}>Sélectionner</Button>
    </div>)}</div>
    <details className="space-y-2">
      <summary className="cursor-pointer font-semibold">Ajouter une photo avec autorisation</summary>
      <p className="text-sm">Ajoutez le lien direct et les informations de réutilisation de la photo.</p>
      {([['url','Lien direct de la photo'],['source','Page source'],['author','Auteur'],['license','Licence ou autorisation'],['licenseUrl','Lien de la licence (facultatif)']] as const).map(([key,label])=>
        <Input key={key} label={label} value={manual[key]} onChange={e=>setManual(v=>({...v,[key]:e.target.value}))}/>)}
      <Button disabled={!manual.url.startsWith('https://')||!manual.source.startsWith('https://')||!manual.author.trim()||!manual.license.trim()||(!!manual.licenseUrl&&!manual.licenseUrl.startsWith('https://'))}
        onClick={()=>{onSelect({...manual,title:query});setMessage('Photo ajoutée au brouillon. Enregistrez la recette.');}}>Ajouter au brouillon</Button>
    </details>
  </div>;
}
