import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Plus, RefreshCw, ShoppingCart, Store, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input } from '@/components/ui';
import { apiFetch } from '@/lib/api';

interface ShoppingItem {
  id: string;
  name: string;
  categorySlug: string;
  requiredQuantity: number;
  inventoryDeducted: number;
  toBuyQuantity: number;
  unit: string;
  estimatedUnitPriceMad: number;
  isPurchased: boolean;
}

export const ShoppingListPage: React.FC = () => {
  const { t } = useTranslation();
  const [list, setList] = useState<{ title: string; totalEstimatedMad: number } | null>(null);
  const [items, setItems] = useState<ShoppingItem[]>([]);
  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState(1);
  const [newUnit, setNewUnit] = useState('pièce');
  const [msg, setMsg] = useState('');

  const load = () => {
    apiFetch<{ list: typeof list; items: ShoppingItem[] }>('/shopping-lists')
      .then((res) => {
        setList(res.list);
        setItems(res.items);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const generateFromPlan = async () => {
    try {
      const res = await apiFetch<{ deductedItemsCount: number }>('/shopping-lists/generate-from-plan', { method: 'POST' });
      setMsg(`Liste générée ! ${res.deductedItemsCount} ingrédient(s) déduit(s) de votre inventaire.`);
      load();
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const res = await apiFetch<{ merged?: boolean; quantity?: number; unit?: string }>('/shopping-lists/items', {
      method: 'POST',
      body: JSON.stringify({ name: newName, toBuyQuantity: newQty, unit: newUnit, estimatedUnitPriceMad: 5 }),
    });
    if (res.merged) {
      setMsg(`Produit déjà présent : quantité fusionnée (${res.quantity} ${res.unit}).`);
    } else {
      setMsg('');
    }
    setNewName('');
    setNewQty(1);
    load();
  };

  const togglePurchased = async (item: ShoppingItem) => {
    await apiFetch(`/shopping-lists/items/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPurchased: !item.isPurchased }),
    });
    load();
  };

  const deleteItem = async (id: string) => {
    await apiFetch(`/shopping-lists/items/${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.shopping')}</h1>
          <p className="text-sm text-[#78847C]">
            Panier estimé : <strong className="text-[#287A50]">{list?.totalEstimatedMad ?? 0} {t('common.dh')}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={generateFromPlan}><RefreshCw className="w-4 h-4" /> {t('meals.generateFromPlan')}</Button>
          <Link to="/app/market"><Button variant="secondary"><Store className="w-4 h-4" /> {t('meals.optimizePrices')}</Button></Link>
        </div>
      </div>

      {msg && <Badge tone="green" className="py-1.5 px-3">{msg}</Badge>}

      <Card className="p-4">
        <form onSubmit={addItem} className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 min-w-0">
            <Input placeholder="Ajouter un produit (ex: Lait 1L)" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <div className="w-20">
              <Input type="number" step="0.1" min={0.1} value={newQty} onChange={(e) => setNewQty(Number(e.target.value))} />
            </div>
            <select
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm"
            >
              {['pièce', 'kg', 'g', 'L', 'mL', 'paquet', 'bouteille', 'boîte'].map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
            <Button type="submit" className="flex-1 sm:flex-initial"><Plus className="w-4 h-4" /> {t('common.add')}</Button>
          </div>
        </form>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="w-6 h-6" />}
          title="Liste de courses vide"
          description="Générez votre liste automatiquement depuis le planificateur pour déduire votre inventaire."
        />
      ) : (
        <Card className="divide-y divide-[#E8F3EA] dark:divide-[#23382D]">
          {items.map((item) => (
            <div key={item.id} className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => togglePurchased(item)}
                  className={`w-7 h-7 sm:w-6 sm:h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                    item.isPurchased ? 'bg-[#287A50] border-[#287A50] text-white' : 'border-[#8DBF91]'
                  }`}
                >
                  {item.isPurchased && <Check className="w-4 h-4" />}
                </button>
                <div className="min-w-0">
                  <p className={`font-bold text-sm ${item.isPurchased ? 'line-through text-[#78847C]' : ''}`}>{item.name}</p>
                  <p className="text-xs text-[#78847C]">
                    À acheter : <strong>{item.toBuyQuantity} {item.unit}</strong>
                    {item.inventoryDeducted > 0 && (
                      <span className="ms-2 text-[#287A50] font-semibold">
                        (Déduit du stock : -{item.inventoryDeducted} {item.unit})
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-sm font-bold text-[#174D36] dark:text-[#8DBF91]">
                  {(item.toBuyQuantity * item.estimatedUnitPriceMad).toFixed(2)} {t('common.dh')}
                </span>
                <button onClick={() => deleteItem(item.id)} className="p-1.5 text-[#78847C] hover:text-[#D95C5C] cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};
