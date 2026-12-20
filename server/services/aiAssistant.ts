import db from '../db.js';
import {checkRecipeSafety, type SafetyProfile} from './foodSafety.js';
import {ingredientKey} from './units.js';

export interface AiChatInput {
  userId:string; message:string; language:string; history:Array<{role:string;content:string}>;
}
type Ingredient={name_fr:string;name_en?:string;name_ar?:string;quantity:number;unit:string};
type Recipe={id:string;meal_type:string;cuisine:string;is_vegetarian:number;allergens:string;ingredients_json:string;translations_json:string;price_per_serving_mad:number;prep_time_min:number;cook_time_min:number};
type Inventory={name:string;quantity:number;unit:string;expiration_date:string|null};

const normalize=(s:string)=>ingredientKey(s).replace(/[\u064B-\u065F]/g,'').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632));
const has=(s:string,words:string[])=>words.some(w=>(' '+s+' ').includes(' '+normalize(w)+' '));

const words={
  plan:['plan','planning','menu','semaine','weekly','week','جدول','أسبوع','اسبوع','خطط'],
  expiry:['expire','expirent','expires','expired','expiration','expiring','périmé','périmés','périment','péremption','gaspillage','waste','صلاحية','تنتهي','هدر'],
  prices:['prix','price','prices','cheap','supermarché','supermarket','promotion','promo','سعر','أسعار','اسعار','متجر'],
  budget:['budget','dépenses','dépensé','dépense','économiser','economiser','money','spending','save','ميزانية','مصروف','توفير'],
  shopping:['courses','course','liste','acheter','shopping','grocery','buy','تسوق','قائمة'],
  // "tout" alone is too broad (e.g. "toutes les recettes") — only explicit overview wording.
  summary:['bilan','résumé','resume','données','donnees','summary','overview','global','ملخص','شامل'],
  recipe:['recette','recettes','repas','cuisiner','cuisine','recipe','recipes','cook','meal','meals','breakfast','lunch','dinner','وصفة','وصفات','طبخ','وجبة','فطور','غداء','عشاء'],
  stock:['stock','inventaire','frigo','inventory','fridge','pantry','مخزون','ثلاجة'],
  food:['alimentaire','nourriture','nutrition','food','ingredient','ingrédients','ingrédient','ingredients','diet','allergie','allergy','غذاء','غذائي','مكونات','حساسية'],
  nutrition:['calorie','calories','protéine','protéines','proteine','proteines','glucide','glucides','lipide','lipides','vitamine','vitamines','apport','سعرات','بروتين','بروتينات','فيتامينات','سعر حراري'],
  substitute:['remplacer','remplace','remplacez','remplacement','substitut','substitute','alternative','alternatives','instead','استبدال','استبدل','بديل'],
  greeting:['bonjour','salut','coucou','hello','hi','hey','مرحبا','السلام','صباح'],
  thanks:['merci','thanks','thank','شكرا'],
  help:['aide','help','comment ça marche','comment ca marche','que peux-tu','peux-tu','capacités','capacites','مساعدة','ماذا تستطيع'],
};

export function classifyFoodIntent(message:string):string {
  const q=normalize(message);
  const wordCount=q.trim().split(/\s+/).filter(Boolean).length;
  const otherTopics=[...words.recipe,...words.budget,...words.prices,...words.summary,...words.plan,...words.expiry,...words.shopping];
  if(wordCount<=5 && has(q,words.greeting) && !has(q,otherTopics)) return 'greeting';
  if(wordCount<=5 && has(q,words.thanks)) return 'thanks';
  if(has(q,words.budget)) return 'budget';
  if(has(q,words.summary)) return 'summary';
  if(has(q,words.shopping)) return 'shopping';
  if(has(q,words.expiry)) return 'expiry';
  if(has(q,words.plan) && (has(q,words.recipe)||has(q,['semaine','weekly','week','أسبوع','اسبوع','خطط','menu','planning']))) return 'plan';
  if(has(q,words.prices)) return 'prices';
  if(has(q,words.recipe)) return 'recipe';
  if(has(q,words.stock)) return 'stock';
  if(has(q,words.substitute)) return 'substitute';
  if(has(q,words.nutrition)) return 'nutrition';
  if(has(q,words.food)) return 'food';
  if(has(q,words.help)) return 'help';
  return 'unknown';
}

const SUBSTITUTES:Array<{key:string;fr:string;en:string;ar:string}>=[
  {key:'lait',fr:'lait végétal (avoine, amande)',en:'plant milk (oat, almond)',ar:'حليب نباتي (شوفان، لوز)'},
  {key:'beurre',fr:'huile d’olive ou huile de colza',en:'olive or canola oil',ar:'زيت الزيتون أو زيت الكانولا'},
  {key:'poulet',fr:'tofu, tempeh ou dinde',en:'tofu, tempeh or turkey',ar:'توفو أو tempeh أو ديك رومي'},
  {key:'boeuf',fr:'lentilles ou champignons',en:'lentils or mushrooms',ar:'عدس أو فطر'},
  {key:'riz',fr:'quinoa, bulgour ou pâtes complètes',en:'quinoa, bulgur or wholewheat pasta',ar:'كينوا أو بلغور أو معكرونة كاملة'},
  {key:'pates',fr:'riz complet, quinoa ou courgettes spiralées',en:'brown rice, quinoa or spiralised courgette',ar:'أرز كامل أو كينوا أو كوسا'},
  {key:'oeufs',fr:'tofu brouillé ou banane écrasée pour les gâteaux',en:'scrambled tofu or mashed banana in baking',ar:'توفو مبشور أو موز مهروس'},
  {key:'fromage',fr:'fromage végétal ou yaourt nature',en:'plant cheese or plain yoghurt',ar:'جبن نباتي أو زبادي'},
  {key:'thon',fr:'haricots blancs ou tofu fumé',en:'white beans or smoked tofu',ar:'فاصولياء بيضاء أو توفو مدخن'},
  {key:'pain',fr:'galette de maïs ou pain complet',en:'corn tortilla or wholegrain bread',ar:'خبز ذرة أو خبز كامل'},
  {key:'farine',fr:'farine complète, d’amidon ou de riz',en:'wholewheat, corn or rice flour',ar:'دقيق كامل أو ذرة أو أرز'},
  {key:'sucre',fr:'dates, miel ou stevia',en:'dates, honey or stevia',ar:'تمر أو عسل أو ستيفيا'},
  {key:'huile',fr:'huile d’olive ou de colza',en:'olive or canola oil',ar:'زيت الزيتون أو الكانولا'},
  {key:'tomate',fr:'poivron rouge ou concentré de tomate',en:'red pepper or tomato paste',ar:'فلفل أحمر أو معجون طماطم'},
  {key:'oignon',fr:'échalote, poireau ou oignon vert',en:'shallot, leek or spring onion',ar:'كراث أو بصل أخضر'},
];

export async function generateAiReply(input:AiChatInput):Promise<{reply:string;mode:'live_llm'|'demo'}> {
  const lang=['fr','en','ar'].includes(input.language)?input.language:'fr';
  const tr=(fr:string,en:string,ar:string)=>lang==='ar'?ar:lang==='en'?en:fr;
  const demo=(reply:string)=>({reply,mode:'demo' as const});
  let message=input.message.trim(), intent=classifyFoodIntent(message);
  const seed=[...message].reduce((a,c)=>(a*31+c.charCodeAt(0))%100000,7)+input.history.length;
  const variant=(fr:string[],en:string[],ar:string[])=>tr(fr[seed%fr.length],en[seed%en.length],ar[seed%ar.length]);
  const follow=/^(et|donc|encore|pourquoi|oui|and|then|why|more|yes|وماذا|نعم|لماذا)( |$)/i.test(normalize(message));
  if(intent==='unknown' && follow) {
    const prev=[...input.history].reverse().find(h=>h.role==='user' && classifyFoodIntent(h.content)!=='unknown');
    if(prev){intent=classifyFoodIntent(prev.content);message=prev.content+' '+message;}
  }
  const q=normalize(message);
  const userRow=db.prepare('SELECT first_name, subscription_plan FROM users WHERE id=?').get(input.userId) as {first_name?:string;subscription_plan?:string}|undefined;
  // Premium is the only plan allowed to cross-reference data from the whole app.
  const isPremium=userRow?.subscription_plan==='premium';
  const firstName=userRow?.first_name||'';
  const prefs=db.prepare('SELECT * FROM user_preferences WHERE user_id=?').get(input.userId) as Record<string,any>|undefined;
  const safety:SafetyProfile={allergies:JSON.parse(prefs?.allergies||'[]'),excludedFoods:JSON.parse(prefs?.excluded_foods||'[]'),dietaryPreference:prefs?.dietary_preference||'balanced'};
  const cuisines:string[]=JSON.parse(prefs?.preferred_cuisines||'[]');
  const inventory=db.prepare('SELECT name,quantity,unit,expiration_date FROM inventory_items WHERE user_id=? AND quantity>0').all(input.userId) as Inventory[];
  const now=new Date(), today=now.toISOString().slice(0,10), soon=new Date(now.getTime()+3*86400000).toISOString().slice(0,10);
  const spent=(db.prepare('SELECT COALESCE(SUM(amount_mad),0) AS total FROM expenses WHERE user_id=? AND expense_date LIKE ?').get(input.userId,today.slice(0,7)+'%') as {total:number}).total;
  const budget=Number(prefs?.monthly_budget_mad||0);
  const sourceRecipes=db.prepare('SELECT * FROM recipes WHERE is_published=1').all() as Recipe[];
  const recipes=sourceRecipes.flatMap(r=>{
    try {
      const ingredients=JSON.parse(r.ingredients_json) as Ingredient[];
      if(!checkRecipeSafety({isVegetarian:!!r.is_vegetarian,allergens:JSON.parse(r.allergens||'[]'),ingredients},safety).safe) return [];
      const translations=JSON.parse(r.translations_json) as Record<string,{title:string}>;
      const title=translations[lang]?.title||translations.fr?.title;
      if(!title || !ingredients.length) return [];
      const matching=ingredients.filter(i=>[i.name_fr,i.name_en,i.name_ar].some(n=>n && (' '+q+' ').includes(' '+normalize(n)+' '))).length;
      const stock=ingredients.filter(i=>inventory.some(s=>s.expiration_date && s.expiration_date<today?false:[i.name_fr,i.name_en,i.name_ar].some(n=>n && normalize(n)===normalize(s.name)))).length;
      const time=r.prep_time_min+r.cook_time_min;
      const score=matching*12+stock*3+(cuisines.includes(r.cuisine)?4:0)-(time>Number(prefs?.max_cooking_time_min||45)?4:0)-r.price_per_serving_mad*0.15;
      return [{...r,title,ingredients,matching,stock,time,score}];
    } catch {return [];}
  }).sort((a,b)=>b.score-a.score || a.price_per_serving_mad-b.price_per_serving_mad);
  const mentioned=new Set<string>();
  for(const r of sourceRecipes) {
    try {for(const i of JSON.parse(r.ingredients_json) as Ingredient[])
      if([i.name_fr,i.name_en,i.name_ar].some(n=>n && normalize(n).length>2 && (' '+q+' ').includes(' '+normalize(n)+' '))) mentioned.add(normalize(i.name_fr));
    } catch {/* Ignore malformed catalog entries. */}
  }
  if(intent==='unknown' && mentioned.size && has(q,['avec','have','with','j ai','عندي','لدي'])) intent='recipe';

  /** Aggregates data from every app module. Only used for the paid Premium tier. */
  const appContext=()=>{
    const activePlan=db.prepare('SELECT id,target_budget_mad FROM meal_plans WHERE user_id=? AND is_active=1 ORDER BY created_at DESC LIMIT 1').get(input.userId) as {id:string;target_budget_mad:number}|undefined;
    const planStats=activePlan
      ? db.prepare('SELECT COUNT(*) c, COALESCE(SUM(estimated_cost_mad),0) cost FROM planned_meals WHERE meal_plan_id=?').get(activePlan.id) as {c:number;cost:number}
      : {c:0,cost:0};
    const shop=db.prepare(`SELECT COUNT(*) c, COALESCE(SUM(sli.to_buy_quantity*sli.estimated_unit_price_mad),0) total
      FROM shopping_list_items sli JOIN shopping_lists sl ON sl.id=sli.shopping_list_id
      WHERE sl.user_id=? AND sl.status='active' AND sli.is_purchased=0`).get(input.userId) as {c:number;total:number};
    const expiring=inventory.filter(i=>i.expiration_date && i.expiration_date>=today && i.expiration_date<=soon);
    const expired=inventory.filter(i=>i.expiration_date && i.expiration_date<today);
    const promoRows=db.prepare(`SELECT pr.discount_percent,pr.discounted_price_mad,mp.translations_json,s.name store
      FROM promotions pr JOIN market_products mp ON mp.id=pr.product_id JOIN supermarkets s ON s.id=pr.supermarket_id
      WHERE pr.is_active=1 AND pr.valid_until>=date('now') ORDER BY pr.discount_percent DESC LIMIT 5`).all() as Array<{discount_percent:number;discounted_price_mad:number;translations_json:string;store:string}>;
    const topPromos=promoRows.map(p=>{
      let name=tr('produit','product','منتج');
      try {const t=JSON.parse(p.translations_json) as Record<string,string>;name=t[lang]||t.fr||name;} catch {/* keep fallback */}
      return `${name} (${p.store}, -${p.discount_percent}%, ${p.discounted_price_mad} DH)`;
    });
    const favCount=(db.prepare('SELECT COUNT(*) c FROM recipe_favorites WHERE user_id=?').get(input.userId) as {c:number}).c;
    return {
      monthlyBudget:budget, weeklyBudget:Number(prefs?.weekly_budget_mad||0), spent, remaining:budget-spent,
      inventoryCount:inventory.length, expiringCount:expiring.length, expiredCount:expired.length, expiring,
      plannedCount:planStats.c, plannedCost:planStats.cost, planBudget:activePlan?.target_budget_mad||budget,
      shoppingCount:shop.c, shoppingTotal:shop.total,
      promoCount:topPromos.length, topPromos, favoritesCount:favCount, recipesCount:recipes.length,
    };
  };
  const upsell=()=>tr(
    '\nAnalyse croisée (budget + planning + courses + promos) disponible avec Foodly Premium (19 DH/mois).',
    '\nCross-app analysis (budget + planner + shopping + promos) is available with Foodly Premium (19 MAD/month).',
    '\nالتحليل الشامل (الميزانية + التخطيط + التسوق + العروض) متاح في بريميوم (19 درهم/شهر).'
  );

  /** Live model for open food/nutrition questions, with tier-aware context and no invented prices. */
  const llmReply=async(topic:string):Promise<string|null>=>{
    if(!process.env.OPENAI_API_KEY && !process.env.GEMINI_API_KEY) return null;
    const context=isPremium
      ? (()=>{const x=appContext();return ` App data (premium): monthly budget ${x.monthlyBudget} MAD, spent ${x.spent.toFixed(2)}, remaining ${x.remaining.toFixed(2)}, ${x.inventoryCount} pantry items (${x.expiringCount} expiring soon), ${x.plannedCount} planned meals, ${x.shoppingCount} shopping items (~${x.shoppingTotal.toFixed(2)} MAD), ${x.promoCount} active promos.`;})()
      : ' Free plan: no cross-app analytics. Give general food guidance only.';
    const prompt=`You are Foodly, a concise culinary and budget coach. Answer in ${lang}.${context} Dietary restrictions: ${JSON.stringify(safety)}. Topic: ${topic}. Do not invent prices or recommend unsafe ingredients. User question: ${message}`;
    try {
      const open=!!process.env.OPENAI_API_KEY;
      const response=await fetch(open?'https://api.openai.com/v1/chat/completions':
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key='+process.env.GEMINI_API_KEY,{
        method:'POST',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json',...(open?{Authorization:'Bearer '+process.env.OPENAI_API_KEY}:{})},
        body:JSON.stringify(open?{model:process.env.OPENAI_MODEL||'gpt-4o-mini',messages:[{role:'user',content:prompt}]}:{contents:[{role:'user',parts:[{text:prompt}]}]})
      });
      if(response.ok){const data=await response.json() as any;const text=open?data.choices?.[0]?.message?.content:data.candidates?.[0]?.content?.parts?.[0]?.text;
        if(typeof text==='string' && text.trim()) return text.trim();}
    } catch {/* The local contextual engine remains available. */}
    return null;
  };

  if(intent==='greeting') {
    return demo(variant(
      [`Bonjour ${firstName} ! Je peux vous proposer une recette, un menu, comparer des prix ou vérifier votre budget. Que choisissez-vous ?`,
       `Salut ${firstName} ! Dites-moi ce que vous avez en tête : recettes, planning, courses ou économies ?`,
       `Hello ${firstName} ! Parlez-moi de vos courses, de votre budget ou d’une envie de cuisiner.`],
      [`Hello ${firstName}! I can suggest a recipe, plan your week, compare prices or check your budget. What sounds good?`,
       `Hi ${firstName}! Tell me what's on your mind: recipes, meal plan, shopping or saving money?`,
       `Hey ${firstName}! Ask me about a dish, your pantry, or your weekly budget.`],
      [`مرحبا ${firstName}! يمكنني اقتراح وصفة أو جدول وجبات أو مقارنة الأسعار أو مراجعة ميزانيتك. ماذا تختار؟`,
       `أهلا ${firstName}! أخبرني عما تريد: وصفات، تخطيط، تسوق أو توفير؟`,
       `صباح الخير ${firstName}! اسألني عن طبق أو مخزونك أو ميزانيتك.`]
    ));
  }
  if(intent==='thanks') {
    return demo(variant(
      ['Avec plaisir ! Si vous voulez, je peux aussi vous proposer une recette avec ce que vous avez déjà.',
       'Je vous en prie ! Une autre question sur vos courses ou votre budget ?',
       'Toujours là pour aider — dites-moi ce que vous voulez cuisiner ensuite.'],
      ['You’re welcome! I can also suggest a recipe using what you already have.',
       'Happy to help! Anything else about shopping or your budget?',
       'Anytime — tell me what you’d like to cook next.'],
      ['العفو! يمكنني أيضاً اقتراح وصفة بالمكونات المتوفرة لديك.',
       ' يسعدني المساعدة! هل لديك سؤال آخر عن التسوق أو الميزانية؟',
       'أنا هنا دائماً — أخبرني ماذا تريد أن تطبخ.']
    ));
  }
  if(intent==='help') {
    const capabilities=isPremium
      ? tr('recettes personnalisées, planning 7 jours, analyse du stock et des dates limites, liste de courses, prix et promos, bilan complet budget + planning + courses',
          'personalised recipes, 7-day plan, pantry & expiry analysis, shopping list, prices & promos, full budget + planner + shopping overview',
          'وصفات مخصصة، خطة 7 أيام، مخزون وصلاحية، قائمة تسوق، أسعار وعروض، ملخص شامل')
      : tr('recettes, planning simple, prix, budget et stock (analyse croisée en Premium)',
          'recipes, simple planning, prices, budget and pantry (cross-app analysis in Premium)',
          'وصفات، تخطيط بسيط، أسعار، ميزانية ومخزون (تحليل شامل في بريميوم)');
    return demo(variant(
      [`Je peux vous aider avec : ${capabilities}. Essayez : « propose un menu à 200 DH » ou « compare les prix du lait ».`,
       `Voici mes possibilités : ${capabilities}. Posez-moi une question précise et je réponds avec vos données.`,
       `Je suis votre coach Foodly : ${capabilities}. Par exemple : « quels produits expirent bientôt ? ».`],
      [`I can help with: ${capabilities}. Try "plan a week for 200 MAD" or "compare milk prices".`,
       `My capabilities: ${capabilities}. Ask a precise question and I'll use your data.`,
       `I'm your Foodly coach: ${capabilities}. For example: "which items expire soon?".`],
      [`يمكنني مساعدتك في: ${capabilities}. جرّب: «اقترح جدولاً بـ 200 درهم» أو «قارن أسعار الحليب».`,
       `قدراتي: ${capabilities}. اسأل سؤالاً محدداً وسأجيب ببياناتك.`,
       `أنا مدربك في Foodly: ${capabilities}. مثلاً: «ما المنتجات القريبة من الانتهاء؟».`]
    )+ (isPremium?'':upsell()));
  }

  if(follow && /^(pourquoi|why|لماذا)( |$)/i.test(normalize(input.message))) {
    const last=[...input.history].reverse().find(h=>h.role==='assistant');
    const selected=recipes.find(r=>last?.content.includes(r.title));
    if(selected) return demo(tr(
      `${selected.title} coûte environ ${selected.price_per_serving_mad} DH par portion, prend ${selected.time} min et correspond à ${selected.stock} ingrédient(s) de votre stock. Les restrictions enregistrées ont été contrôlées.`,
      `${selected.title} costs about ${selected.price_per_serving_mad} MAD per serving, takes ${selected.time} min and matches ${selected.stock} pantry ingredients. Your recorded restrictions were checked.`,
      `تكلفة ${selected.title} حوالي ${selected.price_per_serving_mad} درهم للحصة، والوقت ${selected.time} دقيقة. تتوافق مع ${selected.stock} من مكونات المخزون.`));
  }
  if(intent==='expiry') {
    const items=inventory.filter(i=>i.expiration_date && i.expiration_date>=today && i.expiration_date<=soon);
    const expired=inventory.filter(i=>i.expiration_date && i.expiration_date<today);
    const list=items.map(i=>`${i.name} (${i.quantity} ${i.unit}, ${i.expiration_date})`).join('\n');
    let reply=variant(
      ['À consommer bientôt','Produits à utiliser en priorité','Ces produits approchent de leur date limite'],
      ['Use soon','Items to prioritise','These expire in the next few days'],
      ['يُستهلك قريباً','منتجات للاستخدام أولاً','تنتهي صلاحيتها قريباً']
    )+'\n'+(list||tr('Aucun produit dans les 3 prochains jours.','No items expiring in the next 3 days.','لا توجد منتجات تنتهي خلال 3 أيام.'))+
      (expired.length?'\n'+tr('Dates dépassées','Past expiry dates','تواريخ منتهية')+' : '+expired.map(i=>i.name).join(', '):'');
    if(isPremium) {
      const names=[...items,...expired].map(i=>i.name);
      const ideas=recipes.filter(r=>r.ingredients.some(i=>names.some(n=>normalize(n)===normalize(i.name_fr)))).slice(0,3).map(r=>r.title);
      if(ideas.length) reply+='\n'+tr('Idées anti-gaspi','Waste-saving ideas','أفكار لتجنب الهدر')+' : '+ideas.join(', ');
      reply+='\n'+tr(`Votre planning compte ${appContext().plannedCount} repas ; utilisez ces produits en priorité.`,
        `Your plan has ${appContext().plannedCount} meals; use these items first.`,
        `خطتك تحتوي ${appContext().plannedCount} وجبة؛ استخدم هذه المنتجات أولاً.`);
    } else reply+=upsell();
    return demo(reply);
  }
  if(intent==='stock') {
    const base=inventory.length?inventory.map(i=>`${i.name} · ${i.quantity} ${i.unit}`).join('\n'):tr('Votre inventaire est vide.','Your inventory is empty.','مخزونك فارغ.');
    if(!isPremium) return demo(base+upsell());
    const x=appContext();
    return demo(base+'\n'+tr(
      `[Premium] ${x.expiringCount} produits à consommer sous 3 jours, ${x.expiredCount} périmés. ${x.recipesCount} recettes compatibles avec vos restrictions, dont certaines utilisent votre stock et votre planning (${x.plannedCount} repas).`,
      `[Premium] ${x.expiringCount} items to use within 3 days, ${x.expiredCount} expired. ${x.recipesCount} recipes match your restrictions and some use your pantry and your ${x.plannedCount} planned meals.`,
      `[بريميوم] ${x.expiringCount} منتجات للاستهلاك خلال 3 أيام، ${x.expiredCount} منتهية. ${x.recipesCount} وصفة متوافقة، بعضها يستخدم مخزونك وخطتك (${x.plannedCount} وجبة).`
    ));
  }
  if(intent==='shopping') {
    if(!isPremium) {
      return demo(tr(
        'L’analyse intelligente de votre liste de courses et des promotions est réservée à l’offre Premium (19 DH/mois). Vous pouvez néanmoins gérer votre liste dans l’onglet Courses.',
        'Smart shopping list & promotion analysis is a Premium feature (19 MAD/month). You can still manage your list in the Shopping tab.',
        'التحليل الذكي لقائمة التسوق والعروض متاح في باقة بريميوم (19 درهم/شهر). يمكنك إدارة قائمتك من تبويب التسوق.'
      ));
    }
    const items=db.prepare(`
      SELECT sli.name, sli.to_buy_quantity, sli.unit, sli.estimated_unit_price_mad
      FROM shopping_list_items sli
      JOIN shopping_lists sl ON sl.id=sli.shopping_list_id
      WHERE sl.user_id=? AND sl.status='active' AND sli.is_purchased=0
    `).all(input.userId) as Array<{name:string;to_buy_quantity:number;unit:string;estimated_unit_price_mad:number}>;
    if(!items.length) return demo(tr('Votre liste de courses active est vide. Générez-la depuis le Planificateur !','Your active shopping list is empty. Generate it from the Meal Planner!','قائمة التسوق النشطة فارغة. يمكنك توليدها من مخطط الوجبات!'));
    const estTotal=items.reduce((s,i)=>s+i.to_buy_quantity*i.estimated_unit_price_mad,0);
    const lines=items.slice(0,8).map(i=>`• ${i.name} : ${i.to_buy_quantity} ${i.unit}`).join('\n');
    const x=appContext();
    return demo(tr(
      `[Assistant Premium] Votre liste de courses (${items.length} articles, ~${estTotal.toFixed(2)} DH) :\n${lines}\nBudget restant : ${x.remaining.toFixed(2)} DH. ${x.topPromos.length?'Promos à considérer : '+x.topPromos.slice(0,3).join(', '):'Aucune promo active pour le moment.'}`,
      `[Premium Assistant] Your active shopping list (${items.length} items, ~${estTotal.toFixed(2)} MAD):\n${lines}\nBudget left: ${x.remaining.toFixed(2)} MAD. ${x.topPromos.length?'Promos to consider: '+x.topPromos.slice(0,3).join(', '):'No active promos right now.'}`,
      `[مساعد بريميوم] قائمة التسوق النشطة (${items.length} منتجات، ~${estTotal.toFixed(2)} درهم):\n${lines}\nالمتبقي: ${x.remaining.toFixed(2)} درهم. ${x.topPromos.length?'عروض: '+x.topPromos.slice(0,3).join(', '):'لا توجد عروض حالياً.'}`
    ));
  }
  if(intent==='summary') {
    if(!isPremium) {
      return demo(tr(
        `Aperçu rapide (Gratuit) : Budget restant ${(budget-spent).toFixed(2)} DH, ${inventory.length} produits en stock. Passez à Premium (19 DH/mois) pour le bilan complet connecté au planning, courses et promotions.`,
        `Quick snapshot (Free): ${(budget-spent).toFixed(2)} MAD budget left, ${inventory.length} pantry items. Upgrade to Premium (19 MAD/mo) for full cross-app intelligence.`,
        `ملخص سريع (مجاني): المتبقي ${(budget-spent).toFixed(2)} درهم، ${inventory.length} منتجات في المخزون. قم بالترقية لبريميوم لتحليل شامل.`
      ));
    }
    const x=appContext();
    return demo(tr(
      `[Assistant Premium — Vue complète ${today}]\n• Budget : ${x.spent.toFixed(2)} / ${x.monthlyBudget} DH (reste ${x.remaining.toFixed(2)} DH ; hebdo ${x.weeklyBudget} DH)\n• Inventaire : ${x.inventoryCount} produits (${x.expiringCount} à consommer, ${x.expiredCount} périmés)\n• Planning : ${x.plannedCount} repas, ~${x.plannedCost.toFixed(2)} DH (cible ${x.planBudget} DH)\n• Courses : ${x.shoppingCount} articles, ~${x.shoppingTotal.toFixed(2)} DH\n• Favoris : ${x.favoritesCount} recettes • ${x.recipesCount} recettes compatibles\n• Promos : ${x.topPromos.length?x.topPromos.join(' | '):tr('aucune','none','لا توجد')}`,
      `[Premium Assistant — Full App Overview ${today}]\n• Budget: ${x.spent.toFixed(2)} / ${x.monthlyBudget} MAD (${x.remaining.toFixed(2)} MAD left; weekly ${x.weeklyBudget})\n• Inventory: ${x.inventoryCount} items (${x.expiringCount} to use soon, ${x.expiredCount} expired)\n• Meal Plan: ${x.plannedCount} meals, ~${x.plannedCost.toFixed(2)} MAD (target ${x.planBudget})\n• Shopping List: ${x.shoppingCount} items, ~${x.shoppingTotal.toFixed(2)} MAD\n• Favorites: ${x.favoritesCount} recipes • ${x.recipesCount} compatible recipes\n• Promos: ${x.topPromos.length?x.topPromos.join(' | '):'none'}`,
      `[مساعد بريميوم — ملخص شامل ${today}]\n• الميزانية: ${x.spent.toFixed(2)} / ${x.monthlyBudget} درهم (المتبقي ${x.remaining.toFixed(2)})\n• المخزون: ${x.inventoryCount} منتجات (${x.expiringCount} قريبة الانتهاء، ${x.expiredCount} منتهية)\n• التخطيط: ${x.plannedCount} وجبة، ~${x.plannedCost.toFixed(2)} درهم\n• التسوق: ${x.shoppingCount} منتجات، ~${x.shoppingTotal.toFixed(2)} درهم\n• المفضلة: ${x.favoritesCount} وصفات • ${x.recipesCount} وصفة متوافقة\n• العروض: ${x.topPromos.length?x.topPromos.join(' | '):'لا توجد'}`
    ));
  }
  if(intent==='budget') {
    if(!isPremium) {
      return demo(variant(
        [`Budget mensuel : ${budget} DH. Dépensé : ${spent.toFixed(2)} DH. Solde : ${(budget-spent).toFixed(2)} DH.`,
         `Il vous reste ${(budget-spent).toFixed(2)} DH sur ${budget} DH ce mois-ci.`,
         `Suivi gratuit : ${spent.toFixed(2)} DH dépensés, ${(budget-spent).toFixed(2)} DH disponibles.`],
        [`Monthly budget: ${budget} MAD. Spent: ${spent.toFixed(2)} MAD. Balance: ${(budget-spent).toFixed(2)} MAD.`,
         `You have ${(budget-spent).toFixed(2)} MAD left out of ${budget} MAD this month.`,
         `Free tracking: ${spent.toFixed(2)} MAD spent, ${(budget-spent).toFixed(2)} MAD available.`],
        [`الميزانية الشهرية: ${budget} درهم. المصروف: ${spent.toFixed(2)}. المتبقي: ${(budget-spent).toFixed(2)}.`,
         `تبقى لديك ${(budget-spent).toFixed(2)} درهم من أصل ${budget} درهم هذا الشهر.`,
         `متابعة مجانية: ${spent.toFixed(2)} درهم مصروف، ${(budget-spent).toFixed(2)} درهم متاح.`]
      )+upsell());
    }
    const x=appContext();
    return demo(tr(
      `Budget mensuel : ${x.monthlyBudget} DH (hebdo ${x.weeklyBudget} DH). Dépensé : ${x.spent.toFixed(2)} DH. Solde : ${x.remaining.toFixed(2)} DH.\nPlanning : ${x.plannedCount} repas (~${x.plannedCost.toFixed(2)} DH sur cible ${x.planBudget} DH). Courses : ${x.shoppingCount} articles (~${x.shoppingTotal.toFixed(2)} DH). ${x.remaining>=x.shoppingTotal?tr('Votre solde couvre le panier.','Your balance covers the basket.','رصيدك يغطي السلة.'):tr('Le panier dépasse votre solde.','The basket exceeds your balance.','السلة تتجاوز رصيدك.')}`,
      `Monthly budget: ${x.monthlyBudget} MAD (weekly ${x.weeklyBudget}). Spent: ${x.spent.toFixed(2)} MAD. Balance: ${x.remaining.toFixed(2)} MAD.\nMeal plan: ${x.plannedCount} meals (~${x.plannedCost.toFixed(2)} MAD of ${x.planBudget} target). Shopping: ${x.shoppingCount} items (~${x.shoppingTotal.toFixed(2)} MAD). ${x.remaining>=x.shoppingTotal?'Your balance covers the basket.':'The basket exceeds your balance.'}`,
      `الميزانية الشهرية: ${x.monthlyBudget} درهم (الأسبوعية ${x.weeklyBudget}). المصروف: ${x.spent.toFixed(2)}. المتبقي: ${x.remaining.toFixed(2)}.\nالتخطيط: ${x.plannedCount} وجبة (~${x.plannedCost.toFixed(2)} درهم). التسوق: ${x.shoppingCount} منتجات (~${x.shoppingTotal.toFixed(2)} درهم).`
    ));
  }
  if(intent==='prices') {
    const products=db.prepare('SELECT id,translations_json FROM market_products').all() as Array<{id:string;translations_json:string}>;
    const found=products.find(p=>Object.values(JSON.parse(p.translations_json) as Record<string,string>).some(n=>n && (' '+q+' ').includes(' '+normalize(n)+' ')));
    if(!found) return demo(tr('Quel produit souhaitez-vous comparer ?','Which product should I compare?','أي منتج تريد مقارنة أسعاره؟'));
    const prices=db.prepare(`SELECT s.name,p.regular_price_mad,p.promo_price_mad,p.reliability_status,p.source_label
      FROM product_prices p JOIN supermarkets s ON s.id=p.supermarket_id WHERE p.product_id=? AND p.reliability_status<>'unavailable'
      ORDER BY COALESCE(p.promo_price_mad,p.regular_price_mad)`).all(found.id) as Array<{name:string;regular_price_mad:number;promo_price_mad:number|null;reliability_status:string;source_label:string}>;
    const base=prices.length?prices.map(p=>`${p.name} · ${p.promo_price_mad??p.regular_price_mad} DH · ${p.reliability_status==='verified'?tr('vérifié','verified','موثق'):tr('estimé','estimated','تقديري')} · ${p.source_label}`).join('\n'):tr('Aucun prix disponible.','No prices available.','لا تتوفر أسعار.');
    if(!isPremium) return demo(base+upsell());
    const promos=db.prepare(`SELECT pr.discount_percent,pr.discounted_price_mad,s.name store FROM promotions pr
      JOIN supermarkets s ON s.id=pr.supermarket_id WHERE pr.product_id=? AND pr.is_active=1 AND pr.valid_until>=date('now')
      ORDER BY pr.discount_percent DESC`).all(found.id) as Array<{discount_percent:number;discounted_price_mad:number;store:string}>;
    const x=appContext();
    return demo(base+
      (promos.length?'\n'+tr('Promos actives','Active promos','عروض نشطة')+' : '+promos.map(p=>`${p.store} -${p.discount_percent}% (${p.discounted_price_mad} DH)`).join(', '):'')+
      '\n'+tr(`Solde : ${x.remaining.toFixed(2)} DH. Panier estimé : ${x.shoppingTotal.toFixed(2)} DH (${x.shoppingCount} articles).`,
        `Balance: ${x.remaining.toFixed(2)} MAD. Estimated basket: ${x.shoppingTotal.toFixed(2)} MAD (${x.shoppingCount} items).`,
        `الرصيد: ${x.remaining.toFixed(2)} درهم. السلة المقدرة: ${x.shoppingTotal.toFixed(2)} درهم.`));
  }
  const amount=normalize(message).match(/(\d+)\s*(dh|mad|درهم)/);
  const limit=amount?Number(amount[1]):null;
  if(intent==='plan') {
    const people=Math.max(1,Number(prefs?.household_size||1));
    const slots=['breakfast','lunch','dinner']; const chosen:Array<{title:string;cost:number}>=[];
    const counts=new Map<string,number>();
    for(let day=0;day<7;day++) for(const slot of slots) {
      const options=recipes.filter(r=>r.meal_type===slot).sort((a,b)=>
        (a.price_per_serving_mad*people+(counts.get(a.id)||0)*4-a.score*.1)-
        (b.price_per_serving_mad*people+(counts.get(b.id)||0)*4-b.score*.1));
      if(!options.length) continue;
      const r=options[0];counts.set(r.id,(counts.get(r.id)||0)+1);chosen.push({title:r.title,cost:r.price_per_serving_mad*people});
    }
    if(chosen.length!==21) return demo(tr('Pas assez de recettes compatibles pour proposer une semaine complète.','There are not enough compatible recipes for a full week.','لا توجد وصفات متوافقة كافية لأسبوع كامل.'));
    const total=chosen.reduce((s,r)=>s+r.cost,0);
    const lines=Array.from({length:7},(_,d)=>`${tr('Jour','Day','اليوم')} ${d+1} : `+chosen.slice(d*3,d*3+3).map(r=>r.title).join(' / '));
    let reply=variant(
      ['Voici une proposition de menu sur 7 jours','Menu suggéré pour votre semaine','Une semaine de repas pensée pour vous'],
      ['Here is a suggested 7-day menu','Your proposed weekly meal plan','A week of meals picked for you'],
      ['إليك اقتراح جدول وجبات لـ 7 أيام','جدول مقترح لأسبوعك','أسبوع من الوجبات مختار لك']
    )+'\n'+lines.join('\n')+'\n'+tr('Total estimé','Estimated total','المجموع التقديري')+` : ${total.toFixed(2)} DH`+
      (limit!==null && total>limit?'\n'+tr('Le total dépasse le budget demandé.','The total exceeds your requested budget.','المجموع يتجاوز الميزانية المطلوبة.'):'')+
      '\n'+tr('Proposition uniquement, aucun planning modifié.','Preview only; your plan was not changed.','اقتراح فقط، لم يتم تعديل الجدول.');
    if(isPremium) {
      const x=appContext();
      reply+='\n'+tr(`[Premium] Panier : ${x.shoppingTotal.toFixed(2)} DH pour ${x.shoppingCount} articles ; ${x.expiringCount} produits à utiliser en priorité ; ${x.weeklyBudget} DH hebdomadaires.`,
        `[Premium] Basket: ${x.shoppingTotal.toFixed(2)} MAD for ${x.shoppingCount} items; ${x.expiringCount} items to use first; ${x.weeklyBudget} MAD weekly budget.`,
        `[بريميوم] السلة: ${x.shoppingTotal.toFixed(2)} درهم لـ ${x.shoppingCount} منتجات؛ ${x.expiringCount} منتجات للاستخدام أولاً.`);
    } else reply+=upsell();
    return demo(reply);
  }
  if(intent==='recipe') {
    const pool=recipes.filter(r=>(limit===null||r.price_per_serving_mad<=limit) &&
      (!mentioned.size || r.ingredients.some(i=>mentioned.has(normalize(i.name_fr)))));
    if(!pool.length) return demo(tr('Aucune recette compatible avec ces contraintes.','No compatible recipes within these constraints.','لا توجد وصفات متوافقة مع هذه القيود.'));
    return demo(pool.slice(0,3).map(r=>{
      const base=`${r.title} · ${r.price_per_serving_mad} DH/${tr('portion','serving','حصة')} · ${r.time} min\n`+
        r.ingredients.map(i=>`${lang==='ar'?i.name_ar||i.name_fr:lang==='en'?i.name_en||i.name_fr:i.name_fr}: ${i.quantity} ${i.unit}`).join(', ');
      if(!isPremium) return base;
      return base+'\n'+tr(`[Premium] ${r.stock}/${r.ingredients.length} ingrédients déjà en stock, ${cuisines.includes(r.cuisine)?'cuisine préférée':'nouvelle cuisine'}, planning actif : ${appContext().plannedCount} repas.`,
        `[Premium] ${r.stock}/${r.ingredients.length} ingredients already in your pantry, ${cuisines.includes(r.cuisine)?'preferred cuisine':'new cuisine'}, active plan: ${appContext().plannedCount} meals.`,
        `[بريميوم] ${r.stock}/${r.ingredients.length} مكونات متوفرة، الخطة تحتوي ${appContext().plannedCount} وجبة.`);
    }).join('\n\n'));
  }
  if(intent==='substitute') {
    const live=await llmReply('ingredient substitution');
    if(live) return {reply:live,mode:'live_llm'};
    const target=Array.from(mentioned)[0];
    const match=target?SUBSTITUTES.find(s=>normalize(s.key)===target||normalize(s.key).includes(target)||target.includes(normalize(s.key))):undefined;
    if(!match) return demo(tr(
      'Dites-moi quel ingrédient vous souhaitez remplacer (lait, beurre, poulet, riz, œufs...) et je proposerai une alternative compatible avec vos restrictions.',
      'Tell me which ingredient you want to replace (milk, butter, chicken, rice, eggs...) and I will suggest a safe alternative.',
      'أخبرني بالمكون الذي تريد استبداله (حليب، زبدة، دجاج، أرز، بيض...) وسأقترح بديلاً مناسباً.'
    ));
    const alt=tr(match.fr,match.en,match.ar);
    const ideas=recipes.filter(r=>!r.ingredients.some(i=>normalize(i.name_fr)===target)).slice(0,2).map(r=>r.title);
    return demo(variant(
      [`Vous pouvez remplacer cet ingrédient par : ${alt}.`,`Une bonne alternative : ${alt}.`,`Essayez plutôt : ${alt}.`],
      [`You can replace it with: ${alt}.`,`A good alternative: ${alt}.`,`Try this instead: ${alt}.`],
      [`يمكنك استبداله بـ: ${alt}.`,`بديل جيد: ${alt}.`,`جرّب بدلاً منه: ${alt}.`]
    )+(ideas.length?'\n'+tr('Recettes compatibles','Compatible recipes','وصفات مناسبة')+' : '+ideas.join(', '):'')+(isPremium?'':upsell()));
  }
  if(intent==='nutrition' || intent==='food') {
    const live=await llmReply(intent==='nutrition'?'nutrition guidance':'general food guidance');
    if(live) return {reply:live,mode:'live_llm'};
    const ideas=recipes.slice(0,2).map(r=>`${r.title} (${r.price_per_serving_mad} DH/${tr('portion','serving','حصة')})`);
    return demo(variant(
      ['Pour une alimentation équilibrée, variez légumes, céréales complètes et protéines, et gardez un œil sur votre budget.',
       'Privilégiez des repas simples avec des ingrédients que vous avez déjà : cela limite le gaspillage et les dépenses.',
       'Sans données nutritionnelles officielles dans l’application, je peux vous orienter vers des recettes équilibrées et sûres.'],
      ['For a balanced diet, vary vegetables, whole grains and proteins while watching your budget.',
       'Simple meals using ingredients you already have reduce waste and spending.',
       'Without official nutrition data in the app, I can point you to balanced, safe recipes.'],
      ['لنظام غذائي متوازن، نوعوا الخضروات والحبوب الكاملة والبروتينات مع مراقبة الميزانية.',
       'الوجبات البسيطة بمكونات متوفرة لديك تقلل الهدر والمصاريف.',
       'بدون بيانات تغذية رسمية في التطبيق، يمكنني إرشادك إلى وصفات متوازنة وآمنة.']
    )+(ideas.length?'\n'+tr('À essayer','Try these','جرّب هذه')+' : '+ideas.join(', '):'')+(isPremium?'':upsell()));
  }
  if(intent==='unknown') {
    const live=await llmReply('general food, cooking or budget question');
    if(live) return {reply:live,mode:'live_llm'};
    const x=appContext();
    const facts=isPremium
      ? [`${x.remaining.toFixed(2)} DH restants sur ${x.monthlyBudget} DH`,`${x.inventoryCount} produits en stock (${x.expiringCount} à consommer sous 3 jours)`,`${x.plannedCount} repas planifiés`,`${x.shoppingCount} articles en courses (~${x.shoppingTotal.toFixed(2)} DH)`,`${x.topPromos.length} promotions actives`]
      : [`${(budget-spent).toFixed(2)} DH restants sur ${budget} DH`,`${inventory.length} produits en stock`,`${recipes.length} recettes compatibles avec votre profil`];
    const ideas=Array.from(mentioned).slice(0,2);
    const suggestion=ideas.length
      ? recipes.find(r=>r.ingredients.some(i=>ideas.includes(normalize(i.name_fr))))
      : recipes[seed%Math.max(1,Math.min(recipes.length,5))];
    let reply=variant(
      ['Je ne suis pas sûr d’avoir compris — voici ce que je peux faire avec vos données :',
       'Intéressant ! Permettez-moi de vous répondre avec les informations Foodly disponibles :',
       'Je suis votre coach Foodly. Voici un point sur votre situation :'],
      ['I may have missed the detail — here is what I can do with your data:',
       'Interesting! Let me answer using the Foodly information available:',
       'I am your Foodly coach. Here is a quick read on your situation:'],
      ['ربما لم أفهم التفاصيل — إليك ما يمكنني فعله ببياناتك:',
       'سأجيب باستخدام معلومات Foodly المتاحة:',
       'أنا مدرب Foodly. إليك لمحة سريعة عن وضعك:']
    )+'\n• '+facts[seed%facts.length]+'\n• '+facts[(seed+1)%facts.length];
    if(suggestion) reply+='\n'+tr('Idée du moment','Suggested idea','فكرة مقترحة')+' : '+suggestion.title;
    reply+='\n'+variant(
      ['Pouvez-vous préciser : une recette, votre budget, vos courses ou le prix d’un produit ?',
       'Dites-moi par exemple : « une recette avec ce que j’ai » ou « compare les prix du lait ».',
       'Que voulez-vous explorer : planning, anti-gaspi, promotions ou recettes ?'],
      ['Can you specify: a recipe, your budget, your shopping list or a product price?',
       'For example: "a recipe with what I have" or "compare milk prices".',
       'What would you like to explore: planning, anti-waste, promos or recipes?'],
      ['هل يمكنك التحديد: وصفة، ميزانيتك، مشترياتك أو سعر منتج؟',
       'مثلاً: «وصفة بمكوناتي» أو «قارن أسعار الحليب».',
       'ماذا تريد استكشاف: تخطيط، تجنب هدر، عروض أم وصفات؟']
    );
    if(!isPremium) reply+=upsell();
    return demo(reply);
  }
  if(isPremium) {
    const x=appContext();
    return demo(variant(
      [`Je suis connecté à toute l’application : budget (${x.remaining.toFixed(2)} DH restants), inventaire (${x.inventoryCount} produits), planning (${x.plannedCount} repas), courses (${x.shoppingCount} articles), promotions (${x.promoCount}). Posez-moi une question sur l’un de ces domaines.`,
       `Toutes vos données sont reliées : ${x.plannedCount} repas planifiés, ${x.shoppingCount} articles à acheter, ${x.promoCount} promos et ${x.remaining.toFixed(2)} DH disponibles. Sur quoi travaillez-vous ?`,
       `Assistant Premium connecté : budget, stock, planning, courses et promos sont à jour (${x.inventoryCount} produits, ${x.plannedCount} repas). Que voulez-vous vérifier ?`],
      [`I am connected to the whole app: budget (${x.remaining.toFixed(2)} MAD left), inventory (${x.inventoryCount} items), meal plan (${x.plannedCount} meals), shopping (${x.shoppingCount} items), promotions (${x.promoCount}). Ask me about any of these.`,
       `All your data is linked: ${x.plannedCount} planned meals, ${x.shoppingCount} items to buy, ${x.promoCount} promos and ${x.remaining.toFixed(2)} MAD available. What are you working on?`,
       `Premium assistant connected: budget, pantry, planner, shopping and promos are up to date (${x.inventoryCount} items, ${x.plannedCount} meals). What would you like to check?`],
      [`أنا متصل بكل التطبيق: الميزانية (${x.remaining.toFixed(2)} درهم)، المخزون (${x.inventoryCount} منتجات)، التخطيط (${x.plannedCount} وجبة)، التسوق (${x.shoppingCount} منتجات)، العروض (${x.promoCount}). اسألني عن أي من هذه المجالات.`,
       `جميع بياناتك مرتبطة: ${x.plannedCount} وجبة مخططة، ${x.shoppingCount} منتجات للشراء، ${x.promoCount} عروض و${x.remaining.toFixed(2)} درهم متاح. ماذا تريد؟`,
       `مساعد بريميوم متصل: الميزانية والمخزون والتخطيط والتسوق والعروض محدثة (${x.inventoryCount} منتجات، ${x.plannedCount} وجبة). ماذا تريد التحقق منه؟`]
    ));
  }
  return demo(variant(
    ['Je peux proposer des recettes, un menu, comparer les prix ou consulter votre budget et votre stock. Que souhaitez-vous ?',
     'Demandez-moi une recette, un menu de la semaine, le prix d’un produit ou un point sur votre budget.',
     'Recettes, planning, courses ou budget : dites-moi ce qui vous préoccupe et je vous réponds avec vos données.'],
    ['I can suggest recipes or a menu, compare prices, or check your budget and inventory. What would you like?',
     'Ask me for a recipe, a weekly menu, a product price or a budget check.',
     'Recipes, planning, shopping or budget: tell me what matters and I will answer with your data.'],
    ['يمكنني اقتراح وصفات أو جدول وجبات ومقارنة الأسعار ومراجعة الميزانية والمخزون. ماذا تريد؟',
     'اسألني عن وصفة أو جدول أسبوعي أو سعر منتج أو مراجعة ميزانيتك.',
     'وصفات، تخطيط، تسوق أو ميزانية: أخبرني بما يهمك وسأجيب ببياناتك.']
  ));
}
