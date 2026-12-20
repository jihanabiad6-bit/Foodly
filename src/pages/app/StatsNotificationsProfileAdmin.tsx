import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminCatalog } from './AdminCatalog';
import { useTranslation } from 'react-i18next';
import { Bell, Check, Crown, Pencil, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AVATAR_IDS, UserAvatar } from '@/components/Avatar';
import { Badge, Button, Card, Input, LanguageSelector, Modal, ThemeToggle } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

const PIE_COLORS = ['#174D36', '#287A50', '#8DBF91', '#E6A23C'];

export const StatsPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [stats, setStats] = useState<{
    totalExpensesCount: number;
    totalSpentMad: number;
    byCategory: Array<{ category: string; amount: number }>;
    inventoryStats: { total: number; fresh: number; expiringSoon: number; expired: number };
    wasteSavedMad: number;
    plannedMealsCount: number;
    avgMealCostMad: number;
  } | null>(null);

  useEffect(() => {
    if (user?.subscriptionPlan !== 'premium') return;
    apiFetch<typeof stats>('/stats').then(setStats).catch(() => {});
  }, [user?.subscriptionPlan]);

  if (user?.subscriptionPlan !== 'premium') {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Card className="max-w-lg w-full p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">
            {t('landing.premiumOnly')}
          </h1>
          <p className="text-sm text-[#78847C] leading-relaxed">
            {(t('landing.premiumFeatures', { returnObjects: true }) as string[]).join(' • ')}
          </p>
          <Link to="/app/profile" className="inline-block">
            <Button size="lg" className="gap-2"><Crown className="w-4 h-4" /> {t('landing.ctaPremium')}</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.stats')}</h1>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4"><p className="text-xs text-[#78847C]">Total dépensé (Mesuré)</p><p className="text-2xl font-extrabold mt-1">{stats?.totalSpentMad ?? 0} DH</p></Card>
        <Card className="p-4"><p className="text-xs text-[#78847C]">Coût moyen / repas (Estimé)</p><p className="text-2xl font-extrabold mt-1">{stats?.avgMealCostMad ?? 0} DH</p></Card>
        <Card className="p-4"><p className="text-xs text-[#78847C]">Gaspillage évité (Mesuré)</p><p className="text-2xl font-extrabold text-[#287A50] mt-1">{stats?.wasteSavedMad ?? 0} DH</p></Card>
        <Card className="p-4"><p className="text-xs text-[#78847C]">Repas planifiés</p><p className="text-2xl font-extrabold mt-1">{stats?.plannedMealsCount ?? 0}</p></Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5 min-w-0">
          <h2 className="font-bold text-base mb-4">Répartition des dépenses par catégorie</h2>
          <div className="h-60 sm:h-64 min-w-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats?.byCategory || []} dataKey="amount" nameKey="category" outerRadius={90} label>
                  {(stats?.byCategory || []).map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-bold text-base">Santé de l’inventaire</h2>
          <div className="flex justify-between p-3 rounded-xl bg-[#E8F3EA]/60 dark:bg-[#1E3B2B]"><span>Produits frais</span><strong>{stats?.inventoryStats.fresh ?? 0}</strong></div>
          <div className="flex justify-between p-3 rounded-xl bg-[#E6A23C]/15"><span>Expirent bientôt</span><strong>{stats?.inventoryStats.expiringSoon ?? 0}</strong></div>
          <div className="flex justify-between p-3 rounded-xl bg-[#D95C5C]/15"><span>Expirés</span><strong>{stats?.inventoryStats.expired ?? 0}</strong></div>
        </Card>
      </div>
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const { t } = useTranslation();
  const [notifs, setNotifs] = useState<Array<{ id: string; type: string; title: string; message: string; is_read: number; created_at: string }>>([]);

  const load = () => {
    apiFetch<{ notifications: typeof notifs }>('/notifications').then((res) => setNotifs(res.notifications)).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.notifications')}</h1>
      <Card className="divide-y divide-[#E8F3EA] dark:divide-[#23382D]">
        {notifs.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#78847C]">Aucune notification pour le moment.</div>
        ) : (
          notifs.map((n) => (
            <div key={n.id} className={`p-4 flex items-start justify-between gap-4 ${n.is_read ? 'opacity-65' : ''}`}>
              <div className="flex items-start gap-3">
                <Bell className="w-5 h-5 text-[#287A50] mt-0.5 shrink-0" />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm">{n.title}</h3>
                    <Badge tone="mint">{n.type}</Badge>
                  </div>
                  <p className="text-xs text-[#78847C] mt-1">{n.message}</p>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                {!n.is_read && (
                  <button
                    onClick={async () => { await apiFetch(`/notifications/${n.id}/read`, { method: 'PATCH' }); load(); }}
                    className="p-1.5 rounded-lg hover:bg-[#E8F3EA] text-[#287A50] cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={async () => { await apiFetch(`/notifications/${n.id}`, { method: 'DELETE' }); load(); }}
                  className="p-1.5 rounded-lg hover:bg-[#D95C5C]/15 text-[#D95C5C] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const { user, refreshUser, logout } = useAuth();
  const [form, setForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    situation: user?.situation || 'student',
    city: user?.city || '',
    phone: user?.phone || '',
    householdSize: user?.preferences?.householdSize || 1,
    cookingSkill: user?.preferences?.cookingSkill || 'beginner',
    maxCookingTimeMin: user?.preferences?.maxCookingTimeMin || 45,
    dietaryPreference: user?.preferences?.dietaryPreference || 'balanced',
    preferredCuisines: user?.preferences?.preferredCuisines || ['moroccan'],
    allergies: user?.preferences?.allergies || [],
    excludedFoods: user?.preferences?.excludedFoods || [],
    preferredSupermarkets: user?.preferences?.preferredSupermarkets || ['marjane', 'carrefour', 'bim'],
    monthlyBudgetMad: user?.preferences?.monthlyBudgetMad || 1000,
    weeklyBudgetMad: user?.preferences?.weeklyBudgetMad || 250,
    avatarId: user?.avatarId || 'avatar-1',
    avatarUrl: user?.avatarUrl || '',
  });
  const [allergyInput, setAllergyInput] = useState('');
  const [excludedInput, setExcludedInput] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const [payment, setPayment] = useState({ cardholderName: '', cardNumber: '', expiry: '', cvc: '' });

  useEffect(() => {
    if (!user) return;
    setForm({
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      email: user.email || '',
      situation: user.situation || 'student',
      city: user.city || '',
      phone: user.phone || '',
      householdSize: user.preferences?.householdSize || 1,
      cookingSkill: user.preferences?.cookingSkill || 'beginner',
      maxCookingTimeMin: user.preferences?.maxCookingTimeMin || 45,
      dietaryPreference: user.preferences?.dietaryPreference || 'balanced',
      preferredCuisines: user.preferences?.preferredCuisines || ['moroccan'],
      allergies: user.preferences?.allergies || [],
      excludedFoods: user.preferences?.excludedFoods || [],
      preferredSupermarkets: user.preferences?.preferredSupermarkets || ['marjane', 'carrefour', 'bim'],
      monthlyBudgetMad: user.preferences?.monthlyBudgetMad || 1000,
      weeklyBudgetMad: user.preferences?.weeklyBudgetMad || 250,
      avatarId: user.avatarId || 'avatar-1',
      avatarUrl: user.avatarUrl || '',
    });
  }, [user]);

  const toggleArr = (arr: string[], val: string) =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        situation: form.situation,
        city: form.city || null,
        phone: form.phone || null,
        avatarId: form.avatarId,
        avatarUrl: form.avatarUrl || '__CLEAR__',
        preferences: {
          householdSize: Number(form.householdSize),
          cookingSkill: form.cookingSkill,
          maxCookingTimeMin: Number(form.maxCookingTimeMin),
          dietaryPreference: form.dietaryPreference,
          preferredCuisines: form.preferredCuisines,
          allergies: form.allergies,
          excludedFoods: form.excludedFoods,
          preferredSupermarkets: form.preferredSupermarkets,
          monthlyBudgetMad: Number(form.monthlyBudgetMad),
          weeklyBudgetMad: Number(form.weeklyBudgetMad),
        },
      }),
    });
    await refreshUser();
    setSavedMsg('Profil & préférences enregistrés !');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.profile')}</h1>
        {savedMsg && <Badge tone="green">{savedMsg}</Badge>}
      </div>

      <Modal open={payOpen} onClose={() => !paying && setPayOpen(false)} title="Activer Foodly Premium (19 DH/mois)">
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setPayError(''); setPaying(true); try { await apiFetch('/subscription/plan', { method: 'POST', body: JSON.stringify({ plan: 'premium', payment }) }); await refreshUser(); setSavedMsg('Offre Premium activée !'); setPayOpen(false); setPayment({ cardholderName: '', cardNumber: '', expiry: '', cvc: '' }); setTimeout(() => setSavedMsg(''), 2500); } catch (err) { setPayError((err as Error).message); } finally { setPaying(false); } }}>
          <p className="text-sm text-[#78847C]">Paiement requis pour activer l'assistant IA complet et l'optimiseur multi-supermarchés.</p>
          <p className="text-xs text-[#78847C]">Mode démonstration : aucun débit réel n'est effectué. Utilisez un numéro de test (ex. 4242 4242 4242 4242, MM/AA, CVC 123).</p>
          {payError && <p className="text-sm text-[#D95C5C]">{payError}</p>}
          <Input label="Nom sur la carte" required value={payment.cardholderName} onChange={(e) => setPayment({ ...payment, cardholderName: e.target.value })} />
          <Input label="Numéro de carte" required value={payment.cardNumber} onChange={(e) => setPayment({ ...payment, cardNumber: e.target.value })} placeholder="4242 4242 4242 4242" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Expiration (MM/AA)" required value={payment.expiry} onChange={(e) => setPayment({ ...payment, expiry: e.target.value })} placeholder="MM/AA" />
            <Input label="CVC" required value={payment.cvc} onChange={(e) => setPayment({ ...payment, cvc: e.target.value })} placeholder="123" />
          </div>
          <div className="flex gap-2 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => setPayOpen(false)} disabled={paying}>Annuler</Button>
            <Button type="submit" disabled={paying}>{paying ? 'Paiement...' : 'Payer 19 DH et activer'}</Button>
          </div>
        </form>
      </Modal>
      <Card className="p-6 space-y-6">
        {/* Subscription Plan Banner */}
        <div className="p-4 rounded-2xl bg-[#E8F3EA]/70 dark:bg-[#1E3B2B]/60 border border-[#8DBF91]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${user?.subscriptionPlan === 'premium' ? 'bg-[#174D36] text-white' : 'bg-white dark:bg-[#16231C] text-[#287A50]'}`}>
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-sm">
                Offre actuelle : {user?.subscriptionPlan === 'premium' ? 'Foodly Premium (19 DH/mois)' : 'Foodly Gratuit (0 DH)'}
              </p>
              <p className="text-xs text-[#78847C]">
                {user?.subscriptionPlan === 'premium'
                  ? 'Assistant IA complet connecté à toute l’app, optimiseur multi-supermarchés & alertes avancées.'
                  : 'Passez à Premium pour débloquer l’Assistant IA complet et l’optimiseur multi-supermarchés.'}
              </p>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant={user?.subscriptionPlan === 'premium' ? 'outline' : 'primary'}
            onClick={async () => {
              if (user?.subscriptionPlan === 'premium') {
                await apiFetch('/subscription/plan', { method: 'POST', body: JSON.stringify({ plan: 'free' }) });
                await refreshUser();
                setSavedMsg("Passage à l'offre Gratuite.");
                setTimeout(() => setSavedMsg(''), 2500);
                return;
              }
              setPayError('');
              setPayOpen(true);
            }}
          >
            {user?.subscriptionPlan === 'premium' ? 'Passer en Gratuit' : 'Passer à Premium (19 DH)'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <UserAvatar avatarId={form.avatarId} avatarUrl={form.avatarUrl} size="xl" />
          <div className="space-y-2">
            <p className="text-sm font-bold">Choisir un avatar ou importer une photo</p>
            <div className="flex flex-wrap gap-1.5">
              {AVATAR_IDS.slice(0, 6).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setForm({ ...form, avatarId: id, avatarUrl: '' })}
                  className={`rounded-full p-0.5 cursor-pointer ${form.avatarId === id && !form.avatarUrl ? 'ring-2 ring-[#174D36]' : ''}`}
                >
                  <UserAvatar avatarId={id} size="sm" />
                </button>
              ))}
              <label className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-[#E8F3EA] text-[#174D36] text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setForm((prev) => ({ ...prev, avatarUrl: String(r.result || '') }));
                    r.readAsDataURL(f);
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <form onSubmit={saveProfile} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label={t('auth.firstName')} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            <Input label={t('auth.lastName')} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
          </div>
          <Input type="email" label={t('auth.email')} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <div className="grid sm:grid-cols-2 gap-4">
            <Input label="Ville (optionnel)" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <Input label="Téléphone (optionnel)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Input type="number" label="Budget mensuel (DH)" value={form.monthlyBudgetMad} onChange={(e) => setForm({ ...form, monthlyBudgetMad: Number(e.target.value) })} />
            <Input type="number" label="Budget hebdomadaire (DH)" value={form.weeklyBudgetMad} onChange={(e) => setForm({ ...form, weeklyBudgetMad: Number(e.target.value) })} />
          </div>

          {/* Food Preferences, Allergies & Supermarkets */}
          <div className="pt-4 border-t border-[#E8F3EA] dark:border-[#23382D] space-y-4">
            <h2 className="font-extrabold text-base text-[#174D36] dark:text-white">Préférences alimentaires & Allergies</h2>

            <div className="grid sm:grid-cols-3 gap-3">
              <Input type="number" min={1} label="Personnes" value={form.householdSize} onChange={(e) => setForm({ ...form, householdSize: Number(e.target.value) })} />
              <div>
                <label className="block text-sm font-medium mb-1.5">Régime</label>
                <select
                  value={form.dietaryPreference}
                  onChange={(e) => setForm({ ...form, dietaryPreference: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm"
                >
                  <option value="balanced">Équilibré</option>
                  <option value="vegetarian">Végétarien</option>
                  <option value="none">Aucune restriction</option>
                </select>
              </div>
              <Input type="number" label="Temps max (min)" value={form.maxCookingTimeMin} onChange={(e) => setForm({ ...form, maxCookingTimeMin: Number(e.target.value) })} />
            </div>

            <div>
              <p className="text-xs font-bold mb-2">Allergies (sécurité prioritaire)</p>
              <div className="flex gap-2 mb-2">
                <Input placeholder="Ex: lait, œufs, gluten" value={allergyInput} onChange={(e) => setAllergyInput(e.target.value)} />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    if (allergyInput.trim()) {
                      setForm({ ...form, allergies: [...form.allergies, allergyInput.trim()] });
                      setAllergyInput('');
                    }
                  }}
                >
                  {t('common.add')}
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {form.allergies.map((a, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setForm({ ...form, allergies: form.allergies.filter((_, idx) => idx !== i) })}
                    className="px-3 py-1 rounded-full bg-[#D95C5C]/15 text-[#D95C5C] text-xs font-semibold cursor-pointer"
                  >
                    {a} ×
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold mb-2">Aliments exclus / interdits</p>
              <div className="flex gap-2 mb-2">
                <Input placeholder="Ex: thon, aubergine" value={excludedInput} onChange={(e) => setExcludedInput(e.target.value)} />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    if (excludedInput.trim()) {
                      setForm({ ...form, excludedFoods: [...form.excludedFoods, excludedInput.trim()] });
                      setExcludedInput('');
                    }
                  }}
                >
                  {t('common.add')}
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {form.excludedFoods.map((f, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setForm({ ...form, excludedFoods: form.excludedFoods.filter((_, idx) => idx !== i) })}
                    className="px-3 py-1 rounded-full bg-[#E8F3EA] text-[#174D36] text-xs font-semibold cursor-pointer"
                  >
                    {f} ×
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold mb-2">Pays / Cuisines préférés</p>
              <div className="flex flex-wrap gap-1.5">
                {['moroccan', 'korean', 'italian', 'japanese', 'french', 'mediterranean', 'mexican', 'indian', 'turkish', 'chinese', 'american'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm({ ...form, preferredCuisines: toggleArr(form.preferredCuisines, c) })}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold capitalize cursor-pointer border ${
                      form.preferredCuisines.includes(c) ? 'bg-[#174D36] text-white border-[#174D36]' : 'border-[#8DBF91]/50'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold mb-2">Supermarchés préférés</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { slug: 'marjane', label: 'Marjane' },
                  { slug: 'carrefour', label: 'Carrefour' },
                  { slug: 'bim', label: 'BIM' },
                  { slug: 'aswak', label: 'Aswak Assalam' },
                  { slug: 'atacadao', label: 'Atacadao' },
                  { slug: 'carrefour_market', label: 'Carrefour Market' },
                  { slug: 'labelvie', label: "Label'Vie" },
                  { slug: 'acima', label: 'Acima' },
                  { slug: 'kazyon', label: 'Kazyon' },
                ].map((s) => (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => setForm({ ...form, preferredSupermarkets: toggleArr(form.preferredSupermarkets, s.slug) })}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer border ${
                      form.preferredSupermarkets.includes(s.slug) ? 'bg-[#174D36] text-white border-[#174D36]' : 'border-[#8DBF91]/50'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-3">
              <LanguageSelector />
              <ThemeToggle />
            </div>
            <Button type="submit">{t('common.save')}</Button>
          </div>
        </form>

        <div className="pt-4 border-t border-[#E8F3EA] dark:border-[#23382D] flex justify-end">
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              if (confirm('Supprimer définitivement votre compte ?')) {
                await apiFetch('/auth/account', { method: 'DELETE' });
                logout();
              }
            }}
          >
            Supprimer mon compte
          </Button>
        </div>
      </Card>
    </div>
  );
};

export const AdminPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [tab, setTab] = useState<'users' | 'recipes' | 'market'>('users');
  const [data, setData] = useState<{
    stats: { usersCount: number; activeUsers: number; recipesCount: number; productsCount: number; promosCount: number; supermarketsCount?: number };
    users: Array<{ id: string; email: string; first_name: string; last_name: string; role: string; subscription_plan?: string; is_active: number }>;
  } | null>(null);
  const [recipes, setRecipes] = useState<Array<{
    id: string;
    cuisine: string;
    countryOfOrigin: string;
    imageUrl: string;
    prepTimeMin: number;
    cookTimeMin: number;
    servings: number;
    estimatedPriceMad: number;
    caloriesKcal: number;
    mealType: string;
    isVegetarian: boolean;
    isStudentFriendly: boolean;
    translations: Record<string, { title: string; description: string }>;
  }>>([]);
  const [marketPrices, setMarketPrices] = useState<Array<{ id: string; regular_price_mad: number; promo_price_mad: number | null; reliability_status: string; translations_json: string; supermarket_name: string }>>([]);
  const [newRecipe, setNewRecipe] = useState({
    titleFr: '',
    titleEn: '',
    titleAr: '',
    descFr: '',
    cuisine: 'moroccan',
    countryOfOrigin: 'Morocco',
    mealType: 'lunch',
    estimatedPriceMad: 25,
    prepTimeMin: 15,
    cookTimeMin: 20,
    servings: 2,
    caloriesKcal: 400,
    imageUrl: '',
    isVegetarian: false,
    isStudentFriendly: true,
  });
  const [editingRecipe, setEditingRecipe] = useState<typeof recipes[number] | null>(null);
  const [editForm, setEditForm] = useState({
    titleFr: '',
    titleEn: '',
    titleAr: '',
    descFr: '',
    cuisine: 'moroccan',
    countryOfOrigin: 'Morocco',
    mealType: 'lunch',
    estimatedPriceMad: 25,
    prepTimeMin: 15,
    cookTimeMin: 20,
    servings: 2,
    caloriesKcal: 400,
    imageUrl: '',
    isVegetarian: false,
    isStudentFriendly: true,
  });

  const load = () => {
    apiFetch<typeof data>('/admin/overview').then(setData).catch(() => {});
    apiFetch<{ recipes: typeof recipes }>('/admin/recipes').then((r) => setRecipes(r.recipes)).catch(() => {});
    apiFetch<{ prices: typeof marketPrices }>('/admin/market').then((m) => setMarketPrices(m.prices)).catch(() => {});
  };
  useEffect(() => {
    if (user?.role === 'ADMIN') load();
  }, [user]);

  const handleImageFile = (file: File | undefined, onLoaded: (url: string) => void) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onLoaded(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  if (user?.role !== 'ADMIN') {
    return (
      <Card className="p-8 text-center">
        <ShieldAlert className="w-10 h-10 text-[#D95C5C] mx-auto mb-2" />
        <h2 className="font-extrabold text-lg">Accès refusé</h2>
        <p className="text-sm text-[#78847C]">Cette section est réservée aux administrateurs NovaLife.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">Administration NovaLife</h1>
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'users' ? 'primary' : 'outline'} onClick={() => setTab('users')}>Utilisateurs</Button>
          <Button size="sm" variant={tab === 'recipes' ? 'primary' : 'outline'} onClick={() => setTab('recipes')}>Recettes</Button>
          <Button size="sm" variant={tab === 'market' ? 'primary' : 'outline'} onClick={() => setTab('market')}>Marchés & Prix</Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-4"><p className="text-xs text-[#78847C]">Utilisateurs</p><p className="text-2xl font-extrabold">{data?.stats.usersCount ?? 0}</p></Card>
        <Card className="p-4"><p className="text-xs text-[#78847C]">Actifs</p><p className="text-2xl font-extrabold text-[#287A50]">{data?.stats.activeUsers ?? 0}</p></Card>
        <Card className="p-4"><p className="text-xs text-[#78847C]">Recettes</p><p className="text-2xl font-extrabold">{data?.stats.recipesCount ?? 0}</p></Card>
        <Card className="p-4"><p className="text-xs text-[#78847C]">Marchés</p><p className="text-2xl font-extrabold">{data?.stats.supermarketsCount ?? 0}</p></Card>
        <Card className="p-4"><p className="text-xs text-[#78847C]">Produits</p><p className="text-2xl font-extrabold">{data?.stats.productsCount ?? 0}</p></Card>
        <Card className="p-4"><p className="text-xs text-[#78847C]">Promos</p><p className="text-2xl font-extrabold">{data?.stats.promosCount ?? 0}</p></Card>
      </div>

      {tab === 'users' && (
        <Card className="p-5">
          <h2 className="font-bold text-base mb-4">Gestion des utilisateurs</h2>
          <div className="space-y-2">
            {(data?.users || []).map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] text-sm">
                <div>
                  <p className="font-bold flex items-center gap-1.5 flex-wrap">
                    {u.first_name} {u.last_name}
                    <Badge tone={u.role === 'ADMIN' ? 'green' : 'neutral'}>{u.role}</Badge>
                    <Badge tone={u.subscription_plan === 'premium' ? 'warning' : 'mint'}>
                      {u.subscription_plan === 'premium' ? 'Premium' : 'Gratuit'}
                    </Badge>
                  </p>
                  <p className="text-xs text-[#78847C]">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      const nextPlan = u.subscription_plan === 'premium' ? 'free' : 'premium';
                      await apiFetch(`/admin/users/${u.id}/plan`, { method: 'PATCH', body: JSON.stringify({ plan: nextPlan }) });
                      load();
                    }}
                  >
                    {u.subscription_plan === 'premium' ? 'Mettre Gratuit' : 'Passer Premium'}
                  </Button>
                  <Button
                    size="sm"
                    variant={u.is_active ? 'outline' : 'primary'}
                    onClick={async () => {
                      await apiFetch(`/admin/users/${u.id}/status`, { method: 'PATCH', body: JSON.stringify({ isActive: !u.is_active }) });
                      load();
                    }}
                  >
                    {u.is_active ? 'Désactiver' : 'Activer'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === 'recipes' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="font-bold text-base mb-3">Ajouter une recette (avec upload image)</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/admin/recipes', { method: 'POST', body: JSON.stringify(newRecipe) });
                setNewRecipe({
                  titleFr: '',
                  titleEn: '',
                  titleAr: '',
                  descFr: '',
                  cuisine: 'moroccan',
                  countryOfOrigin: 'Morocco',
                  mealType: 'lunch',
                  estimatedPriceMad: 25,
                  prepTimeMin: 15,
                  cookTimeMin: 20,
                  servings: 2,
                  caloriesKcal: 400,
                  imageUrl: '',
                  isVegetarian: false,
                  isStudentFriendly: true,
                });
                load();
              }}
              className="space-y-3"
            >
              <div className="grid sm:grid-cols-3 gap-3">
                <Input placeholder="Titre FR *" required value={newRecipe.titleFr} onChange={(e) => setNewRecipe({ ...newRecipe, titleFr: e.target.value })} />
                <Input placeholder="Titre EN" value={newRecipe.titleEn} onChange={(e) => setNewRecipe({ ...newRecipe, titleEn: e.target.value })} />
                <Input placeholder="Titre AR" value={newRecipe.titleAr} onChange={(e) => setNewRecipe({ ...newRecipe, titleAr: e.target.value })} />
                <Input placeholder="Pays (ex: Morocco)" value={newRecipe.countryOfOrigin} onChange={(e) => setNewRecipe({ ...newRecipe, countryOfOrigin: e.target.value })} />
                <select value={newRecipe.cuisine} onChange={(e) => setNewRecipe({ ...newRecipe, cuisine: e.target.value })} className="px-3 py-2 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm">
                  <option value="moroccan">Moroccan</option>
                  <option value="italian">Italian</option>
                  <option value="korean">Korean</option>
                  <option value="japanese">Japanese</option>
                  <option value="french">French</option>
                  <option value="mediterranean">Mediterranean</option>
                  <option value="mexican">Mexican</option>
                  <option value="indian">Indian</option>
                  <option value="turkish">Turkish</option>
                  <option value="american">American</option>
                </select>
                <select value={newRecipe.mealType} onChange={(e) => setNewRecipe({ ...newRecipe, mealType: e.target.value })} className="px-3 py-2 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm">
                  <option value="breakfast">Petit-déjeuner</option>
                  <option value="lunch">Déjeuner</option>
                  <option value="dinner">Dîner</option>
                  <option value="snack">Collation</option>
                  <option value="dessert">Dessert</option>
                </select>
                <Input type="number" placeholder="Prix (DH)" value={newRecipe.estimatedPriceMad} onChange={(e) => setNewRecipe({ ...newRecipe, estimatedPriceMad: Number(e.target.value) })} />
                <Input type="number" placeholder="Calories (kcal)" value={newRecipe.caloriesKcal} onChange={(e) => setNewRecipe({ ...newRecipe, caloriesKcal: Number(e.target.value) })} />
                <Input placeholder="Description FR" value={newRecipe.descFr} onChange={(e) => setNewRecipe({ ...newRecipe, descFr: e.target.value })} />
              </div>

              <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl border border-dashed border-[#8DBF91]/60">
                {newRecipe.imageUrl && (
                  <img src={newRecipe.imageUrl} alt="Aperçu" className="w-16 h-12 rounded-lg object-cover" />
                )}
                <div className="flex-1 min-w-[200px]">
                  <Input
                    placeholder="URL image ou importez un fichier →"
                    value={newRecipe.imageUrl.startsWith('data:') ? 'Image locale chargée ✓' : newRecipe.imageUrl}
                    onChange={(e) => setNewRecipe({ ...newRecipe, imageUrl: e.target.value })}
                  />
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E8F3EA] text-[#174D36] text-xs font-bold cursor-pointer">
                  <Upload className="w-4 h-4" /> Uploader image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFile(e.target.files?.[0], (url) => setNewRecipe((prev) => ({ ...prev, imageUrl: url })))}
                  />
                </label>
                <Button type="submit">Créer la recette</Button>
              </div>
            </form>
          </Card>

          <Card className="p-5">
            <h2 className="font-bold text-base mb-3">Catalogue des recettes ({recipes.length})</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {recipes.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={r.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold truncate">{r.translations?.fr?.title}</p>
                      <p className="text-xs text-[#78847C] capitalize">{r.countryOfOrigin} • {r.mealType} • {r.estimatedPriceMad} DH</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditingRecipe(r);
                        setEditForm({
                          titleFr: r.translations?.fr?.title || '',
                          titleEn: r.translations?.en?.title || '',
                          titleAr: r.translations?.ar?.title || '',
                          descFr: r.translations?.fr?.description || '',
                          cuisine: r.cuisine,
                          countryOfOrigin: r.countryOfOrigin,
                          mealType: r.mealType,
                          estimatedPriceMad: r.estimatedPriceMad,
                          prepTimeMin: r.prepTimeMin,
                          cookTimeMin: r.cookTimeMin,
                          servings: r.servings,
                          caloriesKcal: r.caloriesKcal || 380,
                          imageUrl: r.imageUrl,
                          isVegetarian: r.isVegetarian,
                          isStudentFriendly: r.isStudentFriendly,
                        });
                      }}
                    >
                      <Pencil className="w-3.5 h-3.5" /> Modifier
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await apiFetch(`/admin/recipes/${r.id}`, { method: 'DELETE' });
                        load();
                      }}
                    >
                      Supprimer
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Modal
            open={Boolean(editingRecipe)}
            onClose={() => setEditingRecipe(null)}
            title="Modifier la recette"
          >
            {editingRecipe && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await apiFetch(`/admin/recipes/${editingRecipe.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify(editForm),
                  });
                  setEditingRecipe(null);
                  load();
                }}
                className="space-y-3"
              >
                <div className="flex items-center gap-3">
                  <img src={editForm.imageUrl} alt="" className="w-20 h-16 rounded-xl object-cover" />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E8F3EA] text-[#174D36] text-xs font-bold cursor-pointer">
                    <Upload className="w-4 h-4" /> Changer l’image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageFile(e.target.files?.[0], (url) => setEditForm((prev) => ({ ...prev, imageUrl: url })))}
                    />
                  </label>
                </div>
                <Input label="URL image" value={editForm.imageUrl.startsWith('data:') ? 'Image locale chargée ✓' : editForm.imageUrl} onChange={(e) => setEditForm({ ...editForm, imageUrl: e.target.value })} />
                <Input label="Titre FR" required value={editForm.titleFr} onChange={(e) => setEditForm({ ...editForm, titleFr: e.target.value })} />
                <Input label="Titre EN" value={editForm.titleEn} onChange={(e) => setEditForm({ ...editForm, titleEn: e.target.value })} />
                <Input label="Titre AR" value={editForm.titleAr} onChange={(e) => setEditForm({ ...editForm, titleAr: e.target.value })} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Pays" value={editForm.countryOfOrigin} onChange={(e) => setEditForm({ ...editForm, countryOfOrigin: e.target.value })} />
                  <Input type="number" label="Prix (DH)" value={editForm.estimatedPriceMad} onChange={(e) => setEditForm({ ...editForm, estimatedPriceMad: Number(e.target.value) })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select value={editForm.mealType} onChange={(e) => setEditForm({ ...editForm, mealType: e.target.value })} className="px-3 py-2 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm">
                    <option value="breakfast">Petit-déjeuner</option>
                    <option value="lunch">Déjeuner</option>
                    <option value="dinner">Dîner</option>
                    <option value="snack">Collation</option>
                    <option value="dessert">Dessert</option>
                  </select>
                  <Input type="number" label="Calories (kcal)" value={editForm.caloriesKcal} onChange={(e) => setEditForm({ ...editForm, caloriesKcal: Number(e.target.value) })} />
                </div>
                <Button type="submit" className="w-full">{t('common.save')}</Button>
              </form>
            )}
          </Modal>
        </div>
      )}

      {tab === 'market' && (
        <>
        <AdminCatalog />
        <Card className="p-5">
          <h2 className="font-bold text-base mb-4">Catalogue des prix supermarchés</h2>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {marketPrices.map((mp) => {
              const name = JSON.parse(mp.translations_json || '{}').fr || 'Produit';
              return (
                <div key={mp.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] text-sm">
                  <div>
                    <p className="font-bold">{name} — {mp.supermarket_name}</p>
                    <p className="text-xs text-[#78847C]">Prix: {mp.regular_price_mad} DH • Statut: {mp.reliability_status}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await apiFetch(`/admin/market/prices/${mp.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ reliabilityStatus: mp.reliability_status === 'verified' ? 'estimated' : 'verified' }),
                      });
                      load();
                    }}
                  >
                    Basculer Vérifié/Estimé
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
        </>
      )}
    </div>
  );
};

