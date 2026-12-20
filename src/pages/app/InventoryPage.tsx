import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Leaf, Minus, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input, Modal } from '@/components/ui';
import { apiFetch } from '@/lib/api';

interface InvItem {
  id: string;
  name: string;
  categorySlug: string;
  quantity: number;
  unit: string;
  expirationDate: string | null;
  estimatedValueMad: number;
  status: 'fresh' | 'expiring_soon' | 'expired' | 'low_stock';
}

const PREDEFINED_UNITS = ['kg', 'g', 'L', 'mL', 'pièce', 'paquet', 'bouteille', 'boîte'];
const CATEGORIES = [
  { slug: 'fruits_veg', label: 'Fruits & Légumes (frais)', optionalExp: true },
  { slug: 'dairy', label: 'Produits laitiers & Œufs', optionalExp: false },
  { slug: 'meat_fish', label: 'Viandes & Poissons', optionalExp: false },
  { slug: 'cereals', label: 'Céréales & Féculents', optionalExp: true },
  { slug: 'pasta', label: 'Pâtes & Nouilles', optionalExp: true },
  { slug: 'other', label: 'Autre', optionalExp: true },
];

export const InventoryPage: React.FC = () => {
  const { t } = useTranslation();
  const [items, setItems] = useState<InvItem[]>([]);
  const [wasteAvoided, setWasteAvoided] = useState(0);
  const [openAdd, setOpenAdd] = useState(false);
  const [noExpiry, setNoExpiry] = useState(true);
  const [form, setForm] = useState({
    name: '',
    categorySlug: 'fruits_veg',
    quantity: 1,
    unit: 'kg',
    expirationDate: '',
    estimatedValueMad: 10,
  });

  const load = () => {
    apiFetch<{ items: InvItem[]; wasteAvoidedMad: number }>('/inventory')
      .then((res) => {
        setItems(res.items);
        setWasteAvoided(res.wasteAvoidedMad);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCategoryChange = (slug: string) => {
    const cat = CATEGORIES.find((c) => c.slug === slug);
    setNoExpiry(Boolean(cat?.optionalExp));
    setForm((prev) => ({
      ...prev,
      categorySlug: slug,
      expirationDate: cat?.optionalExp ? '' : prev.expirationDate,
    }));
  };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/inventory', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        expirationDate: noExpiry ? null : form.expirationDate || null,
      }),
    });
    setForm({ name: '', categorySlug: 'fruits_veg', quantity: 1, unit: 'kg', expirationDate: '', estimatedValueMad: 10 });
    setNoExpiry(true);
    setOpenAdd(false);
    load();
  };

  const updateQty = async (item: InvItem, delta: number) => {
    const nextQty = Number(Math.max(0, item.quantity + delta).toFixed(2));
    await apiFetch(`/inventory/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity: nextQty }),
    });
    load();
  };

  const markSaved = async (id: string) => {
    await apiFetch(`/inventory/${id}`, { method: 'PATCH', body: JSON.stringify({ quantity: 0, action: 'saved_from_waste' }) });
    load();
  };

  const deleteItem = async (id: string) => {
    await apiFetch(`/inventory/${id}`, { method: 'DELETE' });
    load();
  };

  const statusTone = (s: InvItem['status']) => {
    if (s === 'expired') return 'danger';
    if (s === 'expiring_soon' || s === 'low_stock') return 'warning';
    return 'mint';
  };

  const critical = items.filter((i) => i.status === 'expiring_soon' || i.status === 'expired');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.inventory')}</h1>
          <p className="text-sm text-[#78847C]">
            Gaspillage évité : <strong className="text-[#287A50]">{wasteAvoided.toFixed(0)} {t('common.dh')}</strong>
          </p>
        </div>
        <Button onClick={() => setOpenAdd(true)}><Plus className="w-4 h-4" /> {t('meals.addProduct')}</Button>
      </div>

      {/* Ne gaspillez plus ! */}
      <Card className="p-5 border-s-4 border-s-[#E6A23C]">
        <div className="flex items-center gap-2 mb-2">
          <Leaf className="w-5 h-5 text-[#E6A23C]" />
          <h2 className="font-extrabold text-lg">{t('dashboard.antiWasteTitle')}</h2>
        </div>
        <p className="text-xs text-[#78847C] mb-3">{t('dashboard.useFirst')}</p>
        {critical.length === 0 ? (
          <p className="text-sm text-[#287A50] font-semibold">Tous vos produits sont frais !</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {critical.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-sm">{c.name}</p>
                  <p className="text-xs text-[#78847C]">{c.quantity} {c.unit} • Exp: {c.expirationDate}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => markSaved(c.id)} title="Marquer comme consommé à temps">
                  <CheckCircle2 className="w-4 h-4" /> Sauvé
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Full Inventory */}
      {items.length === 0 ? (
        <EmptyState
          icon={<Leaf className="w-6 h-6" />}
          title="Inventaire vide"
          description="Ajoutez vos ingrédients pour suivre les dates d’expiration et déduire automatiquement vos courses."
          action={<Button onClick={() => setOpenAdd(true)}>{t('common.add')}</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <Card key={item.id} className="p-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-bold text-sm">{item.name}</h3>
                  <Badge tone={statusTone(item.status)}>{item.status.replace('_', ' ')}</Badge>
                </div>
                <p className="text-xs text-[#78847C]">
                  <strong>{item.quantity} {item.unit}</strong> • {item.expirationDate ? `Exp: ${item.expirationDate}` : 'Sans date requise'}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => updateQty(item, -1)}
                  className="p-1.5 rounded-lg bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] cursor-pointer"
                  aria-label="Diminuer quantité"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateQty(item, 1)}
                  className="p-1.5 rounded-lg bg-[#E8F3EA] dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] cursor-pointer"
                  aria-label="Augmenter quantité"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => deleteItem(item.id)} className="p-2 text-[#78847C] hover:text-[#D95C5C] cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Ajouter au garde-manger / frigo">
        <form onSubmit={addItem} className="space-y-4">
          <Input label="Nom du produit *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div>
            <label className="block text-sm font-medium mb-1">Catégorie</label>
            <select
              value={form.categorySlug}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#8DBF91]/50 bg-white dark:bg-[#0F1713] text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>{c.label}</option>
              ))}
            </select>
          </div>
          <Input type="number" step="0.1" min="0.1" label="Quantité *" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} />

          <div>
            <label className="block text-sm font-medium mb-1.5">Unité *</label>
            <div className="flex flex-wrap gap-1.5">
              {PREDEFINED_UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setForm({ ...form, unit: u })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                    form.unit === u ? 'bg-[#174D36] text-white border-[#174D36]' : 'border-[#8DBF91]/50 hover:bg-[#E8F3EA]/50'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713]">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={noExpiry}
                onChange={(e) => {
                  setNoExpiry(e.target.checked);
                  if (e.target.checked) setForm({ ...form, expirationDate: '' });
                }}
                className="accent-[#174D36]"
              />
              Produit sans date d’expiration (ex: fruits/légumes frais, épices)
            </label>
            {!noExpiry && (
              <Input
                type="date"
                label="Date d’expiration"
                value={form.expirationDate}
                onChange={(e) => setForm({ ...form, expirationDate: e.target.value })}
              />
            )}
          </div>

          <Input type="number" label={t('common.dh') + ' Valeur estimée'} value={form.estimatedValueMad} onChange={(e) => setForm({ ...form, estimatedValueMad: Number(e.target.value) })} />
          <Button type="submit" className="w-full">{t('common.save')}</Button>
        </form>
      </Modal>
    </div>
  );
};
