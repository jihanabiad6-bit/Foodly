import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, Input, Modal } from '@/components/ui';
import { apiFetch } from '@/lib/api';

interface Expense {
  id: string;
  categorySlug: string;
  title: string;
  amountMad: number;
  expenseDate: string;
  supermarketSlug: string | null;
}

export const BudgetPage: React.FC = () => {
  const { t } = useTranslation();
  const [data, setData] = useState<{
    monthlyBudgetMad: number;
    weeklyBudgetMad: number;
    monthlySpentMad: number;
    weeklySpentMad: number;
    remainingMonthlyMad: number;
    avgDailySpentMad: number;
    usagePercent: number;
    expenses: Expense[];
  } | null>(null);
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({ title: '', categorySlug: 'groceries', amountMad: '', supermarketSlug: 'carrefour' });

  const load = () => {
    apiFetch<typeof data>('/budget').then(setData).catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/budget/expenses', {
      method: 'POST',
      body: JSON.stringify({ ...form, amountMad: Number(form.amountMad) }),
    });
    setForm({ title: '', categorySlug: 'groceries', amountMad: '', supermarketSlug: 'carrefour' });
    setOpenAdd(false);
    load();
  };

  const deleteExpense = async (id: string) => {
    await apiFetch(`/budget/expenses/${id}`, { method: 'DELETE' });
    load();
  };

  const chartData = Object.entries(
    (data?.expenses || []).reduce<Record<string, number>>((acc, e) => {
      acc[e.categorySlug] = (acc[e.categorySlug] || 0) + e.amountMad;
      return acc;
    }, {})
  ).map(([name, amount]) => ({ name, amount }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.budget')}</h1>
        <Button onClick={() => setOpenAdd(true)}><Plus className="w-4 h-4" /> Ajouter une dépense</Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4">
          <p className="text-xs text-[#78847C]">Budget mensuel</p>
          <p className="text-2xl font-extrabold text-[#174D36] dark:text-white mt-1">{data?.monthlyBudgetMad ?? 0} {t('common.dh')}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#78847C]">Dépensé ce mois</p>
          <p className="text-2xl font-extrabold text-[#287A50] mt-1">{data?.monthlySpentMad ?? 0} {t('common.dh')}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#78847C]">Restant</p>
          <p className="text-2xl font-extrabold mt-1">{data?.remainingMonthlyMad ?? 0} {t('common.dh')}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#78847C]">Moyenne / jour</p>
          <p className="text-2xl font-extrabold mt-1">{data?.avgDailySpentMad ?? 0} {t('common.dh')}</p>
        </Card>
      </div>

      {/* Alert Banner */}
      {data && data.usagePercent >= 50 && (
        <Card className="p-4 border-s-4 border-s-[#E6A23C] flex items-center justify-between">
          <div>
            <p className="font-bold text-sm">
              Seuil budgétaire atteint : {data.usagePercent}% du budget mensuel utilisé
            </p>
            <p className="text-xs text-[#78847C]">Alertes automatiques configurées à 50%, 80% et 100%.</p>
          </div>
          <Badge tone={data.usagePercent >= 100 ? 'danger' : 'warning'}>{data.usagePercent}%</Badge>
        </Card>
      )}

      {/* Chart + History */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5 min-w-0">
          <h2 className="font-bold text-base mb-4">Dépenses par catégorie</h2>
          <div className="h-60 sm:h-64 min-w-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="amount" fill="#287A50" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-bold text-base mb-4">Historique des dépenses</h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {(data?.expenses || []).map((e) => (
              <div key={e.id} className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713]">
                <div>
                  <p className="font-bold text-sm">{e.title}</p>
                  <p className="text-xs text-[#78847C]">{e.expenseDate} • {e.categorySlug}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-extrabold text-sm text-[#174D36] dark:text-[#8DBF91]">{e.amountMad} DH</span>
                  <button onClick={() => deleteExpense(e.id)} className="text-[#78847C] hover:text-[#D95C5C] cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Nouvelle dépense alimentaire">
        <form onSubmit={addExpense} className="space-y-4">
          <Input label="Description" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Input type="number" step="0.1" label="Montant (DH)" required value={form.amountMad} onChange={(e) => setForm({ ...form, amountMad: e.target.value })} />
          <div>
            <label className="block text-sm font-medium mb-1">Catégorie</label>
            <select
              value={form.categorySlug}
              onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm"
            >
              <option value="groceries">Courses</option>
              <option value="fruits_veg">Fruits & Légumes</option>
              <option value="snacks">Snacks / Café</option>
              <option value="dining">Restauration</option>
            </select>
          </div>
          <Button type="submit" className="w-full">{t('common.save')}</Button>
        </form>
      </Modal>
    </div>
  );
};
