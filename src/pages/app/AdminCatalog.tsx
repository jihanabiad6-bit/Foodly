import React, {useEffect,useState} from 'react';
import {apiFetch} from '@/lib/api';
import {Button,Card,Input} from '@/components/ui';
export function AdminCatalog() {
  const [data,setData]=useState<{stores:Array<{id:string;name:string}>;products:Array<{id:string;slug:string}>}>({stores:[],products:[]});
  const [store,setStore]=useState({slug:'',name:''});
  const [product,setProduct]=useState({slug:'',category:'other',quantity:1,unit:'unit',translations:{fr:'',en:'',ar:''}});
  const [price,setPrice]=useState({storeId:'',productId:'',price:0,source:'',sourceUrl:''});
  const [message,setMessage]=useState('');
  const load=()=>apiFetch<typeof data>('/admin/catalog/catalog').then(setData);
  useEffect(()=>{void load().catch(e=>setMessage(e.message));},[]);
  async function save(path:string,body:unknown) {
    try {await apiFetch('/admin/catalog/'+path,{method:'POST',body:JSON.stringify(body)});setMessage('✓');await load();}
    catch(e){setMessage((e as Error).message);}
  }
  return <Card className="p-5 space-y-4">
    <h2 className="font-bold">Catalogues</h2>
    <form className="grid gap-2" onSubmit={e=>{e.preventDefault();void save('stores',store);}}>
      <Input required label="Identifiant marché" value={store.slug} onChange={e=>setStore({...store,slug:e.target.value})}/>
      <Input required label="Nom du marché" value={store.name} onChange={e=>setStore({...store,name:e.target.value})}/>
      <Button type="submit">Ajouter un marché</Button>
    </form>
    <form className="grid gap-2" onSubmit={e=>{e.preventDefault();void save('products',product);}}>
      <Input required label="Identifiant produit" value={product.slug} onChange={e=>setProduct({...product,slug:e.target.value})}/>
      {(['fr','en','ar'] as const).map(l=><Input key={l} required label={l} value={product.translations[l]} onChange={e=>setProduct({...product,translations:{...product.translations,[l]:e.target.value}})}/>)}
      <Input required label="Catégorie" value={product.category} onChange={e=>setProduct({...product,category:e.target.value})}/>
      <Input type="number" min="0.01" step="any" label="Quantité par emballage" value={product.quantity} onChange={e=>setProduct({...product,quantity:Number(e.target.value)})}/>
      <select value={product.unit} onChange={e=>setProduct({...product,unit:e.target.value})}>{['kg','g','L','ml','unit','pack'].map(u=><option key={u}>{u}</option>)}</select>
      <Button type="submit">Ajouter un produit</Button>
    </form>
    <form className="grid gap-2" onSubmit={e=>{e.preventDefault();void save('prices',{...price,status:'estimated',sourceUrl:price.sourceUrl||undefined});}}>
      <select required value={price.storeId} onChange={e=>setPrice({...price,storeId:e.target.value})}><option value="">Marché</option>{data.stores.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <select required value={price.productId} onChange={e=>setPrice({...price,productId:e.target.value})}><option value="">Produit</option>{data.products.map(p=><option key={p.id} value={p.id}>{p.slug}</option>)}</select>
      <Input required type="number" min="0.01" step="0.01" label="Prix estimé (DH)" value={price.price} onChange={e=>setPrice({...price,price:Number(e.target.value)})}/>
      <Input required label="Source" value={price.source} onChange={e=>setPrice({...price,source:e.target.value})}/>
      <Input type="url" label="Lien source" value={price.sourceUrl} onChange={e=>setPrice({...price,sourceUrl:e.target.value})}/>
      <Button type="submit">Enregistrer le prix</Button>
    </form>{message && <p role="status">{message}</p>}
  </Card>;
}
