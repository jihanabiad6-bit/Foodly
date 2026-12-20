import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, Heart, Plus, Search, ShoppingCart, Users, ChefHat } from 'lucide-react';
import { Badge, Button, Card, Input, Modal } from '@/components/ui';
import { apiFetch } from '@/lib/api';

interface Recipe {
  id: string;
  slug: string;
  cuisine: string;
  countryOfOrigin: string;
  imageUrl: string;
  imageCredit?: {source:string;author:string;license:string;licenseUrl?:string};
  prepTimeMin: number;
  cookTimeMin: number;
  totalTimeMin: number;
  servings: number;
  difficulty: string;
  estimatedPriceMad: number;
  pricePerServingMad: number;
  mealType: string;
  isVegetarian: boolean;
  allergens: string[];
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  translations: Record<string, { title: string; description: string }>;
  ingredients: Array<{ name_fr: string; name_en: string; name_ar: string; quantity: number; unit: string; category_slug: string }>;
  steps: Record<string, string[]>;
  isFavorite: boolean;
}

const CUISINES = ['all', 'moroccan', 'korean', 'italian', 'japanese', 'mediterranean', 'french', 'mexican', 'indian', 'turkish', 'chinese', 'american'];
function RecipePhoto({recipe,alt,large=false}:{recipe:Recipe;alt:string;large?:boolean}) {
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[recipe.imageUrl]);
  return recipe.imageUrl && !failed ? <img src={recipe.imageUrl} alt={alt} loading="lazy" onError={()=>setFailed(true)} className={large?'w-full h-48 object-cover rounded-xl':'w-full h-44 object-cover'}/> :
    <div className={`${large?'h-48 rounded-xl':'h-44'} flex flex-col items-center justify-center gap-2 bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#287A50]`}><span className="text-xs">{alt}</span><span className="text-xs">Photo indisponible</span></div>;
}

export const RecipesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'fr').slice(0, 2);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [safetyFilteredCount, setSafetyFilteredCount] = useState(0);
  const [search, setSearch] = useState('');
  const [cuisine, setCuisine] = useState('all');
  const [country, setCountry] = useState('all');
  const [mealType, setMealType] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [studentOnly, setStudentOnly] = useState(false);
  const [selected, setSelected] = useState<Recipe | null>(null);
  const [toast, setToast] = useState('');

  const load = () => {
    const params = new URLSearchParams();
    if (cuisine !== 'all') params.set('cuisine', cuisine);
    if (mealType !== 'all') params.set('mealType', mealType);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (vegOnly) params.set('vegetarian', 'true');
    if (studentOnly) params.set('studentFriendly', 'true');
    if (search) params.set('search', search);
    apiFetch<{ recipes: Recipe[]; safetyFilteredCount?: number }>(`/recipes?${params.toString()}`)
      .then((res) => {
        setRecipes(res.recipes);
        setSafetyFilteredCount(res.safetyFilteredCount || 0);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [cuisine, mealType, vegOnly, studentOnly]);

  const toggleFav = async (id: string) => {
    const res = await apiFetch<{ isFavorite: boolean }>(`/recipes/${id}/favorite`, { method: 'POST' });
    setRecipes((prev) => prev.map((r) => (r.id === id ? { ...r, isFavorite: res.isFavorite } : r)));
    if (selected?.id === id) setSelected({ ...selected, isFavorite: res.isFavorite });
  };

  const addToPlan = async (r: Recipe) => {
    if (r.mealType === 'dessert') { setToast(t('meals.dessert')); return; }
    await apiFetch('/meal-plans/meals', {
      method: 'POST',
      body: JSON.stringify({ recipeId: r.id, dayOfWeek: 1, mealSlot: r.mealType, servings: 1 }),
    });
    setToast('Ajouté au planificateur !');
    setTimeout(() => setToast(''), 2500);
  };

  const addIngredientsToShopping = async (r: Recipe) => {
    for (const ing of r.ingredients) {
      await apiFetch('/shopping-lists/items', {
        method: 'POST',
        body: JSON.stringify({
          name: ing.name_fr,
          categorySlug: ing.category_slug,
          toBuyQuantity: ing.quantity,
          unit: ing.unit,
        }),
      });
    }
    setToast('Ingrédients ajoutés à la liste de courses !');
    setTimeout(() => setToast(''), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.recipes')} ({recipes.length})</h1>
          <p className="text-sm text-[#78847C]">Maroc, Corée, Italie, Japon, Méditerranée et plus</p>
        </div>
        {toast && <Badge tone="green" className="py-1.5 px-3">{toast}</Badge>}
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="sm:col-span-2 flex gap-2">
            <Input
              placeholder={t('common.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
            />
            <Button onClick={load}><Search className="w-4 h-4" /></Button>
          </div>
          <select
            value={mealType}
            onChange={(e) => setMealType(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm"
          >
            <option value="all">{t('meals.allMeals')}</option>
            <option value="breakfast">{t('meals.breakfast')}</option>
            <option value="lunch">{t('meals.lunch')}</option>
            <option value="dinner">{t('meals.dinner')}</option>
            <option value="snack">{t('meals.snack')}</option>
            <option value="dessert">{t('meals.dessert')}</option>
          </select>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm"
          >
            <option value="all">{t('meals.allCountries')}</option>
            {Array.from(new Set(recipes.map((r) => r.countryOfOrigin))).sort().map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <Input
            type="number"
            placeholder={t('common.dh')}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            onBlur={load}
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
          {CUISINES.map((c) => (
            <button
              key={c}
              onClick={() => setCuisine(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize shrink-0 cursor-pointer ${
                cuisine === c ? 'bg-[#174D36] text-white' : 'bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#DCE8E0]'
              }`}
            >
              {c}
            </button>
          ))}
          <label className="flex items-center gap-2 text-xs font-semibold shrink-0 cursor-pointer ps-2">
            <input type="checkbox" checked={studentOnly} onChange={(e) => setStudentOnly(e.target.checked)} className="accent-[#174D36]" />
            {t('meals.studentFriendly')}
          </label>
          <label className="ms-auto flex items-center gap-2 text-xs font-semibold shrink-0 cursor-pointer ps-2">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="accent-[#174D36]" />
            {t('meals.vegetarianOnly')}
          </label>
        </div>
      </Card>

      {safetyFilteredCount > 0 && (
        <div className="p-3 rounded-xl bg-[#E8F3EA]/70 dark:bg-[#1E3B2B]/60 text-xs font-semibold text-[#174D36] dark:text-[#8DBF91]">
          Sécurité alimentaire : {safetyFilteredCount} recette(s) contenant vos allergènes ou aliments exclus ont été masquées automatiquement.
        </div>
      )}

      {recipes.length === 0 && (
        <Card className="p-8 text-center text-sm text-[#78847C]">
          Aucune recette compatible avec vos filtres et restrictions alimentaires actuelles. Essayez d’élargir vos critères ou vérifiez vos préférences dans votre Profil.
        </Card>
      )}

      {/* Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {recipes
          .filter((r) => country === 'all' || r.countryOfOrigin === country)
          .map((r) => {
          const tr = r.translations[lang] || r.translations.fr;
          return (
            <Card key={r.id} className="overflow-hidden flex flex-col justify-between" onClick={() => setSelected(r)}>
              <div>
                <div className="relative">
                  <RecipePhoto recipe={r} alt={tr?.title || ''}/>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFav(r.id);
                    }}
                    className="absolute top-3 end-3 p-2 rounded-full bg-white/90 text-[#D95C5C] shadow-xs cursor-pointer"
                  >
                    <Heart className={`w-4 h-4 ${r.isFavorite ? 'fill-[#D95C5C]' : ''}`} />
                  </button>
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <Badge tone="mint" className="uppercase">{r.cuisine}</Badge>
                    <span className="text-sm font-extrabold text-[#287A50]">
                      {r.pricePerServingMad} {t('common.dh')} {t('common.perServing')}
                    </span>
                  </div>
                  <h3 className="font-bold text-base line-clamp-1">{tr?.title}</h3>
                  <p className="text-xs text-[#78847C] mt-1 line-clamp-2">{tr?.description}</p>
                </div>
              </div>
              <div className="px-4 pb-4 flex items-center justify-between text-xs text-[#78847C]">
                <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {r.totalTimeMin} {t('common.min')}</span>
                <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {r.servings} {t('common.servings')}</span>
                <span>{r.caloriesKcal} kcal</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? (selected.translations[lang] || selected.translations.fr)?.title : ''}
      >
        {selected && (
          <div className="space-y-4">
            <RecipePhoto recipe={selected} alt={(selected.translations[lang]||selected.translations.fr)?.title || ''} large/>
            {selected.imageUrl?.startsWith('/recipes/illustrations/') && <p className="text-xs text-[#78847C]">{lang==='ar'?'رسم توضيحي':lang==='en'?'Recipe illustration':'Illustration de la recette'}</p>}
            {selected.imageCredit && <p className="text-xs text-[#78847C]"><a href={selected.imageCredit.source} target="_blank" rel="noreferrer">{selected.imageCredit.author}</a> · {selected.imageCredit.licenseUrl ? <a href={selected.imageCredit.licenseUrl} target="_blank" rel="noreferrer">{selected.imageCredit.license}</a> : selected.imageCredit.license}</p>}
            <div className="flex flex-wrap gap-2">
              <Badge tone="green">{selected.estimatedPriceMad} {t('common.dh')} total</Badge>
              <Badge tone="mint">{selected.pricePerServingMad} {t('common.dh')} {t('common.perServing')}</Badge>
              <Badge tone="neutral">{selected.totalTimeMin} {t('common.min')}</Badge>
              <Badge tone="neutral">{selected.caloriesKcal} kcal</Badge>
            </div>
            <p className="text-sm text-[#78847C]">{(selected.translations[lang] || selected.translations.fr)?.description}</p>

            <div>
              <h4 className="font-bold text-sm mb-2">Ingrédients ({selected.servings} {t('common.servings')})</h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                {selected.ingredients.map((ing, idx) => (
                  <li key={idx} className="p-2 rounded-lg bg-[#F7F9F5] dark:bg-[#0F1713] flex justify-between">
                    <span>{lang === 'en' ? ing.name_en : lang === 'ar' ? ing.name_ar : ing.name_fr}</span>
                    <span className="font-bold">{ing.quantity} {ing.unit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-sm mb-2">Préparation</h4>
              <ol className="space-y-1.5 text-xs list-decimal list-inside">
                {(selected.steps[lang] || selected.steps.fr || []).map((st, idx) => (
                  <li key={idx}>{st}</li>
                ))}
              </ol>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button size="sm" onClick={() => addToPlan(selected)}><Plus className="w-4 h-4" /> Planifier</Button>
              <Button size="sm" variant="secondary" onClick={() => addIngredientsToShopping(selected)}>
                <ShoppingCart className="w-4 h-4" /> Ajouter aux courses
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
