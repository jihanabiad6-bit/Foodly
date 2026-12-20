import {Router} from 'express';
import crypto from 'node:crypto';
import {z} from 'zod';
import db from '../db.js';
import {requireAdmin} from '../auth.js';
import {searchRecipePhotos} from '../services/recipePhotoSearch.js';
type Row = Record<string, any>;
const router=Router();
router.use(requireAdmin);
router.get('/recipe-photos/search',async(req,res)=>{
  const q=String(req.query.q||'').trim();
  if(q.length<3 || q.length>120) return res.status(400).json({error:'Enter 3 to 120 characters'});
  try { return res.json({photos:await searchRecipePhotos(q)}); }
  catch { return res.status(503).json({error:'Photo search is temporarily unavailable'}); }
});
function audit(actor:string,action:string,table:string,id:string) {
  db.prepare('INSERT INTO audit_logs (id,actor_user_id,action,target_table,target_id) VALUES (?,?,?,?,?)')
    .run(crypto.randomUUID(),actor,action,table,id);
}
router.get('/users', (req,res)=>{
  const search=String(req.query.search||'').slice(0,100);
  const users=db.prepare(`SELECT id,email,first_name,last_name,role,situation,subscription_plan,is_active,email_verified,created_at,
      city,phone,university_or_school,field_of_study,company,professional_sector,avatar_id
    FROM users WHERE email LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR email = ? ORDER BY created_at DESC LIMIT 200`)
    .all('%'+search+'%','%'+search+'%','%'+search+'%',search);
  res.json({users});
});

router.get('/users/:id/details', (req,res)=>{
  const id = String(req.params.id);
  const user = db.prepare(`SELECT id,email,first_name,last_name,role,situation,subscription_plan,is_active,email_verified,created_at,
    city,phone,university_or_school,field_of_study,academic_level,study_year,company,professional_sector,professional_activity,avatar_id,avatar_url
    FROM users WHERE id=?`).get(id) as Row|undefined;
  if(!user) return res.status(404).json({error:'User not found'});
  const prefs = db.prepare('SELECT * FROM user_preferences WHERE user_id=?').get(id) as Row|undefined;
  const plans = db.prepare(`SELECT p.id,p.title,p.week_start_date,p.is_active,COUNT(m.id) AS meal_count,COALESCE(SUM(m.estimated_cost_mad),0) AS estimated_total
    FROM meal_plans p LEFT JOIN planned_meals m ON m.meal_plan_id=p.id WHERE p.user_id=? GROUP BY p.id ORDER BY p.created_at DESC LIMIT 20`).all(id);
  const notifications = db.prepare('SELECT id,type,title,message,is_read,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 30').all(id);
  const auth = {
    hasPassword: Boolean((db.prepare('SELECT password_hash FROM users WHERE id=?').get(id) as any)?.password_hash),
    securityQuestion: (db.prepare('SELECT security_question FROM users WHERE id=?').get(id) as any)?.security_question || null,
  };
  res.json({user,prefs,plans,notifications,auth});
});
router.patch('/users/:id', (req,res)=>{
  const p=z.object({isActive:z.boolean()}).safeParse(req.body);
  if(!p.success) return res.status(400).json({error:'Invalid status'});
  if(req.params.id===req.user!.id && !p.data.isActive) return res.status(400).json({error:'Cannot deactivate your own account'});
  const r=db.prepare('UPDATE users SET is_active=? WHERE id=?').run(Number(p.data.isActive),String(req.params.id));
  if(!r.changes) return res.status(404).json({error:'User not found'});
  audit(req.user!.id,'update_status','users',String(req.params.id)); res.json({updated:true});
});
router.get('/recipes', (_req,res)=>res.json({recipes:db.prepare('SELECT id,slug,cuisine,country_of_origin,meal_type,is_published,translations_json,ingredients_json,steps_json,allergens,servings,estimated_price_mad,image_url,image_credit_json,is_vegetarian FROM recipes ORDER BY created_at DESC').all()}));
router.patch('/recipes/:id', (req,res)=>{
  const p=z.object({translations:z.record(z.string(),z.object({title:z.string().min(1),description:z.string().optional()})).optional(),
    ingredients:z.array(z.object({name_fr:z.string().min(1),name_en:z.string().optional(),name_ar:z.string().optional(),quantity:z.number().positive(),unit:z.string().min(1),category_slug:z.string().optional()})).optional(),
    steps:z.record(z.string(),z.array(z.string())).optional(),allergens:z.array(z.string()).optional(),
    published:z.boolean().optional(),vegetarian:z.boolean().optional(),mealType:z.enum(['breakfast','lunch','dinner','snack','dessert']).optional(),
    imageUrl:z.string().min(1).refine(u=>u.startsWith('https://') || u.startsWith('/uploads/')).optional(),
    imageCredit:z.object({source:z.string().url(),author:z.string().min(1),license:z.string().min(1),licenseUrl:z.string().url().optional()}).optional()}).safeParse(req.body);
  if(!p.success) return res.status(400).json({error:'Invalid recipe'});
  const d=p.data, id=String(req.params.id);
  if(d.imageUrl && d.imageUrl.startsWith('https://') && !d.imageCredit) return res.status(400).json({error:'Image attribution required for external images'});
  if(d.published) {
    const existing=db.prepare('SELECT ingredients_json,steps_json FROM recipes WHERE id=?').get(id) as {ingredients_json:string;steps_json:string}|undefined;
    if(!existing) return res.status(404).json({error:'Recipe not found'});
    const ingredients=d.ingredients??JSON.parse(existing.ingredients_json);
    const steps=d.steps??JSON.parse(existing.steps_json);
    if(!ingredients.length || !Object.values(steps).some(v=>Array.isArray(v)&&v.length))
      return res.status(400).json({error:'Ingredients and preparation steps are required before publishing'});
  }
  const r=db.prepare('UPDATE recipes SET translations_json=COALESCE(?,translations_json),ingredients_json=COALESCE(?,ingredients_json),steps_json=COALESCE(?,steps_json),allergens=COALESCE(?,allergens),is_published=COALESCE(?,is_published),is_vegetarian=COALESCE(?,is_vegetarian),meal_type=COALESCE(?,meal_type) WHERE id=?')
    .run(d.translations?JSON.stringify(d.translations):null,d.ingredients?JSON.stringify(d.ingredients):null,d.steps?JSON.stringify(d.steps):null,d.allergens?JSON.stringify(d.allergens):null,d.published===undefined?null:Number(d.published),d.vegetarian===undefined?null:Number(d.vegetarian),d.mealType??null,id);
  if(!r.changes) return res.status(404).json({error:'Recipe not found'});
  if(d.imageUrl) {
    const credit = d.imageCredit ? JSON.stringify(d.imageCredit) : (d.imageUrl.startsWith('/uploads/') ? null : undefined);
    if (credit === undefined) db.prepare('UPDATE recipes SET image_url=? WHERE id=?').run(d.imageUrl,id);
    else db.prepare('UPDATE recipes SET image_url=?,image_credit_json=? WHERE id=?').run(d.imageUrl,credit,id);
  }
  audit(req.user!.id,'update','recipes',id); res.json({updated:true});
});
// Administrative access is limited to these explicitly listed fields.
const resources:Record<string,{table:string;fields:Record<string,z.ZodTypeAny>;deletable:boolean}>={
  inventory:{table:'inventory_items',fields:{name:z.string().min(1),quantity:z.number().nonnegative(),unit:z.string().min(1),expiration_date:z.string().nullable()},deletable:true},
  expenses:{table:'expenses',fields:{title:z.string().min(1),amount_mad:z.number().positive(),expense_date:z.string().min(1),category_slug:z.string().min(1)},deletable:false},
  shopping:{table:'shopping_list_items',fields:{name:z.string().min(1),to_buy_quantity:z.number().nonnegative(),is_purchased:z.number().int().min(0).max(1)},deletable:true},
  notifications:{table:'notifications',fields:{title:z.string().min(1),message:z.string().min(1),is_read:z.number().int().min(0).max(1)},deletable:true}
};
router.get('/records/:resource',(req,res)=>{
  const cfg=resources[String(req.params.resource)]; if(!cfg) return res.status(404).json({error:'Unknown resource'});
  const offset=Math.max(0,Math.floor(Number(req.query.offset)||0));
  return res.json({records:db.prepare('SELECT * FROM '+cfg.table+' ORDER BY rowid DESC LIMIT 100 OFFSET ?').all(offset),fields:Object.keys(cfg.fields),deletable:cfg.deletable});
});
router.patch('/records/:resource/:id',(req,res)=>{
  const cfg=resources[String(req.params.resource)]; if(!cfg) return res.status(404).json({error:'Unknown resource'});
  const parsed=z.object(cfg.fields).partial().strict().safeParse(req.body);
  if(!parsed.success || !Object.keys(parsed.data).length) return res.status(400).json({error:'Invalid fields'});
  const entries=Object.entries(parsed.data);
  const r=db.prepare('UPDATE '+cfg.table+' SET '+entries.map(([k])=>k+'=?').join(',')+' WHERE id=?')
    .run(...entries.map(([,v])=>v as string|number|null),String(req.params.id));
  if(!r.changes) return res.status(404).json({error:'Record not found'});
  audit(req.user!.id,'update',cfg.table,String(req.params.id)); return res.json({updated:true});
});
router.delete('/records/:resource/:id',(req,res)=>{
  const cfg=resources[String(req.params.resource)]; if(!cfg || !cfg.deletable) return res.status(403).json({error:'Deletion unavailable'});
  const r=db.prepare('DELETE FROM '+cfg.table+' WHERE id=?').run(String(req.params.id));
  if(!r.changes) return res.status(404).json({error:'Record not found'});
  audit(req.user!.id,'delete',cfg.table,String(req.params.id)); return res.json({deleted:true});
});
router.get('/plans', (_req,res)=>res.json({plans:db.prepare(`SELECT p.id,p.title,p.week_start_date,p.is_active,u.first_name,u.last_name,
  COUNT(m.id) AS meal_count,COALESCE(SUM(m.estimated_cost_mad),0) AS estimated_total
  FROM meal_plans p JOIN users u ON u.id=p.user_id LEFT JOIN planned_meals m ON m.meal_plan_id=p.id
  GROUP BY p.id ORDER BY p.created_at DESC LIMIT 200`).all()}));
router.patch('/plans/:id', (req,res)=>{
  const p=z.object({active:z.boolean()}).safeParse(req.body);
  if(!p.success) return res.status(400).json({error:'Invalid status'});
  const plan=db.prepare('SELECT user_id FROM meal_plans WHERE id=?').get(String(req.params.id)) as {user_id:string}|undefined;
  if(!plan) return res.status(404).json({error:'Plan not found'});
  if(p.data.active) db.prepare('UPDATE meal_plans SET is_active=0 WHERE user_id=?').run(plan.user_id);
  const r=db.prepare('UPDATE meal_plans SET is_active=? WHERE id=?').run(Number(p.data.active),String(req.params.id));
  if(!r.changes) return res.status(404).json({error:'Plan not found'});
  audit(req.user!.id,'update_status','meal_plans',String(req.params.id)); res.json({updated:true});
});
router.get('/plans/:id/meals', (req,res)=>{
  const meals=db.prepare('SELECT m.id,m.day_of_week,m.meal_slot,m.servings,r.translations_json FROM planned_meals m LEFT JOIN recipes r ON r.id=m.recipe_id WHERE m.meal_plan_id=? ORDER BY m.day_of_week,m.meal_slot')
    .all(String(req.params.id));
  res.json({meals});
});
router.patch('/plans/:id/meals/:mealId', (req,res)=>{
  const p=z.object({day:z.number().int().min(1).max(7)}).safeParse(req.body);
  if(!p.success) return res.status(400).json({error:'Invalid day'});
  const r=db.prepare('UPDATE planned_meals SET day_of_week=? WHERE id=? AND meal_plan_id=?').run(p.data.day,String(req.params.mealId),String(req.params.id));
  if(!r.changes) return res.status(404).json({error:'Meal not found'});
  audit(req.user!.id,'move_meal','planned_meals',String(req.params.mealId)); res.json({updated:true});
});
export default router;
