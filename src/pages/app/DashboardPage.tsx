import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Bot, CalendarDays, ChefHat, Crown, Leaf, Lock, PiggyBank, ShoppingCart, Store } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Badge, Button, Card } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

const PIE_COLORS = ['#287A50', '#D95C5C', '#E6A23C', '#8DBF91'];

export const DashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isPremium = user?.subscriptionPlan === 'premium';
  const [budget, setBudget] = useState<{
    monthlyBudgetMad: number;
    monthlySpentMad: number;
    remainingMonthlyMad: number;
    usagePercent: number;
  } | null>(null);
  const [inventory, setInventory] = useState<Array<{ id: string; name: string; quantity: number; unit: string; expirationDate: string | null; status: string }>>([]);
  const [wasteAvoided, setWasteAvoided] = useState(0);
  const [plannedCount, setPlannedCount] = useState(0);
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
    apiFetch<typeof budget>('/budget').then(setBudget).catch(() => {});
    apiFetch<{ items: typeof inventory; wasteAvoidedMad: number }>('/inventory')
      .then((res) => {
        setInventory(res.items);
        setWasteAvoided(res.wasteAvoidedMad);
      })
      .catch(() => {});
    apiFetch<{ meals: unknown[] }>('/meal-plans')
      .then((res) => setPlannedCount(res.meals.length))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isPremium) return;
    apiFetch<typeof stats>('/stats').then(setStats).catch(() => {});
  }, [isPremium]);

  const expiringItems = inventory.filter((i) => i.status === 'expiring_soon' || i.status === 'expired');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#174D36] dark:text-white">
            {t('dashboard.welcome')}, {user?.firstName} 👋
          </h1>
          <p className="text-sm text-[#78847C] mt-1">{t('common.slogan')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/planner"><Button size="sm"><CalendarDays className="w-4 h-4" /> {t('nav.planner')}</Button></Link>
          <Link to="/app/assistant"><Button size="sm" variant="secondary"><Bot className="w-4 h-4" /> {t('nav.assistant')}</Button></Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#78847C]">
            <span>{t('dashboard.monthlyBudget')}</span>
            <PiggyBank className="w-4 h-4 text-[#287A50]" />
          </div>
          <p className="text-2xl font-extrabold text-[#174D36] dark:text-white mt-2">
            {budget ? `${budget.remainingMonthlyMad.toFixed(0)} ${t('common.dh')}` : '—'}
          </p>
          <p className="text-xs text-[#78847C] mt-1">
            {t('dashboard.spent')}: {budget?.monthlySpentMad ?? 0} / {budget?.monthlyBudgetMad ?? 0} {t('common.dh')}
          </p>
          <div className="w-full h-2 bg-[#E8F3EA] dark:bg-[#1E3B2B] rounded-full mt-3 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                (budget?.usagePercent ?? 0) >= 100
                  ? 'bg-[#D95C5C]'
                  : (budget?.usagePercent ?? 0) >= 80
                  ? 'bg-[#E6A23C]'
                  : 'bg-[#287A50]'
              }`}
              style={{ width: `${Math.min(100, budget?.usagePercent ?? 0)}%` }}
            />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#78847C]">
            <span>{t('dashboard.expiringSoon')}</span>
            <AlertTriangle className="w-4 h-4 text-[#E6A23C]" />
          </div>
          <p className="text-2xl font-extrabold text-[#E6A23C] mt-2">{expiringItems.length}</p>
          <p className="text-xs text-[#78847C] mt-1">{inventory.length} produits en stock</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#78847C]">
            <span>{t('dashboard.wasteSaved')}</span>
            <Leaf className="w-4 h-4 text-[#287A50]" />
          </div>
          <p className="text-2xl font-extrabold text-[#287A50] mt-2">{wasteAvoided.toFixed(0)} {t('common.dh')}</p>
          <p className="text-xs text-[#78847C] mt-1">Anti-gaspillage mesuré</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#78847C]">
            <span>{t('dashboard.plannedMeals')}</span>
            <ChefHat className="w-4 h-4 text-[#174D36] dark:text-[#8DBF91]" />
          </div>
          <p className="text-2xl font-extrabold text-[#174D36] dark:text-white mt-2">{plannedCount}</p>
          <p className="text-xs text-[#78847C] mt-1">Cette semaine</p>
        </Card>
      </div>

      {/* Charts & detailed stats (Premium) */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-extrabold text-[#174D36] dark:text-white">Statistiques & graphiques</h2>
          {!isPremium && <Badge tone="warning"><Crown className="w-3 h-3" /> Premium</Badge>}
        </div>
        {isPremium && stats ? (
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="p-5 min-w-0">
              <h3 className="font-bold text-base mb-4">Répartition des dépenses par catégorie</h3>
              <div className="h-56 sm:h-64 min-w-0 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={stats.byCategory || []} dataKey="amount" nameKey="category" outerRadius={90} label>
                      {(stats.byCategory || []).map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="p-5 space-y-3">
              <h3 className="font-bold text-base">Statistiques détaillées</h3>
              <div className="flex justify-between p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713]"><span>Total dépensé</span><strong>{stats.totalSpentMad} {t('common.dh')}</strong></div>
              <div className="flex justify-between p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713]"><span>Coût moyen / repas</span><strong>{stats.avgMealCostMad} {t('common.dh')}</strong></div>
              <div className="flex justify-between p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713]"><span>Repas planifiés</span><strong>{stats.plannedMealsCount}</strong></div>
              <div className="flex justify-between p-3 rounded-xl bg-[#E8F3EA]/60 dark:bg-[#1E3B2B]"><span>Produits frais</span><strong>{stats.inventoryStats.fresh}</strong></div>
              <div className="flex justify-between p-3 rounded-xl bg-[#E6A23C]/15"><span>Expirent bientôt</span><strong>{stats.inventoryStats.expiringSoon}</strong></div>
              <div className="flex justify-between p-3 rounded-xl bg-[#D95C5C]/15"><span>Expirés</span><strong>{stats.inventoryStats.expired}</strong></div>
            </Card>
          </div>
        ) : (
          <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-dashed">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] flex items-center justify-center text-[#174D36] dark:text-[#8DBF91] shrink-0"><Lock className="w-5 h-5" /></div>
              <div>
                <p className="font-bold text-sm">Graphiques détaillés réservés à Premium</p>
                <p className="text-xs text-[#78847C] mt-1">Répartition des dépenses, santé de l’inventaire, coût moyen/repas et suivi complet.</p>
              </div>
            </div>
            <Link to="/app/profile"><Button size="sm" variant="outline"><Crown className="w-4 h-4" /> Passer Premium</Button></Link>
          </Card>
        )}
      </div>

      {/* Anti-waste & Quick Actions */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#174D36] dark:text-white">{t('dashboard.antiWasteTitle')}</h2>
              <p className="text-xs text-[#78847C]">{t('dashboard.useFirst')}</p>
            </div>
            <Link to="/app/inventory"><Button size="sm" variant="outline">{t('nav.inventory')}</Button></Link>
          </div>
          {expiringItems.length === 0 ? (
            <p className="text-sm text-[#78847C] py-6">Aucun produit critique pour le moment. Bravo !</p>
          ) : (
            <div className="space-y-2.5">
              {expiringItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713]">
                  <div>
                    <p className="font-bold text-sm">{item.name}</p>
                    <p className="text-xs text-[#78847C]">{item.quantity} {item.unit} • Exp: {item.expirationDate}</p>
                  </div>
                  <Badge tone={item.status === 'expired' ? 'danger' : 'warning'}>
                    {item.status === 'expired' ? 'Expiré' : 'Expire bientôt'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-[#174D36] dark:text-white">{t('dashboard.quickActions')}</h2>
          <Link to="/app/recipes" className="flex items-center gap-3 p-3 rounded-xl bg-[#E8F3EA]/60 dark:bg-[#1E3B2B] hover:opacity-90">
            <ChefHat className="w-5 h-5 text-[#174D36] dark:text-[#8DBF91]" />
            <span className="text-sm font-semibold">Découvrir +100 recettes</span>
          </Link>
          <Link to="/app/shopping" className="flex items-center gap-3 p-3 rounded-xl bg-[#E8F3EA]/60 dark:bg-[#1E3B2B] hover:opacity-90">
            <ShoppingCart className="w-5 h-5 text-[#174D36] dark:text-[#8DBF91]" />
            <span className="text-sm font-semibold">Générer la liste de courses</span>
          </Link>
          <Link to="/app/market" className="flex items-center gap-3 p-3 rounded-xl bg-[#E8F3EA]/60 dark:bg-[#1E3B2B] hover:opacity-90">
            <Store className="w-5 h-5 text-[#174D36] dark:text-[#8DBF91]" />
            <span className="text-sm font-semibold">Comparer Marjane, Carrefour, BIM</span>
          </Link>
        </Card>
      </div>
    </div>
  );
};
