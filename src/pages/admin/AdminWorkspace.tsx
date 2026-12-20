import React, {useEffect,useState} from 'react';
import {Link,Navigate,useNavigate} from 'react-router-dom';
import {useAuth} from '@/context/AuthContext';
import {apiFetch} from '@/lib/api';
import {Button,Card,Input,LanguageSelector,ThemeToggle} from '@/components/ui';
import {FoodlyLogo} from '@/components/FoodlyLogo';
import {Users,ChefHat,CalendarDays,Store,LayoutDashboard,LogOut,Upload,Image as ImageIcon,Save,X} from 'lucide-react';
import {AdminCatalog} from '@/pages/app/AdminCatalog';
import {AdminRecords} from './AdminRecords';
import {RecipePhotoSearch} from './RecipePhotoSearch';

const sections=[['overview','Vue générale',LayoutDashboard],['users','Utilisateurs',Users],['recipes','Recettes',ChefHat],['plans','Planification',CalendarDays],['catalog','Marchés et catalogues',Store],['records','Données et notifications',LayoutDashboard]] as const;
type Row=Record<string,any>;

async function uploadImageFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Lecture du fichier impossible'));
    reader.readAsDataURL(file);
  });
  const res = await apiFetch<{ imageUrl: string }>('/admin/catalog/upload-image', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
  return res.imageUrl;
}

export function AdminWorkspace({section='overview'}:{section?:string}) {
  const {user,loading,logout}=useAuth(); const navigate=useNavigate();
  const [rows,setRows]=useState<Row[]>([]); const [stats,setStats]=useState<Row>({});
  const [error,setError]=useState(''); const [search,setSearch]=useState('');
  const [editing,setEditing]=useState<string|null>(null); const [draft,setDraft]=useState('');
  const [revision,setRevision]=useState(0);
  const [planDetails,setPlanDetails]=useState<{id:string;meals:Row[]}|null>(null);
  const [selectedUser,setSelectedUser]=useState<Row|null>(null);
  const [userDetails,setUserDetails]=useState<{prefs:Row|null;plans:Row[];notifications:Row[];auth:Row}|null>(null);
  const [uploading,setUploading]=useState(false);
  const [newRecipe,setNewRecipe]=useState({titleFr:'',titleEn:'',mealType:'lunch',imageUrl:'',descFr:''});
  const [newRecipeFile,setNewRecipeFile]=useState<File|null>(null);
  const [creating,setCreating]=useState(false);
  useEffect(()=>{
    if(user?.role!=='ADMIN') return;
    let live=true; setError(''); setRows([]); setEditing(null);
    const endpoint=section==='overview'?'/admin/overview':['catalog','records'].includes(section)?null:'/admin/manage/'+section+(section==='users'?'?search='+encodeURIComponent(search):'');
    if(endpoint) apiFetch<Row>(endpoint).then(r=>{if(live){if(section==='overview')setStats(r.stats);else setRows(r[section]||[]);}}).catch(e=>{if(live)setError(e.message);});
    return ()=>{live=false;};
  },[user?.role,section,revision]);
  async function update(path:string,body:unknown) {
    try {await apiFetch('/admin/manage/'+path,{method:'PATCH',body:JSON.stringify(body)});setRevision(v=>v+1);setError('');}
    catch(e){setError((e as Error).message);}
  }
  function getDraftImage(): string { try { return JSON.parse(draft)?.imageUrl || ''; } catch { return ''; } }
  function setDraftImage(url:string, credit?:any) {
    try {
      const current=JSON.parse(draft); current.imageUrl=url;
      if (credit) current.imageCredit=credit; else if (!String(url).startsWith('https://')) delete current.imageCredit;
      setDraft(JSON.stringify(current,null,2)); setError('');
    } catch { setError('JSON invalide'); }
  }
  async function handleDraftUpload(file?: File) {
    if (!file) return; setUploading(true);
    try { setDraftImage(await uploadImageFile(file)); }
    catch(e){ setError((e as Error).message); } finally { setUploading(false); }
  }
  if(loading) return <p className="p-8">Chargement...</p>;
  if(!user) return <Navigate to="/login" replace/>;
  if(user.role!=='ADMIN') return <Navigate to="/app" replace/>;
  if(!sections.some(s=>s[0]===section)) return <Navigate to="/admin" replace/>;
  const statLabels:Row={usersCount:'Utilisateurs',activeUsers:'Comptes actifs',recipesCount:'Recettes',productsCount:'Produits',promosCount:'Promotions',supermarketsCount:'Marchés'};
  return <div className="min-h-screen flex flex-col md:flex-row bg-[#F7F9F5] dark:bg-[#0F1713]">
    <aside className="md:w-64 shrink-0 bg-white dark:bg-[#131F19] p-4 border-e border-[#E8F3EA]">
      <FoodlyLogo size="sm"/><p className="my-4 text-sm font-bold text-[#287A50]">Administration NovaLife</p>
      <nav className="flex md:flex-col gap-1 overflow-x-auto">{sections.map(([key,label,Icon])=>
        <Link key={key} to={key==='overview'?'/admin':'/admin/'+key} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${section===key?'bg-[#174D36] text-white shadow-sm':'hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B]'}`}><Icon size={18}/>{label}</Link>)}</nav>
      <button className="flex items-center gap-2 mt-5 text-sm text-[#D95C5C] hover:opacity-80" onClick={()=>{logout();navigate('/login');}}><LogOut size={17}/> Déconnexion</button>
    </aside>
    <main className="flex-1 min-w-0 p-4 sm:p-8 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-wider text-[#287A50]">Espace admin</p><h1 className="text-2xl font-extrabold">{sections.find(s=>s[0]===section)?.[1]}</h1></div><div className="flex gap-2"><LanguageSelector/><ThemeToggle/></div></header>
      {error && <p role="alert" className="text-red-600 bg-red-50 dark:bg-red-950/20 p-3 rounded-xl text-sm">{error}</p>}
      {section==='overview' && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{Object.entries(stats).map(([key,value])=><Card key={key} className="p-5 hover:shadow-md transition-shadow"><p className="text-sm text-[#78847C]">{statLabels[key]||key}</p><strong className="text-3xl text-[#174D36] dark:text-[#8DBF91]">{String(value)}</strong></Card>)}</div>}
      {section==='users' && <Card className="p-4 space-y-3"><form className="flex gap-2" onSubmit={e=>{e.preventDefault();setRevision(v=>v+1);}}><Input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher un utilisateur (nom ou e-mail)"/><Button type="submit">Rechercher</Button></form>
        {rows.map(r=><div key={r.id} className="border-b border-[#E8F3EA] dark:border-[#23382D] py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap"><b>{r.first_name} {r.last_name}</b><span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${r.subscription_plan==='premium'?'bg-amber-100 text-amber-800':'bg-[#E8F3EA] text-[#174D36]'}`}>{r.subscription_plan==='premium'?'Premium':'Gratuit'}</span><span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#1E3B2B]">{r.role}</span></div>
              <p className="text-sm text-[#78847C]">{r.email}</p>
              <p className="text-xs text-[#78847C]">{r.city || 'Ville non renseignée'} · {r.phone || 'Téléphone non renseigné'}</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" onClick={async()=>{try{const d=await apiFetch<any>('/admin/manage/users/'+r.id+'/details');setSelectedUser(d.user);setUserDetails({prefs:d.prefs,plans:d.plans,notifications:d.notifications,auth:d.auth});}catch(e){setError((e as Error).message);}}}>Voir infos</Button>
              <Button variant={r.is_active?'outline':'primary'} disabled={r.id===user.id} onClick={()=>void update('users/'+r.id,{isActive:!r.is_active})}>{r.is_active?'Désactiver':'Activer'}</Button>
            </div>
          </div>
          {selectedUser && userDetails && selectedUser.id===r.id && <div className="mt-3 grid md:grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] space-y-1">
              <p className="font-bold text-[#174D36] dark:text-[#8DBF91]">Authentification / profil</p>
              <p><b>E-mail :</b> {selectedUser.email}</p>
              <p><b>Vérifié :</b> {selectedUser.email_verified ? 'Oui' : 'Non'}</p>
              <p><b>Mot de passe :</b> {userDetails.auth?.hasPassword ? 'Défini (haché, non lisible)' : 'Non défini'}</p>
              <p><b>Question sécurité :</b> {userDetails.auth?.securityQuestion || '—'}</p>
              <p><b>Situation :</b> {selectedUser.situation || '—'}</p>
              <p><b>Études/Travail :</b> {[selectedUser.university_or_school,selectedUser.field_of_study,selectedUser.company,selectedUser.professional_sector].filter(Boolean).join(' · ') || '—'}</p>
              <p><b>Créé le :</b> {String(selectedUser.created_at||'').slice(0,19).replace('T',' ')}</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] space-y-1">
              <p className="font-bold text-[#174D36] dark:text-[#8DBF91]">Préférences</p>
              <p><b>Allergies :</b> {(()=>{try{return (JSON.parse(userDetails.prefs?.allergies||'[]') as string[]).join(', ')||'Aucune';}catch{return '—';}})()}</p>
              <p><b>Aliments exclus :</b> {(()=>{try{return (JSON.parse(userDetails.prefs?.excluded_foods||'[]') as string[]).join(', ')||'Aucun';}catch{return '—';}})()}</p>
              <p><b>Cuisines :</b> {(()=>{try{return (JSON.parse(userDetails.prefs?.preferred_cuisines||'[]') as string[]).join(', ')||'—';}catch{return '—';}})()}</p>
              <p><b>Supermarchés :</b> {(()=>{try{return (JSON.parse(userDetails.prefs?.preferred_supermarkets||'[]') as string[]).join(', ')||'—';}catch{return '—';}})()}</p>
              <p><b>Budget :</b> {userDetails.prefs?.monthly_budget_mad ?? '—'} DH/mois</p>
            </div>
            <div className="p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] space-y-1">
              <p className="font-bold text-[#174D36] dark:text-[#8DBF91]">Planifications ({userDetails.plans.length})</p>
              {userDetails.plans.length?userDetails.plans.slice(0,5).map((p:any)=><p key={p.id}>• {p.title} — {p.week_start_date} — {p.meal_count} repas — {p.estimated_total} DH {p.is_active?'(actif)':''}</p>):<p className="text-[#78847C]">Aucune planification.</p>}
            </div>
            <div className="p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] space-y-1">
              <p className="font-bold text-[#174D36] dark:text-[#8DBF91]">Notifications ({userDetails.notifications.length})</p>
              {userDetails.notifications.length?userDetails.notifications.slice(0,5).map((n:any)=><p key={n.id}>• {n.is_read?'✓':'•'} {n.title}</p>):<p className="text-[#78847C]">Aucune notification.</p>}
            </div>
          </div>}
        </div>)}</Card>}
      {section==='plans' && <Card className="p-4 space-y-3">{rows.map(r=><div key={r.id} className="border-b border-[#E8F3EA] dark:border-[#23382D] py-3"><div className="flex flex-wrap justify-between gap-2"><div><b>{r.title}</b><p className="text-sm text-[#78847C]">{r.first_name} {r.last_name} · {r.week_start_date} · {r.meal_count} repas · {r.estimated_total} DH</p></div>
        <div className="flex gap-2"><Button variant="outline" onClick={async()=>{try{const d=await apiFetch<{meals:Row[]}>('/admin/manage/plans/'+r.id+'/meals');setPlanDetails({id:r.id,meals:d.meals});}catch(e){setError((e as Error).message);}}}>Voir</Button><Button onClick={()=>void update('plans/'+r.id,{active:!r.is_active})}>{r.is_active?'Archiver':'Activer'}</Button></div></div>
        {planDetails && planDetails.id===r.id && <div className="mt-3 space-y-1">{planDetails.meals.map(m=><div key={m.id} className="flex items-center justify-between gap-2 py-2 px-2 rounded-lg bg-[#F7F9F5] dark:bg-[#0F1713]"><span className="text-sm">{m.translations_json?JSON.parse(m.translations_json).fr?.title:'Repas'} · {m.meal_slot}</span><select className="border rounded-lg px-2 py-1 text-sm bg-white dark:bg-[#131F19]" value={m.day_of_week} onChange={async e=>{try{const day=Number(e.target.value);await apiFetch('/admin/manage/plans/'+r.id+'/meals/'+m.id,{method:'PATCH',body:JSON.stringify({day})});setPlanDetails(d=>d?{...d,meals:d.meals.map(x=>x.id===m.id?{...x,day_of_week:day}:x)}:d);}catch(err){setError((err as Error).message);}}}>{[1,2,3,4,5,6,7].map(d=><option key={d} value={d}>Jour {d}</option>)}</select></div>)}</div>}
      </div>)}</Card>}
      {section==='recipes' && <div className="space-y-4">
        <Card className="p-5 space-y-4">
          <div><h2 className="font-bold text-lg">Créer une recette</h2><p className="text-sm text-[#78847C]">Ajoutez une recette puis modifiez ses détails et son image.</p></div>
          <form className="grid sm:grid-cols-2 gap-3" onSubmit={async e=>{e.preventDefault(); setCreating(true); try{
            let imageUrl = newRecipe.imageUrl.trim();
            if (newRecipeFile) imageUrl = await uploadImageFile(newRecipeFile);
            await apiFetch('/admin/recipes',{method:'POST',body:JSON.stringify({titleFr:newRecipe.titleFr,titleEn:newRecipe.titleEn||newRecipe.titleFr,mealType:newRecipe.mealType,descFr:newRecipe.descFr,...(imageUrl?{imageUrl}:{})})});
            setNewRecipe({titleFr:'',titleEn:'',mealType:'lunch',imageUrl:'',descFr:''}); setNewRecipeFile(null); setRevision(v=>v+1); setError('');
          }catch(err){setError((err as Error).message);} finally{setCreating(false);}}}>
            <Input label="Titre (FR) *" required value={newRecipe.titleFr} onChange={e=>setNewRecipe({...newRecipe,titleFr:e.target.value})}/>
            <Input label="Titre (EN)" value={newRecipe.titleEn} onChange={e=>setNewRecipe({...newRecipe,titleEn:e.target.value})}/>
            <div><label className="block text-sm font-medium mb-1.5">Type de repas</label><select className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm" value={newRecipe.mealType} onChange={e=>setNewRecipe({...newRecipe,mealType:e.target.value})}>{['breakfast','lunch','dinner','snack','dessert'].map(x=><option key={x} value={x}>{x}</option>)}</select></div>
            <Input label="Description (FR)" value={newRecipe.descFr} onChange={e=>setNewRecipe({...newRecipe,descFr:e.target.value})}/>
            <div className="sm:col-span-2 grid sm:grid-cols-[1fr_auto] gap-3 items-end">
              <Input label="URL image (optionnel)" value={newRecipe.imageUrl} onChange={e=>setNewRecipe({...newRecipe,imageUrl:e.target.value})} placeholder="https://... ou importer un fichier"/>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#DCE8E0] text-sm font-semibold cursor-pointer hover:opacity-90"><Upload size={16}/>Importer depuis le PC<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={e=>setNewRecipeFile(e.target.files?.[0]||null)}/></label>
            </div>
            {newRecipeFile && <p className="sm:col-span-2 text-xs text-[#287A50]">Fichier sélectionné : {newRecipeFile.name}</p>}
            <div className="sm:col-span-2"><Button type="submit" disabled={creating}>{creating?'Création...':'Créer la recette'}</Button></div>
          </form>
        </Card>
        <Card className="p-4 space-y-3">
          <div><h2 className="font-bold text-lg">Recettes ({rows.length})</h2><p className="text-sm text-[#78847C]">Modifiez les infos, uploadez une image depuis votre PC ou choisissez une photo en ligne.</p></div>
          {rows.map(r=>{ const title=(()=>{try{return JSON.parse(r.translations_json).fr?.title||r.slug;}catch{return r.slug;}})();
            return <div key={r.id} className="border border-[#E8F3EA] dark:border-[#23382D] rounded-2xl p-3 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  {r.image_url ? <img src={r.image_url} alt={title} className="w-16 h-16 rounded-xl object-cover bg-[#E8F3EA]" loading="lazy"/> : <div className="w-16 h-16 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] flex items-center justify-center text-[#78847C]"><ImageIcon size={20}/></div>}
                  <div className="min-w-0"><p className="font-bold truncate">{title}</p><p className="text-xs text-[#78847C] capitalize">{r.meal_type} · {r.cuisine} · {r.estimated_price_mad} DH {r.is_published ? '· Publiée':''}</p></div>
                </div>
                <Button size="sm" variant={editing===r.id?'secondary':'outline'} onClick={()=>{ if(editing===r.id){setEditing(null);return;} setEditing(r.id); setDraft(JSON.stringify({translations:JSON.parse(r.translations_json||'{}'),ingredients:JSON.parse(r.ingredients_json||'[]'),steps:JSON.parse(r.steps_json||'{}'),allergens:JSON.parse(r.allergens||'[]'),imageUrl:r.image_url||undefined,imageCredit:r.image_credit_json?JSON.parse(r.image_credit_json):undefined,published:!!r.is_published,vegetarian:!!r.is_vegetarian,mealType:r.meal_type},null,2)); }}>{editing===r.id?'Fermer':'Modifier'}</Button>
              </div>
              {editing===r.id && <div className="space-y-3 pt-2 border-t border-[#E8F3EA] dark:border-[#23382D]">
                <div className="grid md:grid-cols-[180px_1fr] gap-4">
                  <div className="space-y-2">
                    <p className="text-sm font-semibold">Image de la recette</p>
                    <div className="aspect-square rounded-2xl overflow-hidden bg-[#E8F3EA] dark:bg-[#1E3B2B] border border-[#DCEFE0] dark:border-[#23382D] flex items-center justify-center">
                      {getDraftImage() ? <img src={getDraftImage()} alt={title} className="w-full h-full object-cover"/> : <div className="text-center text-[#78847C] p-3"><ImageIcon className="mx-auto mb-1" size={24}/><p className="text-xs">Aucune image</p></div>}
                    </div>
                    <label className={`inline-flex w-full items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${uploading?'opacity-60 pointer-events-none':''} bg-[#174D36] text-white hover:bg-[#1f6346]`}>
                      <Upload size={16}/>{uploading?'Import...':'Importer depuis le PC'}
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={e=>{void handleDraftUpload(e.target.files?.[0]); e.currentTarget.value='';}}/>
                    </label>
                    <Input label="Ou URL image" value={getDraftImage()} onChange={e=>setDraftImage(e.target.value)} placeholder="https://... ou /uploads/..."/>
                    <p className="text-[11px] text-[#78847C]">Formats: PNG, JPG, WEBP, GIF (max 8 MB). L'import PC enregistre l'image localement.</p>
                  </div>
                  <div className="space-y-3">
                    <RecipePhotoSearch title={title} onSelect={p=>{ setDraftImage(p.url,{source:p.source,author:p.author,license:p.license,...(p.licenseUrl?{licenseUrl:p.licenseUrl}:{})}); }}/>
                    <div>
                      <div className="flex items-center justify-between mb-1.5"><label className="block text-sm font-semibold">Données recette (JSON)</label><span className="text-[11px] text-[#78847C]">traductions, ingrédients, étapes, allergènes, imageUrl</span></div>
                      <textarea className="w-full min-h-72 border border-[#8DBF91]/40 rounded-xl p-3 font-mono text-xs bg-white dark:bg-[#0F1713]" value={draft} onChange={e=>setDraft(e.target.value)}/>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={async()=>{try{const parsed=JSON.parse(draft); await update('recipes/'+r.id,parsed); setEditing(null);}catch(e){setError(e instanceof SyntaxError?'JSON invalide':(e as Error).message);}}}><Save size={16}/>Enregistrer</Button>
                  <Button variant="outline" onClick={()=>setEditing(null)}><X size={16}/>Annuler</Button>
                </div>
              </div>}
            </div>;
          })}
        </Card>
      </div>}
      {section==='catalog' && <AdminCatalog/>}
      {section==='records' && <AdminRecords/>}
    </main>
  </div>;
}
