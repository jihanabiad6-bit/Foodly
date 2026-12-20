import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FoodlyLogo } from '@/components/FoodlyLogo';
import { Button, Card, Input } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

const CUISINES = [
  'moroccan', 'korean', 'italian', 'japanese', 'french',
  'mediterranean', 'mexican', 'indian', 'turkish', 'chinese', 'american',
];

const SUPERMARKETS = [
  { slug: 'marjane', label: 'Marjane' },
  { slug: 'carrefour', label: 'Carrefour Morocco' },
  { slug: 'bim', label: 'BIM Morocco' },
  { slug: 'aswak', label: 'Aswak Assalam' },
  { slug: 'atacadao', label: 'Atacadao' },
  { slug: 'carrefour_market', label: 'Carrefour Market' },
  { slug: 'labelvie', label: "Label'Vie" },
  { slug: 'acima', label: 'Marjane Market (Acima)' },
  { slug: 'kazyon', label: 'Kazyon Market' },
];

export const OnboardingPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { refreshUser, user } = useAuth();
  const [step, setStep] = useState(1);

  const [data, setData] = useState({
    householdSize: 1,
    preferredMealTypes: ['breakfast', 'lunch', 'dinner'],
    cookingSkill: 'beginner',
    maxCookingTimeMin: 30,
    preferredCuisines: ['moroccan', 'italian'],
    dietaryPreference: user?.preferences?.dietaryPreference || 'balanced',
    allergies: user?.preferences?.allergies || [],
    allergyInput: '',
    excludedFoods: [] as string[],
    excludedInput: '',
    monthlyBudgetMad: 1000,
    weeklyBudgetMad: 250,
    spendingFrequency: 'weekly',
    preferredSupermarkets: ['marjane', 'carrefour', 'bim'],
    preferredCategories: ['fruits_veg', 'dairy', 'cereals'],
    shoppingFrequency: 'weekly',
  });

  const toggleArr = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const finish = async () => {
    await apiFetch('/onboarding', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    await refreshUser();
    navigate('/app');
  };

  return (
    <div className="min-h-screen bg-[#F7F9F5] dark:bg-[#0F1713] flex flex-col items-center justify-center p-4">
      <div className="mb-6"><FoodlyLogo size="sm" showTagline /></div>
      <Card className="max-w-xl w-full p-6 sm:p-8">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-bold text-[#287A50]">Étape {step} / 5</span>
          <div className="flex gap-1.5 w-36">
            {[1, 2, 3, 4, 5].map((s) => (
              <div key={s} className={`h-1.5 flex-1 rounded-full ${s <= step ? 'bg-[#174D36]' : 'bg-[#E8F3EA]'}`} />
            ))}
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold">Profil alimentaire</h2>
            <Input
              type="number"
              min={1}
              max={15}
              label="Nombre de personnes"
              value={data.householdSize}
              onChange={(e) => setData({ ...data, householdSize: Number(e.target.value) })}
            />
            <div>
              <label className="block text-sm font-medium mb-1.5">Niveau en cuisine</label>
              <select
                value={data.cookingSkill}
                onChange={(e) => setData({ ...data, cookingSkill: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm"
              >
                <option value="beginner">Débutant</option>
                <option value="intermediate">Intermédiaire</option>
                <option value="advanced">Avancé</option>
              </select>
            </div>
            <Input
              type="number"
              label="Temps de cuisine max (minutes)"
              value={data.maxCookingTimeMin}
              onChange={(e) => setData({ ...data, maxCookingTimeMin: Number(e.target.value) })}
            />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold">Pays & Cuisines préférées</h2>
            <div className="flex flex-wrap gap-2">
              {CUISINES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setData({ ...data, preferredCuisines: toggleArr(data.preferredCuisines, c) })}
                  className={`px-3.5 py-2 rounded-xl text-sm font-semibold capitalize cursor-pointer border ${
                    data.preferredCuisines.includes(c)
                      ? 'bg-[#174D36] text-white border-[#174D36]'
                      : 'border-[#8DBF91]/50 hover:bg-[#E8F3EA]/50'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold">Préférences, Allergies & Aliments exclus</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {['balanced', 'vegetarian', 'none'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setData({ ...data, dietaryPreference: d })}
                  className={`p-3 rounded-xl text-sm font-semibold cursor-pointer border ${
                    data.dietaryPreference === d ? 'bg-[#174D36] text-white border-[#174D36]' : 'border-[#8DBF91]/50'
                  }`}
                >
                  {d === 'balanced' ? 'Équilibré' : d === 'vegetarian' ? 'Végétarien' : 'Aucune'}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Ajouter une allergie (ex: lait, œufs, gluten)"
                value={data.allergyInput}
                onChange={(e) => setData({ ...data, allergyInput: e.target.value })}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (data.allergyInput.trim()) {
                    setData({ ...data, allergies: [...data.allergies, data.allergyInput.trim()], allergyInput: '' });
                  }
                }}
              >
                {t('common.add')}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.allergies.map((a, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setData({ ...data, allergies: data.allergies.filter((_, idx) => idx !== i) })}
                  className="px-3 py-1 rounded-full bg-[#D95C5C]/15 text-[#D95C5C] text-xs font-semibold cursor-pointer"
                >
                  {a} ×
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <Input
                placeholder="Aliments exclus / interdits (ex: thon, aubergine)"
                value={data.excludedInput}
                onChange={(e) => setData({ ...data, excludedInput: e.target.value })}
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  if (data.excludedInput.trim()) {
                    setData({ ...data, excludedFoods: [...data.excludedFoods, data.excludedInput.trim()], excludedInput: '' });
                  }
                }}
              >
                {t('common.add')}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.excludedFoods.map((f, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setData({ ...data, excludedFoods: data.excludedFoods.filter((_, idx) => idx !== i) })}
                  className="px-3 py-1 rounded-full bg-[#E8F3EA] text-[#174D36] text-xs font-semibold cursor-pointer"
                >
                  {f} ×
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold">{t('common.dh')}</h2>
            <Input
              type="number"
              label={t('common.dh') + ' Budget mensuel'}
              value={data.monthlyBudgetMad}
              onChange={(e) => setData({ ...data, monthlyBudgetMad: Number(e.target.value) })}
            />
            <Input
              type="number"
              label={t('common.dh') + ' Budget hebdomadaire'}
              value={data.weeklyBudgetMad}
              onChange={(e) => setData({ ...data, weeklyBudgetMad: Number(e.target.value) })}
            />
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-xl font-extrabold">Supermarchés marocains préférés</h2>
            <p className="text-xs text-[#78847C]">Sélectionnez vos enseignes pour personnaliser les prix et promotions.</p>
            <div className="flex flex-wrap gap-2">
              {SUPERMARKETS.map((s) => (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => setData({ ...data, preferredSupermarkets: toggleArr(data.preferredSupermarkets, s.slug) })}
                  className={`px-3.5 py-2 rounded-xl text-sm font-semibold cursor-pointer border ${
                    data.preferredSupermarkets.includes(s.slug)
                      ? 'bg-[#174D36] text-white border-[#174D36]'
                      : 'border-[#8DBF91]/50 hover:bg-[#E8F3EA]/50'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mt-8 pt-4 border-t border-[#E8F3EA] dark:border-[#23382D]">
          {step > 1 ? (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>{t('common.back')}</Button>
          ) : (
            <Button variant="ghost" onClick={finish}>{t('common.skip')}</Button>
          )}
          {step < 5 ? (
            <Button onClick={() => setStep(step + 1)}>{t('common.next')}</Button>
          ) : (
            <Button onClick={finish}>{t('common.finish')}</Button>
          )}
        </div>
      </Card>
    </div>
  );
};
