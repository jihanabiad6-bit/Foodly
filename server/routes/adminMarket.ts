import { Router } from 'express';
import { z } from 'zod';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import db from '../db.js';
import { requireAdmin } from '../auth.js';
const router = Router();
router.use(requireAdmin);
const store = z.object({slug:z.string().regex(/^[a-z0-9_-]+$/), name:z.string().trim().min(1).max(120), websiteUrl:z.string().url().nullable().optional()});
const product = z.object({slug:z.string().regex(/^[a-z0-9_-]+$/), category:z.string().min(1), quantity:z.number().positive(), unit:z.enum(['kg','g','L','ml','unit','pack']), translations:z.object({fr:z.string().min(1),en:z.string().min(1),ar:z.string().min(1)})});
function audit(actor:string, action:string, table:string, id:string) {
  db.prepare('INSERT INTO audit_logs (id,actor_user_id,action,target_table,target_id) VALUES (?,?,?,?,?)').run(crypto.randomUUID(),actor,action,table,id);
}
router.get('/catalog', (_req,res) => res.json({stores:db.prepare('SELECT * FROM supermarkets ORDER BY name').all(), products:db.prepare('SELECT * FROM market_products ORDER BY slug').all()}));
router.post('/upload-image', (req,res) => {
  const { dataUrl } = req.body as { dataUrl?: string };
  if (!dataUrl || typeof dataUrl !== 'string') return res.status(400).json({ error: 'Image file is required' });
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) return res.status(400).json({ error: 'Unsupported image format. Use PNG, JPG, WEBP, or GIF.' });
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 8 * 1024 * 1024) return res.status(400).json({ error: 'Image exceeds 8 MB limit' });
  const uploadDir = path.resolve(process.cwd(), 'public', 'uploads', 'recipes');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(uploadDir, filename), buffer);
  return res.status(201).json({ imageUrl: `/uploads/recipes/${filename}` });
});
router.post('/stores', (req,res) => {
  const p=store.safeParse(req.body); if(!p.success) return res.status(400).json({error:'Invalid store'});
  if(db.prepare('SELECT id FROM supermarkets WHERE slug=?').get(p.data.slug)) return res.status(409).json({error:'Duplicate store'});
  const id=crypto.randomUUID(); db.prepare("INSERT INTO supermarkets (id,slug,name,website_url,connector_status) VALUES (?,?,?,?,'unavailable')").run(id,p.data.slug,p.data.name,p.data.websiteUrl??null);
  audit(req.user!.id,'create','supermarkets',id); return res.status(201).json({id});
});
router.patch('/stores/:id', (req,res) => {
  const p=store.safeParse(req.body); if(!p.success) return res.status(400).json({error:'Invalid store'});
  const r=db.prepare('UPDATE supermarkets SET slug=?,name=?,website_url=? WHERE id=?').run(p.data.slug,p.data.name,p.data.websiteUrl??null,String(req.params.id));
  if(!r.changes) return res.status(404).json({error:'Store not found'});
  audit(req.user!.id,'update','supermarkets',String(req.params.id)); return res.json({updated:true});
});
router.post('/products', (req,res) => {
  const p=product.safeParse(req.body); if(!p.success) return res.status(400).json({error:'Invalid product'});
  if(db.prepare('SELECT id FROM market_products WHERE slug=?').get(p.data.slug)) return res.status(409).json({error:'Duplicate product'});
  const id=crypto.randomUUID(); db.prepare('INSERT INTO market_products (id,slug,category_slug,package_quantity,package_unit,translations_json) VALUES (?,?,?,?,?,?)')
    .run(id,p.data.slug,p.data.category,p.data.quantity,p.data.unit,JSON.stringify(p.data.translations));
  audit(req.user!.id,'create','market_products',id); return res.status(201).json({id});
});
router.patch('/products/:id', (req,res) => {
  const p=product.safeParse(req.body); if(!p.success) return res.status(400).json({error:'Invalid product'});
  const r=db.prepare('UPDATE market_products SET slug=?,category_slug=?,package_quantity=?,package_unit=?,translations_json=? WHERE id=?')
    .run(p.data.slug,p.data.category,p.data.quantity,p.data.unit,JSON.stringify(p.data.translations),String(req.params.id));
  if(!r.changes) return res.status(404).json({error:'Product not found'});
  audit(req.user!.id,'update','market_products',String(req.params.id)); return res.json({updated:true});
});
router.post('/prices', (req,res) => {
  const p=z.object({productId:z.string(),storeId:z.string(),price:z.number().positive(),source:z.string().trim().min(3),sourceUrl:z.string().url().optional(),status:z.enum(['estimated','verified'])}).safeParse(req.body);
  if(!p.success || (p.data.status==='verified' && !p.data.sourceUrl)) return res.status(400).json({error:'Valid price and source required'});
  const d=p.data;
  if(!db.prepare('SELECT id FROM market_products WHERE id=?').get(d.productId) || !db.prepare('SELECT id FROM supermarkets WHERE id=?').get(d.storeId)) return res.status(404).json({error:'Store or product not found'});
  const existing=db.prepare('SELECT id FROM product_prices WHERE product_id=? AND supermarket_id=?').get(d.productId,d.storeId) as {id:string}|undefined;
  const id=existing?.id || crypto.randomUUID();
  db.prepare("INSERT INTO product_prices (id,product_id,supermarket_id,regular_price_mad,reliability_status,source_label,source_url) VALUES (?,?,?,?,?,?,?) ON CONFLICT(product_id,supermarket_id) DO UPDATE SET regular_price_mad=excluded.regular_price_mad,promo_price_mad=NULL,discount_percent=0,reliability_status=excluded.reliability_status,source_label=excluded.source_label,source_url=excluded.source_url,last_verified_at=datetime('now')")
    .run(id,d.productId,d.storeId,d.price,d.status,d.source,d.sourceUrl??null);
  db.prepare("INSERT INTO price_history (id,product_id,supermarket_id,observed_price_mad,reliability_status,recorded_at) VALUES (?,?,?,?,?,datetime('now'))")
    .run(crypto.randomUUID(),d.productId,d.storeId,d.price,d.status);
  audit(req.user!.id,'create','product_prices',id); return res.status(201).json({id});
});
export default router;
