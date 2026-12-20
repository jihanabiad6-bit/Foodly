import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Crown, Info, Lock, Search, ShoppingBag, Sparkles, Tag, TrendingDown } from 'lucide-react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, Button, Card, Input, Modal } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface MarketPrice {
  id: string;
  supermarketSlug: string;
  supermarketName: string;
  regularPriceMad: number;
  promoPriceMad: number | null;
  effectivePriceMad: number;
  discountPercent: number;
  normalizedUnitPriceMad: number;
  reliabilityStatus: 'verified' | 'estimated' | 'unavailable';
  sourceLabel: string;
  validUntil: string | null;
  lastVerifiedAt: string;
}

interface MarketProduct {
  id: string;
  slug: string;
  brand: string;
  packageQuantity: number;
  packageUnit: string;
  imageUrl: string;
  translations: Record<string, string>;
  prices: MarketPrice[];
  cheapest: MarketPrice | null;
  history: Array<{ date: string; priceMad: number; supermarketName: string }>;
}

interface Promotion {
  id: string;
  translations: Record<string, string>;
  imageUrl: string;
  supermarketName: string;
  originalPriceMad: number;
  discountedPriceMad: number;
  discountPercent: number;
  validUntil: string;
  sourceLabel: string;
  reliabilityStatus: string;
}

export const MarketPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const lang = (i18n.language || 'fr').slice(0, 2);
  const [tab, setTab] = useState<'compare' | 'promos' | 'optimizer'>('compare');
  const [products, setProducts] = useState<MarketProduct[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [search, setSearch] = useState('');
  const [onlyPreferredStores, setOnlyPreferredStores] = useState(false);
  const [historyModal, setHistoryModal] = useState<MarketProduct | null>(null);
  const preferredStores = user?.preferences?.preferredSupermarkets || [];
  const isPremium = user?.subscriptionPlan === 'premium';
  const [basket, setBasket] = useState<{
    itemCount: number;
    strategyA: { label: string; totalMad: number; breakdown: Array<{ itemName: string; bestSupermarket: string; bestPriceMad: number; reliabilityStatus: string }> };
    strategyB: { label: string; supermarketName: string; totalMad: number; allStores: Array<{ supermarketName: string; totalMad: number }> };
    estimatedSavingsMad: number;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ products: MarketProduct[]; promotions: Promotion[] }>('/market/products')
      .then((res) => {
        setProducts(res.products);
        setPromotions(res.promotions);
      })
      .catch(() => {});
    if (user?.subscriptionPlan === 'premium') {
      apiFetch<typeof basket>('/market/optimize-basket').then(setBasket).catch(() => {});
    } else {
      setBasket(null);
    }
  }, [user?.subscriptionPlan]);

  const filtered = products.filter((p) => {
    if (!search.trim()) return true;
    const name = p.translations[lang] || p.translations.fr || '';
    return name.toLowerCase().includes(search.toLowerCase()) || p.brand.toLowerCase().includes(search.toLowerCase());
  });

  const statusBadge = (st: string) => {
    if (st === 'verified') return <Badge tone="green">{t('common.verified')}</Badge>;
    if (st === 'estimated') return <Badge tone="warning">{t('common.estimated')}</Badge>;
    return <Badge tone="neutral">{t('common.unavailable')}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#174D36] dark:text-white">{t('nav.market')}</h1>
          <p className="text-sm text-[#78847C]">Marjane • Carrefour Morocco • BIM • Aswak Assalam • Atacadao</p>
        </div>
        <div className="grid grid-cols-3 sm:flex gap-2 w-full sm:w-auto">
          <Button size="sm" variant={tab === 'compare' ? 'primary' : 'outline'} onClick={() => setTab('compare')} className="px-2 sm:px-3">Comparateur</Button>
          <Button size="sm" variant={tab === 'promos' ? 'primary' : 'outline'} onClick={() => setTab('promos')} className="px-2 sm:px-3">{!isPremium && <Lock className="w-3.5 h-3.5" />} Promos ({promotions.length})</Button>
          <Button size="sm" variant={tab === 'optimizer' ? 'primary' : 'outline'} onClick={() => setTab('optimizer')} className="px-2 sm:px-3">{!isPremium ? <Lock className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />} Panier</Button>
        </div>
      </div>

      <Card className="p-3.5 bg-[#E8F3EA]/60 dark:bg-[#1E3B2B]/60 flex items-center gap-2.5 text-xs">
        <Info className="w-4 h-4 text-[#174D36] dark:text-[#8DBF91] shrink-0" />
        <span>
          Transparence des données : les connecteurs utilisent actuellement le jeu de démonstration / catalogues importés. Chaque prix indique clairement s’il est <strong>Vérifié</strong>, <strong>Estimé</strong> ou <strong>Non disponible</strong>.
        </span>
      </Card>

      {tab === 'compare' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div className="flex gap-2 max-w-md flex-1">
              <Input placeholder="Rechercher un produit (Lait, Œufs, Poulet, Riz...)" value={search} onChange={(e) => setSearch(e.target.value)} />
              <Button variant="secondary"><Search className="w-4 h-4" /></Button>
            </div>
            {preferredStores.length > 0 && (
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyPreferredStores}
                  onChange={(e) => setOnlyPreferredStores(e.target.checked)}
                  className="accent-[#174D36]"
                />
                Mes supermarchés préférés uniquement ({preferredStores.length})
              </label>
            )}
          </div>

          <div className="grid gap-4">
            {filtered.map((p) => (
              <Card key={p.id} className="p-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    <img src={p.imageUrl} alt="" className="w-14 h-14 rounded-xl object-cover" />
                    <div>
                      <h3 className="font-extrabold text-base">{p.translations[lang] || p.translations.fr}</h3>
                      <p className="text-xs text-[#78847C]">{p.brand} • {p.packageQuantity} {p.packageUnit}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {p.cheapest && (
                      <Badge tone="green">
                        <TrendingDown className="w-3.5 h-3.5" /> Meilleur prix : {p.cheapest.supermarketName} ({p.cheapest.effectivePriceMad} {t('common.dh')})
                      </Badge>
                    )}
                    <Button size="sm" variant="outline" onClick={() => setHistoryModal(p)}>Historique</Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {p.prices
                    .filter((pr) => !onlyPreferredStores || preferredStores.includes(pr.supermarketSlug))
                    .map((pr) => (
                    <div
                      key={pr.id}
                      className={`p-3 rounded-xl border ${
                        p.cheapest?.id === pr.id
                          ? 'border-[#287A50] bg-[#E8F3EA]/50 dark:bg-[#1E3B2B]/50'
                          : 'border-[#E8F3EA] dark:border-[#23382D] bg-[#F7F9F5] dark:bg-[#0F1713]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-bold text-xs">{pr.supermarketName}</p>
                        {preferredStores.includes(pr.supermarketSlug) && (
                          <span className="text-[10px] font-bold text-[#287A50]">★</span>
                        )}
                      </div>
                      {pr.reliabilityStatus === 'unavailable' ? (
                        <p className="text-sm font-semibold text-[#78847C] my-1.5">—</p>
                      ) : (
                        <div className="my-1">
                          <span className="text-lg font-extrabold text-[#174D36] dark:text-[#8DBF91]">{pr.effectivePriceMad} {t('common.dh')}</span>
                          {pr.promoPriceMad && (
                            <span className="ms-1.5 text-xs line-through text-[#78847C]">{pr.regularPriceMad} {t('common.dh')}</span>
                          )}
                        </div>
                      )}
                      {statusBadge(pr.reliabilityStatus)}
                      <p className="text-[10px] text-[#78847C] mt-1">MAJ: {String(pr.lastVerifiedAt).slice(0, 10)}</p>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'promos' && !isPremium && (
        <Card className="p-8 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] flex items-center justify-center text-[#174D36] dark:text-[#8DBF91]"><Lock className="w-6 h-6" /></div>
          <h2 className="text-lg font-extrabold text-[#174D36] dark:text-white">Promotions avancées réservées à Premium</h2>
          <p className="text-sm text-[#78847C]">Recevez des alertes promos personnalisées selon vos magasins préférés et optimisez vos achats.</p>
          <a href="/app/profile" className="inline-block"><Button><Crown className="w-4 h-4" /> Passer Premium</Button></a>
        </Card>
      )}

      {tab === 'promos' && isPremium && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {promotions.map((pr) => (
            <Card key={pr.id} className="p-4 flex flex-col justify-between">
              <div className="flex items-start gap-3">
                <img src={pr.imageUrl} alt="" className="w-16 h-16 rounded-xl object-cover" />
                <div>
                  <Badge tone="danger">-{pr.discountPercent}%</Badge>
                  <h3 className="font-bold text-sm mt-1">{pr.translations[lang] || pr.translations.fr}</h3>
                  <p className="text-xs text-[#78847C]">{pr.supermarketName}</p>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-[#E8F3EA] dark:border-[#23382D] flex items-center justify-between">
                <div>
                  <span className="text-lg font-extrabold text-[#287A50]">{pr.discountedPriceMad} DH</span>
                  <span className="ms-2 text-xs line-through text-[#78847C]">{pr.originalPriceMad} DH</span>
                </div>
                <span className="text-[11px] text-[#78847C] flex items-center gap-1"><Tag className="w-3 h-3" /> Jusqu’au {pr.validUntil}</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'optimizer' && !isPremium && (
        <Card className="p-8 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] flex items-center justify-center text-[#174D36] dark:text-[#8DBF91]"><Lock className="w-6 h-6" /></div>
          <h2 className="text-lg font-extrabold text-[#174D36] dark:text-white">Optimisation multi-supermarchés Premium</h2>
          <p className="text-sm text-[#78847C]">Comparez le panier complet sur tous vos magasins et obtenez la meilleure combinaison de prix.</p>
          <a href="/app/profile" className="inline-block"><Button><Crown className="w-4 h-4" /> Passer Premium</Button></a>
        </Card>
      )}

      {tab === 'optimizer' && isPremium && basket && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-6 border-2 border-[#287A50] relative">
            <Badge tone="green" className="mb-2"><Sparkles className="w-3 h-3" /> Stratégie A — Multi-supermarchés (Premium)</Badge>
            <h3 className="text-lg font-extrabold">{basket.strategyA.label}</h3>
            <p className="text-3xl font-extrabold text-[#287A50] my-2">{basket.strategyA.totalMad} DH</p>
            <p className="text-xs text-[#78847C] mb-4">Économie estimée : {basket.estimatedSavingsMad} DH vs meilleur magasin unique</p>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {basket.strategyA.breakdown.map((b, i) => (
                <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] text-xs">
                  <span className="font-bold">{b.itemName}</span>
                  <span>{b.bestSupermarket} • <strong>{b.bestPriceMad} DH</strong></span>
                </div>
              ))}
            </div>
            {user?.subscriptionPlan !== 'premium' && (
              <div className="mt-4 p-3 rounded-xl bg-[#E8F3EA] dark:bg-[#1E3B2B] flex items-center justify-between gap-2 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[#174D36] dark:text-[#8DBF91]">
                  <Lock className="w-4 h-4 shrink-0" /> Aperçu limité (Gratuit). Détail complet en Premium.
                </span>
                <a href="/app/profile" className="font-extrabold text-[#287A50] underline shrink-0">Passer Premium</a>
              </div>
            )}
          </Card>

          <Card className="p-6">
            <Badge tone="mint" className="mb-2"><ShoppingBag className="w-3 h-3" /> Stratégie B — Magasin unique</Badge>
            <h3 className="text-lg font-extrabold">{basket.strategyB.label}</h3>
            <p className="text-3xl font-extrabold text-[#174D36] dark:text-white my-2">{basket.strategyB.totalMad} DH</p>
            <div className="space-y-2 mt-4">
              {basket.strategyB.allStores.map((st, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-[#F7F9F5] dark:bg-[#0F1713] text-sm">
                  <span className="font-semibold">{st.supermarketName}</span>
                  <span className="font-extrabold">{st.totalMad} DH</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={Boolean(historyModal)}
        onClose={() => setHistoryModal(null)}
        title={`Historique des prix — ${historyModal ? historyModal.translations[lang] || historyModal.translations.fr : ''}`}
      >
        {historyModal && (
          <div className="h-60 sm:h-64 min-w-0 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historyModal.history}>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="priceMad" stroke="#287A50" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Modal>
    </div>
  );
};
