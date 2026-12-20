import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Copy, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Input, Modal } from '@/components/ui';
import { apiFetch } from '@/lib/api';

interface PlannedMeal {
  id: string;
  recipeId: string | null;
  customTitle: string | null;
  dayOfWeek: number;
  mealSlot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  servings: number;
  estimatedCostMad: number;
  recipe: {
    cuisine: string;
    imageUrl: string;
    translations: Record<string, { title: string }>;
    totalTimeMin: number;
  } | null;
}

interface SlotSuggestion {
  id: string;
  cuisine: string;
  mealType: string;
  pricePerServingMad: number;
  totalTimeMin: number;
  translations: Record<string, { title: string }>;
}

const DAYS = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const DAYS_SHORT = ['', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const SLOTS: Array<'breakfast' | 'lunch' | 'dinner' | 'snack'> = ['breakfast', 'lunch', 'dinner', 'snack'];
const SLOT_LABELS: Record<string, string> = {
  breakfast: 'Petit-déjeuner',
  lunch: 'Déjeuner',
  dinner: 'Dîner',
  snack: 'Collation',
};

export const PlannerPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'fr').slice(0, 2);
  const [plan, setPlan] = useState<{ title: string; targetBudgetMad: number; weeklyTotalMad: number } | null>(null);
  const [meals, setMeals] = useState<PlannedMeal[]>([]);
  const [slotSuggestions, setSlotSuggestions] = useState<SlotSuggestion[]>([]);
  const [slotEmptyReason, setSlotEmptyReason] = useState<string | null>(null);
  const [genOpen, setGenOpen] = useState(false);
  const [addOpen, setAddOpen] = useState<{ day: number; slot: 'breakfast' | 'lunch' | 'dinner' | 'snack'; replaceMealId?: string } | null>(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [genForm, setGenForm] = useState({ weeklyBudgetMad: 250, householdSize: 1, vegetarianOnly: false, maxTimeMin: 45 });
  const [loadingGen, setLoadingGen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [mobileDay, setMobileDay] = useState<number | 'all'>(1);

  const load = () => {
    apiFetch<{ plan: typeof plan; meals: PlannedMeal[] }>('/meal-plans')
      .then((res) => {
        setPlan(res.plan);
        setMeals(res.meals);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const openSlotPicker = async (day: number, slot: 'breakfast' | 'lunch' | 'dinner' | 'snack', replaceMealId?: string) => {
    setErrorMsg('');
    setAddOpen({ day, slot, replaceMealId });
    setSlotSuggestions([]);
    setSlotEmptyReason(null);
    try {
      const res = await apiFetch<{ suggestions: SlotSuggestion[]; emptyReason: string | null }>(
        `/meal-plans/suggestions?slot=${slot}`
      );
      setSlotSuggestions(res.suggestions);
      setSlotEmptyReason(res.emptyReason);
      if (res.suggestions[0]) setSelectedRecipeId(res.suggestions[0].id);
      else setSelectedRecipeId('');
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const generateSmartPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoadingGen(true);
    try {
      await apiFetch('/meal-plans/generate', { method: 'POST', body: JSON.stringify(genForm) });
      setGenOpen(false);
      load();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoadingGen(false);
    }
  };

  const addMeal = async () => {
    if (!addOpen || !selectedRecipeId) return;
    setErrorMsg('');
    try {
      if (addOpen.replaceMealId) {
        await apiFetch(`/meal-plans/meals/${addOpen.replaceMealId}`, {
          method: 'PATCH',
          body: JSON.stringify({ recipeId: selectedRecipeId }),
        });
      } else {
        await apiFetch('/meal-plans/meals', {
          method: 'POST',
          body: JSON.stringify({ recipeId: selectedRecipeId, dayOfWeek: addOpen.day, mealSlot: addOpen.slot, servings: 1 }),
        });
      }
      setAddOpen(null);
      load();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  const duplicateMeal = async (m: PlannedMeal) => {
    const nextDay = m.dayOfWeek < 7 ? m.dayOfWeek + 1 : 1;
    await apiFetch('/meal-plans/meals', {
      method: 'POST',
      body: JSON.stringify({ recipeId: m.recipeId, customTitle: m.customTitle, dayOfWeek: nextDay, mealSlot: m.mealSlot, servings: m.servings }),
    });
    load();
  };

  const deleteMeal = async (id: string) => {
    await apiFetch(`/meal-plans/meals/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.planner')}</h1>
          <p className="text-sm text-[#78847C]">
            Coût estimé de la semaine : <strong className="text-[#287A50]">{plan?.weeklyTotalMad ?? 0} {t('common.dh')}</strong> / {plan?.targetBudgetMad ?? 250} {t('common.dh')}
          </p>
        </div>
        <Button onClick={() => setGenOpen(true)} className="w-full sm:w-auto"><Sparkles className="w-4 h-4" /> {t('meals.generatePlan')}</Button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#D95C5C]/15 text-[#D95C5C] text-sm font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {errorMsg}
        </div>
      )}

      {/* Mobile Day Selector (<768px) */}
      <div className="md:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setMobileDay(d)}
            className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition ${
              mobileDay === d
                ? 'bg-[#174D36] text-white'
                : 'bg-white dark:bg-[#16231C] border border-[#E8F3EA] dark:border-[#23382D] text-[#202B24] dark:text-[#DCE8E0]'
            }`}
          >
            {DAYS_SHORT[d]}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMobileDay('all')}
          className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition ${
            mobileDay === 'all'
              ? 'bg-[#174D36] text-white'
              : 'bg-white dark:bg-[#16231C] border border-[#E8F3EA] dark:border-[#23382D] text-[#202B24] dark:text-[#DCE8E0]'
          }`}
        >
          {t('common.all')}
        </button>
      </div>

      {/* 7-Day Grid */}
      <div className="grid gap-4">
        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
          const dayMeals = meals.filter((m) => m.dayOfWeek === day);
          const dayTotal = dayMeals.reduce((s, m) => s + Number(m.estimatedCostMad || 0), 0);
          return (
            <Card key={day} className={`p-4 ${mobileDay !== 'all' && mobileDay !== day ? 'hidden md:block' : ''}`}>
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-extrabold text-base text-[#174D36] dark:text-white">{DAYS[day]}</h3>
                <Badge tone="mint">{dayTotal.toFixed(1)} {t('common.dh')}</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {SLOTS.map((slot) => {
                  const slotMeals = dayMeals.filter((m) => m.mealSlot === slot);
                  return (
                    <div
                      key={slot}
                      onClick={() => slotMeals.length === 0 && openSlotPicker(day, slot)}
                      className={`p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] border border-[#E8F3EA] dark:border-[#23382D] ${
                        slotMeals.length === 0 ? 'cursor-pointer hover:border-[#287A50]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-bold uppercase text-[#78847C]">{t(`meals.${slot}`)}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openSlotPicker(day, slot);
                          }}
                          className="p-1 rounded-lg hover:bg-[#E8F3EA] text-[#174D36] dark:text-[#8DBF91] cursor-pointer"
                          title={`Ajouter (${t(`meals.${slot}`)})`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {slotMeals.length === 0 ? (
                        <p className="text-xs text-[#78847C]/70 italic">+ {t(`meals.${slot}`)}</p>
                      ) : (
                        <div className="space-y-2">
                          {slotMeals.map((m) => (
                            <div key={m.id} className="bg-white dark:bg-[#16231C] p-2 rounded-lg shadow-2xs flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">
                                  {m.recipe ? (m.recipe.translations[lang] || m.recipe.translations.fr)?.title : m.customTitle}
                                </p>
                                <p className="text-[10px] text-[#287A50] font-semibold">{m.estimatedCostMad} {t('common.dh')}</p>
                              </div>
                              <div className="flex gap-1 shrink-0">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openSlotPicker(day, slot, m.id);
                                  }}
                                  className="p-1 text-[#78847C] hover:text-[#287A50] cursor-pointer"
                                  title={t('meals.replace')}
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => duplicateMeal(m)} className="p-1 text-[#78847C] hover:text-[#174D36] cursor-pointer" title="Dupliquer">
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => deleteMeal(m.id)} className="p-1 text-[#78847C] hover:text-[#D95C5C] cursor-pointer" title="Supprimer">
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Smart Generator Modal */}
      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Générateur de plan intelligent (7 jours)">
        <form onSubmit={generateSmartPlan} className="space-y-4">
          <Input
            type="number"
            label={t('common.dh') + ' Budget hebdomadaire cible'}
            value={genForm.weeklyBudgetMad}
            onChange={(e) => setGenForm({ ...genForm, weeklyBudgetMad: Number(e.target.value) })}
          />
          <Input
            type="number"
            min={1}
            label="Nombre de personnes"
            value={genForm.householdSize}
            onChange={(e) => setGenForm({ ...genForm, householdSize: Number(e.target.value) })}
          />
          <Input
            type="number"
            label="Temps de cuisson max (minutes)"
            value={genForm.maxTimeMin}
            onChange={(e) => setGenForm({ ...genForm, maxTimeMin: Number(e.target.value) })}
          />
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={genForm.vegetarianOnly}
              onChange={(e) => setGenForm({ ...genForm, vegetarianOnly: e.target.checked })}
              className="accent-[#174D36]"
            />
            Uniquement végétarien
          </label>
          <Button type="submit" className="w-full" disabled={loadingGen}>
            {loadingGen ? t('common.loading') : 'Générer mon menu 7 jours'}
          </Button>
        </form>
      </Modal>

      {/* Category-specific Add Meal Modal */}
      <Modal
        open={Boolean(addOpen)}
        onClose={() => setAddOpen(null)}
        title={addOpen ? `Choisir un repas — ${SLOT_LABELS[addOpen.slot]} (${DAYS[addOpen.day]})` : ''}
      >
        <div className="space-y-4">
          {slotEmptyReason ? (
            <div className="p-4 rounded-xl bg-[#E6A23C]/15 text-sm font-medium text-[#b57614] dark:text-[#E6A23C]">
              {slotEmptyReason}
            </div>
          ) : (
            <>
              <p className="text-xs text-[#78847C]">
                Propositions filtrées pour « {addOpen ? SLOT_LABELS[addOpen.slot] : ''} » et compatibles avec vos allergies.
              </p>
              <select
                value={selectedRecipeId}
                onChange={(e) => setSelectedRecipeId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm"
              >
                {slotSuggestions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {(r.translations[lang] || r.translations.fr)?.title} — {r.pricePerServingMad} {t('common.dh')} ({r.totalTimeMin} min)
                  </option>
                ))}
              </select>
              <Button onClick={addMeal} className="w-full" disabled={!selectedRecipeId}>
                {t('common.add')}
              </Button>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};
