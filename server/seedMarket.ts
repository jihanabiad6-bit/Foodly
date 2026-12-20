import crypto from 'node:crypto';
import db from './db.js';

export function seedMarketIfEmpty() {
  const extraSupermarkets = [
    { slug: 'marjane', name: 'Marjane', url: 'https://www.marjane.ma', color: '#0055A4', status: 'demo_feed' },
    { slug: 'carrefour', name: 'Carrefour Morocco', url: 'https://www.carrefourmaroc.ma', color: '#1B5E20', status: 'demo_feed' },
    { slug: 'bim', name: 'BIM Morocco', url: 'https://www.bim.ma', color: '#C62828', status: 'demo_feed' },
    { slug: 'aswak', name: 'Aswak Assalam', url: 'https://www.aswakassalam.com', color: '#E65100', status: 'demo_feed' },
    { slug: 'atacadao', name: 'Atacadao Morocco', url: 'https://www.atacadao.ma', color: '#F9A825', status: 'demo_feed' },
    { slug: 'carrefour_market', name: 'Carrefour Market', url: 'https://www.carrefourmaroc.ma', color: '#2E7D32', status: 'demo_feed' },
    { slug: 'labelvie', name: "Label'Vie", url: 'https://www.labelvie.ma', color: '#1565C0', status: 'demo_feed' },
    { slug: 'acima', name: 'Marjane Market (Acima)', url: 'https://www.marjane.ma', color: '#0277BD', status: 'demo_feed' },
    { slug: 'kazyon', name: 'Kazyon Market', url: 'https://www.kazyon.ma', color: '#D84315', status: 'demo_feed' },
  ];

  for (const s of extraSupermarkets) {
    db.prepare(
      'INSERT OR IGNORE INTO supermarkets (id, slug, name, website_url, logo_color, connector_status) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(crypto.randomUUID(), s.slug, s.name, s.url, s.color, s.status);
  }

  const countRow = db.prepare('SELECT COUNT(*) as c FROM market_products').get() as { c: number };
  if (countRow.c > 0) return;

  const supermarkets = extraSupermarkets.slice(0, 5);

  const insertSupermarket = db.prepare(
    'INSERT INTO supermarkets (id, slug, name, website_url, logo_color, connector_status) VALUES (?, ?, ?, ?, ?, ?)'
  );

  const smIds: Record<string, string> = {};
  for (const s of supermarkets) {
    const id = crypto.randomUUID();
    smIds[s.slug] = id;
    insertSupermarket.run(id, s.slug, s.name, s.url, s.color, s.status);
  }

  const products = [
    { slug: 'milk-1l', brand: 'Centrale Danone', cat: 'dairy', qty: 1, unit: 'L', fr: 'Lait UHT 1 L', en: 'UHT Milk 1 L', ar: 'حليب 1 لتر', base: 9.2, img: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=400&q=80' },
    { slug: 'eggs-12', brand: 'Ferme Maroc', cat: 'dairy', qty: 12, unit: 'unit', fr: 'Œufs frais (Boîte de 12)', en: 'Fresh Eggs (12 pack)', ar: 'بيض طازج (12 حبة)', base: 18.5, img: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=400&q=80' },
    { slug: 'chicken-breast-1kg', brand: 'Koutoubia', cat: 'meat_fish', qty: 1, unit: 'kg', fr: 'Blanc de poulet 1 kg', en: 'Chicken breast 1 kg', ar: 'صدر دجاج 1 كغ', base: 54.0, img: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=400&q=80' },
    { slug: 'tomatoes-1kg', brand: 'Local', cat: 'fruits_veg', qty: 1, unit: 'kg', fr: 'Tomates fraîches 1 kg', en: 'Fresh Tomatoes 1 kg', ar: 'طماطم طازجة 1 كغ', base: 6.5, img: 'https://images.unsplash.com/photo-1546470427-227c7369a9b9?auto=format&fit=crop&w=400&q=80' },
    { slug: 'potatoes-1kg', brand: 'Local', cat: 'fruits_veg', qty: 1, unit: 'kg', fr: 'Pommes de terre 1 kg', en: 'Potatoes 1 kg', ar: 'بطاطس 1 كغ', base: 5.8, img: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=400&q=80' },
    { slug: 'onions-1kg', brand: 'Local', cat: 'fruits_veg', qty: 1, unit: 'kg', fr: 'Oignons 1 kg', en: 'Onions 1 kg', ar: 'بصل 1 كغ', base: 5.2, img: 'https://images.unsplash.com/photo-1508747703725-719777637510?auto=format&fit=crop&w=400&q=80' },
    { slug: 'carrots-1kg', brand: 'Local', cat: 'fruits_veg', qty: 1, unit: 'kg', fr: 'Carottes 1 kg', en: 'Carrots 1 kg', ar: 'جزر 1 كغ', base: 6.0, img: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=400&q=80' },
    { slug: 'olive-oil-1l', brand: 'Oued Souss', cat: 'other', qty: 1, unit: 'L', fr: 'Huile d’olive vierge 1 L', en: 'Extra Virgin Olive Oil 1 L', ar: 'زيت زيتون بكر 1 لتر', base: 78.0, img: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=400&q=80' },
    { slug: 'rice-1kg', brand: 'Cigala', cat: 'cereals', qty: 1, unit: 'kg', fr: 'Riz long 1 kg', en: 'Long Grain Rice 1 kg', ar: 'أرز طويل الحبة 1 كغ', base: 16.5, img: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=400&q=80' },
    { slug: 'pasta-500g', brand: 'Dari', cat: 'pasta', qty: 500, unit: 'g', fr: 'Pâtes Dari 500 g', en: 'Dari Pasta 500 g', ar: 'معكرونة داري 500 غ', base: 8.5, img: 'https://images.unsplash.com/photo-1551462147-ff29053bfc14?auto=format&fit=crop&w=400&q=80' },
    { slug: 'couscous-1kg', brand: 'Dari', cat: 'cereals', qty: 1, unit: 'kg', fr: 'Semoule Couscous 1 kg', en: 'Couscous Semolina 1 kg', ar: 'سميد الكسكس 1 كغ', base: 15.0, img: 'https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&w=400&q=80' },
    { slug: 'lentils-1kg', brand: 'Alitkane', cat: 'cereals', qty: 1, unit: 'kg', fr: 'Lentilles 1 kg', en: 'Lentils 1 kg', ar: 'عدس 1 كغ', base: 19.0, img: 'https://images.unsplash.com/photo-1515543904379-3d757afe72e4?auto=format&fit=crop&w=400&q=80' },
    { slug: 'tuna-pack', brand: 'Isabel', cat: 'meat_fish', qty: 3, unit: 'pack', fr: 'Thon à l’huile (Pack de 3)', en: 'Canned Tuna (3-pack)', ar: 'تونة معلبة (3 علب)', base: 29.0, img: 'https://images.unsplash.com/photo-1534483509719-3feaee7c30da?auto=format&fit=crop&w=400&q=80' },
    { slug: 'cheese-200g', brand: 'Kiri / Président', cat: 'dairy', qty: 200, unit: 'g', fr: 'Fromage râpé 200 g', en: 'Grated Cheese 200 g', ar: 'جبن مبشور 200 غ', base: 24.0, img: 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?auto=format&fit=crop&w=400&q=80' },
    { slug: 'yogurt-pack', brand: 'Danone', cat: 'dairy', qty: 4, unit: 'pack', fr: 'Yaourt nature (Pack de 4)', en: 'Plain Yogurt (4-pack)', ar: 'زبادي طبيعي (4 علب)', base: 10.0, img: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=400&q=80' },
    { slug: 'flour-1kg', brand: 'Maimouna', cat: 'cereals', qty: 1, unit: 'kg', fr: 'Farine pâtissière 1 kg', en: 'All-Purpose Flour 1 kg', ar: 'دقيق ممتاز 1 كغ', base: 7.5, img: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=400&q=80' },
  ];

  const insertProd = db.prepare(
    'INSERT INTO market_products (id, slug, brand, category_slug, package_quantity, package_unit, image_url, translations_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const insertPrice = db.prepare(
    'INSERT INTO product_prices (id, product_id, supermarket_id, regular_price_mad, promo_price_mad, discount_percent, normalized_unit_price_mad, reliability_status, source_label, source_url, valid_until) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const insertHistory = db.prepare(
    'INSERT INTO price_history (id, product_id, supermarket_id, observed_price_mad, was_promo, reliability_status, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const insertPromo = db.prepare(
    'INSERT INTO promotions (id, product_id, supermarket_id, original_price_mad, discounted_price_mad, discount_percent, valid_from, valid_until, source_label, reliability_status, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)'
  );

  const multipliers: Record<string, number> = {
    marjane: 1.03,
    carrefour: 0.97,
    bim: 0.99,
    aswak: 1.02,
    atacadao: 0.94,
  };

  const today = new Date();
  const validFrom = new Date(today.getTime() - 2 * 86400_000).toISOString().slice(0, 10);
  const validUntil = new Date(today.getTime() + 10 * 86400_000).toISOString().slice(0, 10);

  products.forEach((p, idx) => {
    const pid = crypto.randomUUID();
    insertProd.run(
      pid,
      p.slug,
      p.brand,
      p.cat,
      p.qty,
      p.unit,
      p.img,
      JSON.stringify({ fr: p.fr, en: p.en, ar: p.ar })
    );

    Object.entries(smIds).forEach(([smSlug, smId], smIdx) => {
      // Make one price unavailable on a couple items to demonstrate honest "Unavailable" status
      const isUnavailable = idx % 7 === 4 && smSlug === 'atacadao';
      const regular = Number((p.base * (multipliers[smSlug] || 1)).toFixed(2));
      const hasPromo = !isUnavailable && (idx + smIdx) % 5 === 0;
      const discountPct = hasPromo ? 15 + ((idx + smIdx) % 3) * 5 : 0;
      const promoPrice = hasPromo ? Number((regular * (1 - discountPct / 100)).toFixed(2)) : null;
      const effective = promoPrice ?? regular;
      const normalized = Number((effective / p.qty).toFixed(4));
      const reliability: 'verified' | 'estimated' | 'unavailable' = isUnavailable ? 'unavailable' : 'estimated';
      const sourceLabel = reliability === 'unavailable' ? 'Non disponible' : `Estimation Foodly (${smSlug.toUpperCase()})`;

      insertPrice.run(
        crypto.randomUUID(),
        pid,
        smId,
        regular,
        promoPrice,
        discountPct,
        normalized,
        reliability,
        sourceLabel,
        supermarkets.find((s) => s.slug === smSlug)?.url || null,
        hasPromo ? validUntil : null
      );

      // Historical observations (last 4 weeks)
      for (let w = 4; w >= 0; w--) {
        const dt = new Date(today.getTime() - w * 7 * 86400_000).toISOString();
        const drift = w === 0 ? effective : Number((regular * (0.97 + ((w + idx) % 4) * 0.02)).toFixed(2));
        insertHistory.run(crypto.randomUUID(), pid, smId, drift, w === 0 && hasPromo ? 1 : 0, reliability, dt);
      }

      if (hasPromo && promoPrice !== null) {
        insertPromo.run(
          crypto.randomUUID(),
          pid,
          smId,
          regular,
          promoPrice,
          discountPct,
          validFrom,
          validUntil,
          sourceLabel,
          reliability
        );
      }
    });
  });
}
