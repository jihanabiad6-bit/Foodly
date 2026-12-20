import React,{useEffect,useState} from 'react';
import {apiFetch} from '@/lib/api';
import {Button,Card} from '@/components/ui';
const types={inventory:'Inventaires',expenses:'Dépenses',shopping:'Courses',notifications:'Notifications'} as const;
type Resource=keyof typeof types;
export function AdminRecords() {
  const [resource,setResource]=useState<Resource>('inventory'),[records,setRecords]=useState<Array<Record<string,any>>>([]);
  const [fields,setFields]=useState<string[]>([]),[deletable,setDeletable]=useState(false);
  const [offset,setOffset]=useState(0),[editing,setEditing]=useState(''),[draft,setDraft]=useState(''),[error,setError]=useState('');
  const [version,setVersion]=useState(0);
  useEffect(()=>{let live=true;apiFetch<{records:typeof records;fields:string[];deletable:boolean}>('/admin/manage/records/'+resource+'?offset='+offset)
    .then(r=>{if(live){setRecords(r.records);setFields(r.fields);setDeletable(r.deletable);}}).catch(e=>setError(e.message));return()=>{live=false;};},[resource,offset,version]);
  async function action(id:string,method:'PATCH'|'DELETE') {
    try {await apiFetch('/admin/manage/records/'+resource+'/'+id,{method,...(method==='PATCH'?{body:JSON.stringify(JSON.parse(draft))}:{})});setEditing('');setError('');setVersion(v=>v+1);}
    catch(e){setError((e as Error).message);}
  }
  return <Card className="p-4 space-y-3"><select className="border rounded p-2" value={resource} onChange={e=>{setResource(e.target.value as Resource);setOffset(0);setEditing('');}}>{Object.entries(types).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
    {error && <p role="alert">{error}</p>}
    {records.map(r=><div key={r.id} className="border-b py-2"><div className="flex justify-between gap-2"><span>{r.name||r.title||r.id} · {r.user_id||r.shopping_list_id}</span>
      <Button size="sm" onClick={()=>{setEditing(r.id);setDraft(JSON.stringify(Object.fromEntries(fields.map(k=>[k,r[k]])),null,2));}}>Modifier</Button></div>
      {editing===r.id && <div><textarea className="w-full border min-h-32" value={draft} onChange={e=>setDraft(e.target.value)}/><Button onClick={()=>void action(r.id,'PATCH')}>Enregistrer</Button> {deletable && <Button variant="danger" onClick={()=>{if(confirm('Supprimer cet élément ?')) void action(r.id,'DELETE');}}>Supprimer</Button>}</div>}</div>)}
    <div className="flex gap-2"><Button disabled={!offset} onClick={()=>setOffset(n=>Math.max(0,n-100))}>Précédent</Button><Button disabled={records.length<100} onClick={()=>setOffset(n=>n+100)}>Suivant</Button></div>
  </Card>;
}
