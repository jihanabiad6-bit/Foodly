import crypto from 'node:crypto';
import fs from 'node:fs';
import db from './db.js';

export interface SeedIngredient {
  name_fr: string;
  name_en: string;
  name_ar: string;
  quantity: number;
  unit: string;
  category_slug: string;
}

export interface SeedRecipe {
  slug: string;
  cuisine: string;
  country_of_origin: string;
  image_url: string;
  prep_time_min: number;
  cook_time_min: number;
  servings: number;
  difficulty: 'easy' | 'medium' | 'hard';
  estimated_price_mad: number;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'dessert';
  is_vegetarian: boolean;
  allergens: string[];
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  title_fr: string;
  title_en: string;
  title_ar: string;
  desc_fr: string;
  desc_en: string;
  desc_ar: string;
  ingredients: SeedIngredient[];
  steps_fr: string[];
  steps_en: string[];
  steps_ar: string[];
}

const CUISINE_IMAGES: Record<string, string[]> = {
  moroccan: [
    'https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1511690656952-34342bb7c2f2?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80',
  ],
  korean: [
    'https://images.unsplash.com/photo-1553163147-622ab57be1c7?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1590301157890-4810ed352733?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1580651315530-69c8e0026377?auto=format&fit=crop&w=900&q=80',
  ],
  italian: [
    'https://images.unsplash.com/photo-1621996346565-e3d646d55a07?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1476124369491-e7addf5db371?auto=format&fit=crop&w=900&q=80',
  ],
  japanese: [
    'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=900&q=80',
  ],
  mediterranean: [
    'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
  ],
  french: [
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=900&q=80',
  ],
  mexican: [
    'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=900&q=80',
  ],
  indian: [
    'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80',
  ],
  turkish: [
    'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=900&q=80',
  ],
  chinese: [
    'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=900&q=80',
  ],
  american: [
    'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80',
  ],
};

const ING = {
  chicken: { name_fr: 'Blanc de poulet', name_en: 'Chicken breast', name_ar: 'صدر دجاج', category_slug: 'meat_fish' },
  eggs: { name_fr: 'Œufs', name_en: 'Eggs', name_ar: 'بيض', category_slug: 'dairy' },
  tomatoes: { name_fr: 'Tomates', name_en: 'Tomatoes', name_ar: 'طماطم', category_slug: 'fruits_veg' },
  potatoes: { name_fr: 'Pommes de terre', name_en: 'Potatoes', name_ar: 'بطاطس', category_slug: 'fruits_veg' },
  onions: { name_fr: 'Oignons', name_en: 'Onions', name_ar: 'بصل', category_slug: 'fruits_veg' },
  garlic: { name_fr: 'Ail', name_en: 'Garlic', name_ar: 'ثوم', category_slug: 'fruits_veg' },
  carrots: { name_fr: 'Carottes', name_en: 'Carrots', name_ar: 'جزر', category_slug: 'fruits_veg' },
  zucchini: { name_fr: 'Courgettes', name_en: 'Zucchini', name_ar: 'قرع أخضر', category_slug: 'fruits_veg' },
  oliveOil: { name_fr: 'Huile d’olive', name_en: 'Olive oil', name_ar: 'زيت الزيتون', category_slug: 'other' },
  rice: { name_fr: 'Riz', name_en: 'Rice', name_ar: 'أرز', category_slug: 'cereals' },
  pasta: { name_fr: 'Pâtes', name_en: 'Pasta', name_ar: 'معكرونة', category_slug: 'pasta' },
  lentils: { name_fr: 'Lentilles', name_en: 'Lentils', name_ar: 'عدس', category_slug: 'cereals' },
  chickpeas: { name_fr: 'Pois chiches', name_en: 'Chickpeas', name_ar: 'حمص', category_slug: 'cereals' },
  milk: { name_fr: 'Lait', name_en: 'Milk', name_ar: 'حليب', category_slug: 'dairy' },
  cheese: { name_fr: 'Fromage râpé', name_en: 'Grated cheese', name_ar: 'جبن مبشور', category_slug: 'dairy' },
  bread: { name_fr: 'Pain', name_en: 'Bread', name_ar: 'خبز', category_slug: 'cereals' },
  tuna: { name_fr: 'Thon en conserve', name_en: 'Canned tuna', name_ar: 'تونة معلبة', category_slug: 'meat_fish' },
  semolina: { name_fr: 'Semoule de couscous', name_en: 'Couscous semolina', name_ar: 'سميد الكسكس', category_slug: 'cereals' },
  eggplant: { name_fr: 'Aubergines', name_en: 'Eggplant', name_ar: 'باذنجان', category_slug: 'fruits_veg' },
  peppers: { name_fr: 'Poivrons', name_en: 'Bell peppers', name_ar: 'فلفل حلو', category_slug: 'fruits_veg' },
  spinach: { name_fr: 'Épinards', name_en: 'Spinach', name_ar: 'سبانخ', category_slug: 'fruits_veg' },
  noodles: { name_fr: 'Nouilles', name_en: 'Noodles', name_ar: 'نودلز', category_slug: 'pasta' },
  soySauce: { name_fr: 'Sauce soja', name_en: 'Soy sauce', name_ar: 'صلصة الصويا', category_slug: 'other' },
  flour: { name_fr: 'Farine', name_en: 'Flour', name_ar: 'دقيق', category_slug: 'cereals' },
  yogurt: { name_fr: 'Yaourt nature', name_en: 'Plain yogurt', name_ar: 'زبادي طبيعي', category_slug: 'dairy' },
  beef: { name_fr: 'Viande hachée', name_en: 'Ground beef', name_ar: 'لحم مفروم', category_slug: 'meat_fish' },
};

function makeIng(key: keyof typeof ING, quantity: number, unit: string): SeedIngredient {
  return { ...ING[key], quantity, unit };
}

const CORE_RECIPES: SeedRecipe[] = [
  {
    slug: 'couscous-royal-marocain',
    cuisine: 'moroccan',
    country_of_origin: 'Morocco',
    image_url: CUISINE_IMAGES.moroccan[0],
    prep_time_min: 25,
    cook_time_min: 45,
    servings: 4,
    difficulty: 'medium',
    estimated_price_mad: 48,
    meal_type: 'lunch',
    is_vegetarian: false,
    allergens: ['gluten'],
    calories_kcal: 540,
    protein_g: 28,
    carbs_g: 68,
    fat_g: 16,
    title_fr: 'Couscous Marocain au Poulet & 7 Légumes',
    title_en: 'Moroccan Chicken & 7-Vegetable Couscous',
    title_ar: 'كسكس مغربي بالدجاج وسبع خضار',
    desc_fr: 'Grand classique marocain économique et généreux, idéal pour un déjeuner équilibré.',
    desc_en: 'Classic generous Moroccan couscous with tender chicken, chickpeas, and seasonal vegetables.',
    desc_ar: 'طبق الكسكس المغربي التقليدي بالدجاج والحمص والخضار الموسمية.',
    ingredients: [
      makeIng('semolina', 500, 'g'),
      makeIng('chicken', 400, 'g'),
      makeIng('carrots', 3, 'unit'),
      makeIng('zucchini', 2, 'unit'),
      makeIng('chickpeas', 150, 'g'),
      makeIng('onions', 2, 'unit'),
      makeIng('tomatoes', 2, 'unit'),
      makeIng('oliveOil', 30, 'ml'),
    ],
    steps_fr: [
      'Faire revenir les oignons et le poulet avec les épices marocaines et l’huile d’olive.',
      'Ajouter les tomates râpées, les pois chiches et couvrir d’eau pour cuire le bouillon.',
      'Cuire la semoule à la vapeur en trois passages en l’aérant avec un peu d’eau et d’huile.',
      'Ajouter carottes et courgettes dans le bouillon jusqu’à tendreté, puis dresser.',
    ],
    steps_en: [
      'Sauté onions and chicken with Moroccan spices and olive oil.',
      'Add grated tomatoes, chickpeas, and water to simmer the broth.',
      'Steam the couscous semolina three times, fluffing with water between passes.',
      'Simmer carrots and zucchini in the broth until tender and serve.',
    ],
    steps_ar: [
      'يُشوح البصل والدجاج مع التوابل المغربية وزيت الزيتون.',
      'تُضاف الطماطم المبشورة والحمص والماء لطهي المرق.',
      'يُبخر السميد على البخار ثلاث مرات مع التقليب بالماء.',
      'تُضاف الجزر والقرع حتى تنضج الخضار ويُقدم ساخناً.',
    ],
  },
  {
    slug: 'tajine-poulet-citron-olives',
    cuisine: 'moroccan',
    country_of_origin: 'Morocco',
    image_url: CUISINE_IMAGES.moroccan[1],
    prep_time_min: 15,
    cook_time_min: 40,
    servings: 3,
    difficulty: 'easy',
    estimated_price_mad: 36,
    meal_type: 'lunch',
    is_vegetarian: false,
    allergens: [],
    calories_kcal: 430,
    protein_g: 32,
    carbs_g: 18,
    fat_g: 24,
    title_fr: 'Tajine de Poulet aux Pommes de Terre & Citron',
    title_en: 'Moroccan Chicken, Potato & Preserved Lemon Tagine',
    title_ar: 'طاجين الدجاج بالبطاطس والحامض المصير',
    desc_fr: 'Un tajine savoureux et accessible pour les étudiants, parfumé au curcuma et gingembre.',
    desc_en: 'Budget-friendly Moroccan tagine simmered with turmeric, ginger, potatoes, and olives.',
    desc_ar: 'طاجين مغربي اقتصادي ولذيذ بالدجاج والبطاطس والزيتون.',
    ingredients: [
      makeIng('chicken', 350, 'g'),
      makeIng('potatoes', 3, 'unit'),
      makeIng('onions', 1, 'unit'),
      makeIng('garlic', 2, 'unit'),
      makeIng('oliveOil', 30, 'ml'),
    ],
    steps_fr: [
      'Mélanger poulet, ail, oignon émincé, curcuma, gingembre et huile d’olive.',
      'Disposer les rondelles de pommes de terre et arroser d’un demi-verre d’eau.',
      'Laisser mijoter à feu doux 35-40 minutes avec citron confit et olives.',
    ],
    steps_en: [
      'Coat chicken with garlic, sliced onion, turmeric, ginger, and olive oil.',
      'Layer potato slices and add half a glass of water.',
      'Simmer gently for 35-40 minutes with preserved lemon and olives.',
    ],
    steps_ar: [
      'يُتبل الدجاج بالثوم والبصل والكركم والزنجبيل وزيت الزيتون.',
      'تُرتب شرائح البطاطس ويُضاف نصف كوب ماء.',
      'يُترك على نار هادئة لمدة 40 دقيقة مع الحامض والزيتون.',
    ],
  },
  {
    slug: 'harira-marocaine-express',
    cuisine: 'moroccan',
    country_of_origin: 'Morocco',
    image_url: CUISINE_IMAGES.moroccan[2],
    prep_time_min: 15,
    cook_time_min: 35,
    servings: 4,
    difficulty: 'easy',
    estimated_price_mad: 22,
    meal_type: 'dinner',
    is_vegetarian: true,
    allergens: ['gluten'],
    calories_kcal: 290,
    protein_g: 14,
    carbs_g: 46,
    fat_g: 5,
    title_fr: 'Harira Marocaine Traditionnelle',
    title_en: 'Traditional Moroccan Harira Soup',
    title_ar: 'حريرة مغربية تقليدية',
    desc_fr: 'Soupe complète riche en lentilles, pois chiches et tomates pour moins de 6 DH par bol.',
    desc_en: 'Hearty tomato, lentil, and chickpea soup—nutritious and under 6 MAD per serving.',
    desc_ar: 'شوربة مغربية غنية بالعدس والحمص والطماطم بأقل من 6 دراهم للحصة.',
    ingredients: [
      makeIng('tomatoes', 4, 'unit'),
      makeIng('lentils', 120, 'g'),
      makeIng('chickpeas', 120, 'g'),
      makeIng('onions', 1, 'unit'),
      makeIng('flour', 40, 'g'),
      makeIng('oliveOil', 15, 'ml'),
    ],
    steps_fr: [
      'Mixer les tomates et l’oignon, puis cuire avec les lentilles, pois chiches et épices.',
      'Délayer la farine dans l’eau et lier la soupe en remuant 10 minutes.',
      'Servir chaud avec un filet de citron.',
    ],
    steps_en: [
      'Blend tomatoes and onion, then simmer with lentils, chickpeas, and spices.',
      'Whisk flour with water and stir in to thicken for 10 minutes.',
      'Serve hot with fresh lemon.',
    ],
    steps_ar: [
      'تُطحن الطماطم والبصل وتُطهى مع العدس والحمص والتوابل.',
      'يُخلط الدقيق بالماء ويُضاف لتكثيف الشوربة مع التحريك 10 دقائق.',
      'تُقدم ساخنة مع عصير الليمون.',
    ],
  },
  {
    slug: 'zaalouk-marocain',
    cuisine: 'moroccan',
    country_of_origin: 'Morocco',
    image_url: CUISINE_IMAGES.moroccan[1],
    prep_time_min: 10,
    cook_time_min: 20,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 14,
    meal_type: 'dinner',
    is_vegetarian: true,
    allergens: [],
    calories_kcal: 210,
    protein_g: 4,
    carbs_g: 22,
    fat_g: 12,
    title_fr: 'Zaalouk d’Aubergines & Tomates',
    title_en: 'Moroccan Zaalouk Eggplant Dip',
    title_ar: 'زعلوك مغربي بالباذنجان والطماطم',
    desc_fr: 'Caviar d’aubergines épicé au cumin et paprika, parfait avec du pain chaud.',
    desc_en: 'Smoky spiced eggplant and tomato salad, ideal with crusty bread.',
    desc_ar: 'سلطة باذنجان مطهوة بالكمون والفلفل الأحمر، مثالية مع الخبز.',
    ingredients: [
      makeIng('eggplant', 2, 'unit'),
      makeIng('tomatoes', 3, 'unit'),
      makeIng('garlic', 3, 'unit'),
      makeIng('oliveOil', 30, 'ml'),
      makeIng('bread', 1, 'unit'),
    ],
    steps_fr: [
      'Couper les aubergines et tomates en dés et cuire avec l’ail, cumin et paprika.',
      'Écraser à la fourchette et arroser d’huile d’olive.',
    ],
    steps_en: [
      'Dice eggplants and tomatoes and cook with garlic, cumin, and paprika.',
      'Mash with a fork and finish with olive oil.',
    ],
    steps_ar: [
      'يُقطع الباذنجان والطماطم ويُطهى مع الثوم والكمون والتحميرة.',
      'يُهرس بالشوكة ويُضاف زيت الزيتون.',
    ],
  },
  {
    slug: 'taktouka-et-oeufs',
    cuisine: 'moroccan',
    country_of_origin: 'Morocco',
    image_url: CUISINE_IMAGES.moroccan[2],
    prep_time_min: 10,
    cook_time_min: 15,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 16,
    meal_type: 'breakfast',
    is_vegetarian: true,
    allergens: ['eggs'],
    calories_kcal: 310,
    protein_g: 16,
    carbs_g: 14,
    fat_g: 21,
    title_fr: 'Taktouka aux Œufs (Chakchouka Marocaine)',
    title_en: 'Moroccan Taktouka with Poached Eggs',
    title_ar: 'تكتوكة مغربية بالبيض',
    desc_fr: 'Poivrons, tomates et œufs en 25 minutes pour moins de 8 DH par personne.',
    desc_en: 'Roasted peppers, tomatoes, and eggs ready in 25 minutes under 8 MAD per person.',
    desc_ar: 'فلفل حلو وطماطم مع البيض في 25 دقيقة وبأقل من 8 دراهم للشخص.',
    ingredients: [
      makeIng('peppers', 2, 'unit'),
      makeIng('tomatoes', 3, 'unit'),
      makeIng('eggs', 4, 'unit'),
      makeIng('garlic', 2, 'unit'),
      makeIng('oliveOil', 20, 'ml'),
    ],
    steps_fr: [
      'Faire revenir les poivrons et tomates avec l’ail et le cumin.',
      'Casser les œufs par-dessus et couvrir 4 minutes.',
    ],
    steps_en: [
      'Simmer diced peppers and tomatoes with garlic and cumin.',
      'Crack eggs on top and cover for 4 minutes.',
    ],
    steps_ar: [
      'يُطهى الفلفل والطماطم مع الثوم والكمون.',
      'يُكسر البيض فوق الخليط ويُغطى لمدة 4 دقائق.',
    ],
  },
  {
    slug: 'lentilles-marocaines-economiques',
    cuisine: 'moroccan',
    country_of_origin: 'Morocco',
    image_url: CUISINE_IMAGES.moroccan[0],
    prep_time_min: 10,
    cook_time_min: 30,
    servings: 3,
    difficulty: 'easy',
    estimated_price_mad: 18,
    meal_type: 'lunch',
    is_vegetarian: true,
    allergens: [],
    calories_kcal: 360,
    protein_g: 19,
    carbs_g: 52,
    fat_g: 8,
    title_fr: 'Lentilles Marocaines (Adess)',
    title_en: 'Moroccan Spiced Lentils (Adess)',
    title_ar: 'عدس مغربي بالتوابل',
    desc_fr: 'Plat étudiant ultra riche en fer et protéines végétales à petit prix.',
    desc_en: 'Iron-rich, protein-packed Moroccan lentil stew at a student-friendly cost.',
    desc_ar: 'طبق عدس مغربي غني بالحديد والبروتين النباتي بسعر اقتصادي.',
    ingredients: [
      makeIng('lentils', 250, 'g'),
      makeIng('tomatoes', 2, 'unit'),
      makeIng('onions', 1, 'unit'),
      makeIng('carrots', 1, 'unit'),
      makeIng('oliveOil', 20, 'ml'),
    ],
    steps_fr: [
      'Rincer les lentilles et faire revenir oignon, tomate et carotte en dés.',
      'Couvrir d’eau, ajouter cumin, paprika et curcuma, cuire 25 minutes.',
    ],
    steps_en: [
      'Rinse lentils and sauté diced onion, tomato, and carrot.',
      'Cover with water, add cumin, paprika, and turmeric, and simmer 25 minutes.',
    ],
    steps_ar: [
      'يُغسل العدس ويُشوح البصل والطماطم والجزر.',
      'يُضاف الماء والكمون والتحميرة والكركم ويُطهى 25 دقيقة.',
    ],
  },
  {
    slug: 'bibimbap-coreen-equilibre',
    cuisine: 'korean',
    country_of_origin: 'South Korea',
    image_url: CUISINE_IMAGES.korean[0],
    prep_time_min: 15,
    cook_time_min: 15,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 32,
    meal_type: 'lunch',
    is_vegetarian: false,
    allergens: ['eggs', 'soy'],
    calories_kcal: 510,
    protein_g: 24,
    carbs_g: 64,
    fat_g: 16,
    title_fr: 'Bibimbap Coréen aux Légumes & Œuf',
    title_en: 'Korean Bibimbap Rice Bowl',
    title_ar: 'بيبيمباب كوري بالأرز والخضار والبيض',
    desc_fr: 'Bol complet de riz chaud, légumes sautés, œuf au plat et sauce soja sésame.',
    desc_en: 'Colorful Korean rice bowl topped with sautéed veggies, fried egg, and savory soy glaze.',
    desc_ar: 'وعاء أرز كوري متكامل بالخضار المقلية والبيض وصلصة الصويا.',
    ingredients: [
      makeIng('rice', 250, 'g'),
      makeIng('carrots', 1, 'unit'),
      makeIng('spinach', 100, 'g'),
      makeIng('zucchini', 1, 'unit'),
      makeIng('eggs', 2, 'unit'),
      makeIng('soySauce', 30, 'ml'),
    ],
    steps_fr: [
      'Cuire le riz et faire sauter séparément carottes, courgettes et épinards.',
      'Dresser le riz dans un bol avec les légumes, un œuf au plat et la sauce soja.',
    ],
    steps_en: [
      'Cook rice and separately sauté julienned carrots, zucchini, and spinach.',
      'Assemble rice in bowls with vegetables, a sunny-side-up egg, and soy sauce.',
    ],
    steps_ar: [
      'يُطهى الأرز وتُقلى الجزر والقرع والسبانخ بشكل منفصل.',
      'يُرتب الأرز مع الخضار وبيضة مقلية وصلصة الصويا.',
    ],
  },
  {
    slug: 'bulgogi-poulet-express',
    cuisine: 'korean',
    country_of_origin: 'South Korea',
    image_url: CUISINE_IMAGES.korean[1],
    prep_time_min: 15,
    cook_time_min: 12,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 35,
    meal_type: 'dinner',
    is_vegetarian: false,
    allergens: ['soy'],
    calories_kcal: 470,
    protein_g: 34,
    carbs_g: 48,
    fat_g: 13,
    title_fr: 'Bulgogi de Poulet Caramélisé',
    title_en: 'Korean Chicken Bulgogi',
    title_ar: 'بولغوغي الدجاج الكوري',
    desc_fr: 'Émincé de poulet mariné à la sauce soja, ail et oignon, servi avec du riz.',
    desc_en: 'Tender chicken marinated in sweet-savory soy garlic sauce served over steamed rice.',
    desc_ar: 'شرائح دجاج متبلة بصلصة الصويا والثوم تُقدم مع الأرز.',
    ingredients: [
      makeIng('chicken', 300, 'g'),
      makeIng('soySauce', 40, 'ml'),
      makeIng('onions', 1, 'unit'),
      makeIng('garlic', 3, 'unit'),
      makeIng('rice', 200, 'g'),
    ],
    steps_fr: [
      'Mariner le poulet tranché finement avec sauce soja, ail et oignon 10 minutes.',
      'Saisir à feu vif 8-10 minutes et servir avec le riz chaud.',
    ],
    steps_en: [
      'Marinate thinly sliced chicken with soy sauce, garlic, and onion for 10 minutes.',
      'Stir-fry over high heat for 8-10 minutes and serve with rice.',
    ],
    steps_ar: [
      'يُتبل الدجاج المقطع بصلصة الصويا والثوم والبصل 10 دقائق.',
      'يُقلى على نار عالية 10 دقائق ويُقدم مع الأرز.',
    ],
  },
  {
    slug: 'japchae-nouilles-legumes',
    cuisine: 'korean',
    country_of_origin: 'South Korea',
    image_url: CUISINE_IMAGES.korean[2],
    prep_time_min: 15,
    cook_time_min: 15,
    servings: 2,
    difficulty: 'medium',
    estimated_price_mad: 28,
    meal_type: 'dinner',
    is_vegetarian: true,
    allergens: ['soy', 'gluten'],
    calories_kcal: 410,
    protein_g: 12,
    carbs_g: 66,
    fat_g: 10,
    title_fr: 'Japchae Coréen aux Légumes Sautés',
    title_en: 'Korean Japchae Stir-Fried Noodles',
    title_ar: 'جابتشي نودلز كورية بالخضار',
    desc_fr: 'Nouilles sautées aux poivrons, carottes, épinards et sauce soja parfumée.',
    desc_en: 'Savory stir-fried noodles tossed with colorful peppers, carrots, spinach, and soy.',
    desc_ar: 'نودلز مقلية مع الفلفل والجزر والسبانخ وصلصة الصويا.',
    ingredients: [
      makeIng('noodles', 200, 'g'),
      makeIng('peppers', 1, 'unit'),
      makeIng('carrots', 1, 'unit'),
      makeIng('spinach', 80, 'g'),
      makeIng('soySauce', 30, 'ml'),
    ],
    steps_fr: [
      'Cuire les nouilles puis les rincer.',
      'Faire sauter les légumes et mélanger avec les nouilles et la sauce soja.',
    ],
    steps_en: [
      'Boil noodles until tender and drain.',
      'Stir-fry vegetables and toss together with noodles and soy sauce.',
    ],
    steps_ar: [
      'تُسلق النودلز وتُصفى.',
      'تُقلى الخضار وتُخلط مع النودلز وصلصة الصويا.',
    ],
  },
  {
    slug: 'pates-tomate-basilic-fromage',
    cuisine: 'italian',
    country_of_origin: 'Italy',
    image_url: CUISINE_IMAGES.italian[0],
    prep_time_min: 5,
    cook_time_min: 15,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 19,
    meal_type: 'dinner',
    is_vegetarian: true,
    allergens: ['gluten', 'dairy'],
    calories_kcal: 490,
    protein_g: 18,
    carbs_g: 72,
    fat_g: 14,
    title_fr: 'Pâtes Pomodoro & Fromage Râpé',
    title_en: 'Classic Italian Pomodoro Pasta',
    title_ar: 'معكرونة بومودورو الإيطالية بالجبن',
    desc_fr: 'Rapide, étudiante et délicieuse : sauce tomate maison à l’ail en 20 minutes.',
    desc_en: 'Quick, budget-friendly Italian pasta with fresh garlic tomato sauce.',
    desc_ar: 'معكرونة سريعة واقتصادية بصلصة الطماطم والثوم والجبن.',
    ingredients: [
      makeIng('pasta', 250, 'g'),
      makeIng('tomatoes', 4, 'unit'),
      makeIng('garlic', 2, 'unit'),
      makeIng('oliveOil', 20, 'ml'),
      makeIng('cheese', 50, 'g'),
    ],
    steps_fr: [
      'Cuire les pâtes al dente.',
      'Préparer la sauce tomate à l’ail et huile d’olive, mélanger et parsemer de fromage.',
    ],
    steps_en: [
      'Boil pasta until al dente.',
      'Simmer garlic tomato sauce in olive oil, toss with pasta, and top with cheese.',
    ],
    steps_ar: [
      'تُسلق المعكرونة.',
      'تُحضر صلصة الطماطم بالثوم وزيت الزيتون وتُخلط مع المعكرونة والجبن.',
    ],
  },
  {
    slug: 'pizza-margherita-maison',
    cuisine: 'italian',
    country_of_origin: 'Italy',
    image_url: CUISINE_IMAGES.italian[1],
    prep_time_min: 20,
    cook_time_min: 15,
    servings: 2,
    difficulty: 'medium',
    estimated_price_mad: 26,
    meal_type: 'dinner',
    is_vegetarian: true,
    allergens: ['gluten', 'dairy'],
    calories_kcal: 580,
    protein_g: 22,
    carbs_g: 74,
    fat_g: 20,
    title_fr: 'Pizza Margherita Maison Économique',
    title_en: 'Homemade Budget Margherita Pizza',
    title_ar: 'بيتزا مارغريتا منزلية اقتصادية',
    desc_fr: 'Pâte maison croustillante, sauce tomate et fromage fondant pour 13 DH la part.',
    desc_en: 'Crispy homemade crust with rich tomato sauce and melted cheese.',
    desc_ar: 'عجينة منزلية مقرمشة بصلصة الطماطم والجبن الذائب.',
    ingredients: [
      makeIng('flour', 250, 'g'),
      makeIng('tomatoes', 3, 'unit'),
      makeIng('cheese', 120, 'g'),
      makeIng('oliveOil', 20, 'ml'),
    ],
    steps_fr: [
      'Pétrir farine, eau, sel et huile d’olive et étaler finement.',
      'Garnir de sauce tomate et fromage puis enfourner 12-15 minutes à 220°C.',
    ],
    steps_en: [
      'Knead flour, water, salt, and olive oil into a dough and roll thin.',
      'Top with tomato sauce and cheese and bake 12-15 minutes at 220°C.',
    ],
    steps_ar: [
      'تُعجن الدقيق والماء والملح وزيت الزيتون وتُفرد العجينة.',
      'تُغطى بصلصة الطماطم والجبن وتُخبز 15 دقيقة.',
    ],
  },
  {
    slug: 'risotto-poulet-legumes',
    cuisine: 'italian',
    country_of_origin: 'Italy',
    image_url: CUISINE_IMAGES.italian[2],
    prep_time_min: 10,
    cook_time_min: 25,
    servings: 2,
    difficulty: 'medium',
    estimated_price_mad: 34,
    meal_type: 'lunch',
    is_vegetarian: false,
    allergens: ['dairy'],
    calories_kcal: 520,
    protein_g: 28,
    carbs_g: 62,
    fat_g: 16,
    title_fr: 'Risotto Crémeux au Poulet & Courgettes',
    title_en: 'Creamy Chicken & Zucchini Risotto',
    title_ar: 'ريزوتو كريمي بالدجاج والقرع',
    desc_fr: 'Riz crémeux cuit doucement au bouillon avec dés de poulet et courgettes.',
    desc_en: 'Creamy Italian risotto slowly simmered with tender chicken and zucchini.',
    desc_ar: 'أرز إيطالي كريمي مطهو بالمرق مع الدجاج والقرع والجبن.',
    ingredients: [
      makeIng('rice', 220, 'g'),
      makeIng('chicken', 200, 'g'),
      makeIng('zucchini', 1, 'unit'),
      makeIng('onions', 1, 'unit'),
      makeIng('cheese', 40, 'g'),
    ],
    steps_fr: [
      'Faire revenir oignon, poulet et courgettes, puis nacrer le riz.',
      'Ajouter le bouillon louche par louche jusqu’à texture crémeuse et incorporer le fromage.',
    ],
    steps_en: [
      'Sauté onion, chicken, and zucchini, then toast the rice.',
      'Add warm broth gradually while stirring until creamy, then fold in cheese.',
    ],
    steps_ar: [
      'يُشوح البصل والدجاج والقرع ثم يُضاف الأرز.',
      'يُضاف المرق تدريجياً مع التحريك حتى يصبح كريمياً ويُضاف الجبن.',
    ],
  },
  {
    slug: 'ramen-poulet-oeuf-mollet',
    cuisine: 'japanese',
    country_of_origin: 'Japan',
    image_url: CUISINE_IMAGES.japanese[0],
    prep_time_min: 10,
    cook_time_min: 18,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 30,
    meal_type: 'dinner',
    is_vegetarian: false,
    allergens: ['eggs', 'soy', 'gluten'],
    calories_kcal: 480,
    protein_g: 29,
    carbs_g: 54,
    fat_g: 15,
    title_fr: 'Ramen Maison au Poulet & Œuf Mollet',
    title_en: 'Homemade Chicken & Soft-Egg Ramen',
    title_ar: 'رامن منزلي بالدجاج والبيض',
    desc_fr: 'Bouillon parfumé au gingembre et soja, nouilles, poulet grillé et œuf mollet.',
    desc_en: 'Comforting ginger-soy broth with noodles, seared chicken, and soft-boiled egg.',
    desc_ar: 'شوربة رامن دافئة بالزنجبيل والصويا والنودلز والدجاج والبيض.',
    ingredients: [
      makeIng('noodles', 200, 'g'),
      makeIng('chicken', 200, 'g'),
      makeIng('eggs', 2, 'unit'),
      makeIng('soySauce', 30, 'ml'),
      makeIng('garlic', 2, 'unit'),
    ],
    steps_fr: [
      'Préparer un bouillon chaud avec ail, sauce soja et eau.',
      'Cuire les nouilles et les œufs mollets (6 min), dresser avec le poulet poêlé.',
    ],
    steps_en: [
      'Simmer broth with garlic, soy sauce, and water.',
      'Boil noodles and 6-minute eggs, then serve with pan-seared chicken.',
    ],
    steps_ar: [
      'يُحضر المرق بالثوم وصلصة الصويا.',
      'تُسلق النودلز والبيض لمدة 6 دقائق وتُقدم مع الدجاج المشوي.',
    ],
  },
  {
    slug: 'donburi-poulet-riz',
    cuisine: 'japanese',
    country_of_origin: 'Japan',
    image_url: CUISINE_IMAGES.japanese[2],
    prep_time_min: 10,
    cook_time_min: 15,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 28,
    meal_type: 'lunch',
    is_vegetarian: false,
    allergens: ['eggs', 'soy'],
    calories_kcal: 510,
    protein_g: 30,
    carbs_g: 62,
    fat_g: 14,
    title_fr: 'Oyakodon (Donburi Poulet & Œuf)',
    title_en: 'Japanese Oyakodon Chicken Rice Bowl',
    title_ar: 'دونبوري ياباني بالدجاج والبيض والأرز',
    desc_fr: 'Bol japonais réconfortant à base de poulet, oignons, œufs battus et riz.',
    desc_en: 'Savory Japanese rice bowl simmered with chicken, onions, and silky egg.',
    desc_ar: 'وعاء أرز ياباني بالدجاج والبصل والبيض وصلصة الصويا.',
    ingredients: [
      makeIng('rice', 220, 'g'),
      makeIng('chicken', 220, 'g'),
      makeIng('eggs', 3, 'unit'),
      makeIng('onions', 1, 'unit'),
      makeIng('soySauce', 25, 'ml'),
    ],
    steps_fr: [
      'Mijoter poulet et oignon dans un peu d’eau et sauce soja.',
      'Verser les œufs battus et servir aussitôt sur le riz chaud.',
    ],
    steps_en: [
      'Simmer chicken and sliced onion in water and soy sauce.',
      'Pour in beaten eggs, cook briefly, and slide over hot steamed rice.',
    ],
    steps_ar: [
      'يُطهى الدجاج والبصل مع صلصة الصويا وقليل من الماء.',
      'يُسكب البيض المخفوق ويُقدم فوراً فوق الأرز الساخن.',
    ],
  },
  {
    slug: 'salade-grecque-mediterraneenne',
    cuisine: 'mediterranean',
    country_of_origin: 'Greece',
    image_url: CUISINE_IMAGES.mediterranean[0],
    prep_time_min: 10,
    cook_time_min: 0,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 20,
    meal_type: 'lunch',
    is_vegetarian: true,
    allergens: ['dairy'],
    calories_kcal: 280,
    protein_g: 9,
    carbs_g: 14,
    fat_g: 20,
    title_fr: 'Salade Grecque Fraîche au Fromage',
    title_en: 'Fresh Mediterranean Greek Salad',
    title_ar: 'سلطة يونانية متوسطية طازجة',
    desc_fr: 'Tomates, poivrons, oignons rouges, olives et fromage frais sans cuisson.',
    desc_en: 'Crisp no-cook salad with tomatoes, peppers, olives, and cheese.',
    desc_ar: 'سلطة طازجة بدون طهي بالطماطم والفلفل والزيتون والجبن.',
    ingredients: [
      makeIng('tomatoes', 3, 'unit'),
      makeIng('peppers', 1, 'unit'),
      makeIng('onions', 1, 'unit'),
      makeIng('cheese', 80, 'g'),
      makeIng('oliveOil', 20, 'ml'),
    ],
    steps_fr: [
      'Couper tous les légumes en dés et mélanger avec l’huile d’olive et origan.',
      'Ajouter le fromage émietté et servir frais.',
    ],
    steps_en: [
      'Dice all vegetables and toss with olive oil and oregano.',
      'Top with crumbled cheese and serve chilled.',
    ],
    steps_ar: [
      'تُقطع الخضار وتُخلط مع زيت الزيتون والزعتر.',
      'يُضاف الجبن وتُقدم باردة.',
    ],
  },
  {
    slug: 'bowl-legumes-mediterraneen',
    cuisine: 'mediterranean',
    country_of_origin: 'Mediterranean',
    image_url: CUISINE_IMAGES.mediterranean[1],
    prep_time_min: 12,
    cook_time_min: 20,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 24,
    meal_type: 'lunch',
    is_vegetarian: true,
    allergens: [],
    calories_kcal: 420,
    protein_g: 15,
    carbs_g: 56,
    fat_g: 14,
    title_fr: 'Bowl Méditerranéen Pois Chiches & Riz',
    title_en: 'Mediterranean Chickpea & Veggie Bowl',
    title_ar: 'وعاء متوسطي بالحمص والأرز والخضار',
    desc_fr: 'Bol équilibré aux pois chiches rôtis, légumes grillés et riz parfumé.',
    desc_en: 'Balanced plant-powered bowl with roasted chickpeas, veggies, and rice.',
    desc_ar: 'وجبة متكاملة بالحمص المحمص والخضار المشوية والأرز.',
    ingredients: [
      makeIng('rice', 180, 'g'),
      makeIng('chickpeas', 150, 'g'),
      makeIng('zucchini', 1, 'unit'),
      makeIng('tomatoes', 2, 'unit'),
      makeIng('oliveOil', 20, 'ml'),
    ],
    steps_fr: [
      'Rôtir les pois chiches et courgettes à la poêle avec huile d’olive et cumin.',
      'Servir sur le riz avec tomates fraîches.',
    ],
    steps_en: [
      'Pan-roast chickpeas and zucchini with olive oil and cumin.',
      'Serve over rice with fresh diced tomatoes.',
    ],
    steps_ar: [
      'يُحمص الحمص والقرع في المقلاة مع زيت الزيتون والكمون.',
      'يُقدم فوق الأرز مع الطماطم الطازجة.',
    ],
  },
  {
    slug: 'ratatouille-francaise',
    cuisine: 'french',
    country_of_origin: 'France',
    image_url: CUISINE_IMAGES.french[0],
    prep_time_min: 15,
    cook_time_min: 30,
    servings: 3,
    difficulty: 'easy',
    estimated_price_mad: 25,
    meal_type: 'dinner',
    is_vegetarian: true,
    allergens: [],
    calories_kcal: 220,
    protein_g: 5,
    carbs_g: 24,
    fat_g: 11,
    title_fr: 'Ratatouille Provençale Anti-Gaspi',
    title_en: 'Classic French Ratatouille',
    title_ar: 'راتاتوي فرنسي بالخضار',
    desc_fr: 'Idéale pour utiliser courgettes, aubergines, poivrons et tomates avant expiration.',
    desc_en: 'Ideal anti-waste French stew to use up zucchini, eggplant, peppers, and tomatoes.',
    desc_ar: 'طبق فرنسي مثالي لاستغلال الخضار المتبقية قبل انتهاء صلاحيتها.',
    ingredients: [
      makeIng('zucchini', 2, 'unit'),
      makeIng('eggplant', 1, 'unit'),
      makeIng('peppers', 1, 'unit'),
      makeIng('tomatoes', 3, 'unit'),
      makeIng('onions', 1, 'unit'),
    ],
    steps_fr: [
      'Couper tous les légumes en dés réguliers.',
      'Mijoter 30 minutes à feu doux avec huile d’olive, ail et herbes de Provence.',
    ],
    steps_en: [
      'Dice all vegetables evenly.',
      'Simmer gently for 30 minutes with olive oil, garlic, and herbs.',
    ],
    steps_ar: [
      'تُقطع جميع الخضار إلى مكعبات.',
      'تُطهى على نار هادئة 30 دقيقة مع زيت الزيتون والثوم والأعشاب.',
    ],
  },
  {
    slug: 'tacos-poulet-maison',
    cuisine: 'mexican',
    country_of_origin: 'Mexico',
    image_url: CUISINE_IMAGES.mexican[0],
    prep_time_min: 15,
    cook_time_min: 15,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 30,
    meal_type: 'dinner',
    is_vegetarian: false,
    allergens: ['gluten', 'dairy'],
    calories_kcal: 510,
    protein_g: 31,
    carbs_g: 48,
    fat_g: 20,
    title_fr: 'Tacos Mexicains au Poulet Épicé',
    title_en: 'Spicy Mexican Chicken Tacos',
    title_ar: 'تاكو مكسيكي بالدجاج المتبل',
    desc_fr: 'Galettes garnies de poulet sauté au cumin, poivrons, tomates et fromage.',
    desc_en: 'Warm tortillas filled with cumin-spiced chicken, peppers, tomatoes, and cheese.',
    desc_ar: 'تاكو بالدجاج المتبل بالكمون والفلفل والطماطم والجبن.',
    ingredients: [
      makeIng('chicken', 250, 'g'),
      makeIng('peppers', 1, 'unit'),
      makeIng('tomatoes', 2, 'unit'),
      makeIng('cheese', 60, 'g'),
      makeIng('flour', 150, 'g'),
    ],
    steps_fr: [
      'Saisir le poulet et les poivrons avec cumin et paprika.',
      'Garnir les galettes chaudes avec dés de tomates et fromage.',
    ],
    steps_en: [
      'Sauté chicken and peppers with cumin and paprika.',
      'Fill warm tortillas with diced tomatoes and cheese.',
    ],
    steps_ar: [
      'يُقلى الدجاج والفلفل مع الكمون والتحميرة.',
      'تُحشى التورتيلا بالطماطم والجبن.',
    ],
  },
  {
    slug: 'curry-poulet-indien',
    cuisine: 'indian',
    country_of_origin: 'India',
    image_url: CUISINE_IMAGES.indian[0],
    prep_time_min: 12,
    cook_time_min: 22,
    servings: 3,
    difficulty: 'easy',
    estimated_price_mad: 38,
    meal_type: 'lunch',
    is_vegetarian: false,
    allergens: ['dairy'],
    calories_kcal: 530,
    protein_g: 30,
    carbs_g: 52,
    fat_g: 20,
    title_fr: 'Curry de Poulet Doux au Yaourt & Riz',
    title_en: 'Creamy Indian Yogurt Chicken Curry',
    title_ar: 'كاري الدجاج الهندي بالزبادي والأرز',
    desc_fr: 'Poulet mijoté dans une sauce onctueuse tomate-yaourt-curry servi avec du riz.',
    desc_en: 'Tender chicken simmered in a rich tomato-yogurt curry sauce with steamed rice.',
    desc_ar: 'دجاج مطهو بصلصة الطماطم والزبادي والكاري مع الأرز.',
    ingredients: [
      makeIng('chicken', 350, 'g'),
      makeIng('yogurt', 120, 'g'),
      makeIng('tomatoes', 3, 'unit'),
      makeIng('onions', 1, 'unit'),
      makeIng('rice', 220, 'g'),
    ],
    steps_fr: [
      'Faire revenir oignon, ail et épices curry, puis ajouter tomates et poulet.',
      'Incorporer le yaourt en fin de cuisson et servir avec du riz.',
    ],
    steps_en: [
      'Sauté onion, garlic, and curry spices, then add tomatoes and chicken.',
      'Stir in plain yogurt at the end and serve with rice.',
    ],
    steps_ar: [
      'يُشوح البصل والثوم وتوابل الكاري ثم تُضاف الطماطم والدجاج.',
      'يُضاف الزبادي في النهاية ويُقدم مع الأرز.',
    ],
  },
  {
    slug: 'menemen-turc-matin',
    cuisine: 'turkish',
    country_of_origin: 'Turkey',
    image_url: CUISINE_IMAGES.turkish[0],
    prep_time_min: 5,
    cook_time_min: 10,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 15,
    meal_type: 'breakfast',
    is_vegetarian: true,
    allergens: ['eggs'],
    calories_kcal: 290,
    protein_g: 15,
    carbs_g: 12,
    fat_g: 19,
    title_fr: 'Menemen Turc aux Œufs & Poivrons',
    title_en: 'Turkish Menemen Scrambled Eggs',
    title_ar: 'مينيمين تركي بالبيض والفلفل',
    desc_fr: 'Petit-déjeuner turc chaud et protéiné prêt en 15 minutes.',
    desc_en: 'Warm protein-packed Turkish breakfast ready in 15 minutes.',
    desc_ar: 'فطور تركي دافئ وغني بالبروتين في 15 دقيقة.',
    ingredients: [
      makeIng('eggs', 4, 'unit'),
      makeIng('tomatoes', 2, 'unit'),
      makeIng('peppers', 1, 'unit'),
      makeIng('oliveOil', 15, 'ml'),
    ],
    steps_fr: [
      'Faire fondre poivrons et tomates à la poêle.',
      'Ajouter les œufs et mélanger doucement jusqu’à consistance baveuse.',
    ],
    steps_en: [
      'Soften diced peppers and tomatoes in olive oil.',
      'Pour in eggs and gently scramble until soft.',
    ],
    steps_ar: [
      'يُطهى الفلفل والطماطم في زيت الزيتون.',
      'يُضاف البيض ويُقلب بلطف حتى ينضج.',
    ],
  },
  {
    slug: 'riz-saute-chinois-oeuf',
    cuisine: 'chinese',
    country_of_origin: 'China',
    image_url: CUISINE_IMAGES.chinese[0],
    prep_time_min: 8,
    cook_time_min: 10,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: 18,
    meal_type: 'dinner',
    is_vegetarian: true,
    allergens: ['eggs', 'soy'],
    calories_kcal: 440,
    protein_g: 15,
    carbs_g: 64,
    fat_g: 13,
    title_fr: 'Riz Sauté Cantonais Anti-Gaspi',
    title_en: 'Budget Egg & Veggie Fried Rice',
    title_ar: 'أرز مقلي صيني بالبيض والخضار',
    desc_fr: 'Parfait pour recycler un reste de riz de la veille avec carottes, œufs et soja.',
    desc_en: 'Great for repurposing leftover rice with carrots, eggs, and soy sauce.',
    desc_ar: 'مثالي لاستغلال بقايا الأرز مع الجزر والبيض وصلصة الصويا.',
    ingredients: [
      makeIng('rice', 250, 'g'),
      makeIng('eggs', 2, 'unit'),
      makeIng('carrots', 1, 'unit'),
      makeIng('onions', 1, 'unit'),
      makeIng('soySauce', 20, 'ml'),
    ],
    steps_fr: [
      'Brouiller les œufs au wok, réserver, puis sauter carottes et oignons.',
      'Ajouter le riz cuit et la sauce soja à feu vif 3 minutes.',
    ],
    steps_en: [
      'Scramble eggs in a hot pan, set aside, then sauté carrots and onions.',
      'Toss in cooked rice and soy sauce over high heat for 3 minutes.',
    ],
    steps_ar: [
      'يُقلى البيض ثم تُشوح الجزر والبصل.',
      'يُضاف الأرز المطبوخ وصلصة الصويا على نار عالية 3 دقائق.',
    ],
  },
];

// Generate 90+ additional meaningful international & Moroccan dishes to exceed 100+ recipes
const EXTRA_RECIPE_TEMPLATES: Array<{
  slug: string;
  cuisine: string;
  country: string;
  title_fr: string;
  title_en: string;
  title_ar: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  veg: boolean;
  price: number;
  prep: number;
  cook: number;
  ings: Array<[keyof typeof ING, number, string]>;
}> = [
  // More Moroccan (12 more = 18 total)
  { slug: 'tajine-legumes-saison', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Tajine Végétarien aux Légumes de Saison', title_en: 'Moroccan Seasonal Vegetable Tagine', title_ar: 'طاجين الخضر الموسمية', meal_type: 'lunch', veg: true, price: 20, prep: 15, cook: 35, ings: [['potatoes', 2, 'unit'], ['carrots', 2, 'unit'], ['zucchini', 2, 'unit'], ['tomatoes', 2, 'unit'], ['oliveOil', 20, 'ml']] },
  { slug: 'sandwich-kefta-marocain', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Sandwich Kefta Grillée Express', title_en: 'Moroccan Spiced Kefta Sandwich', title_ar: 'سندويش كفتة مغربي', meal_type: 'lunch', veg: false, price: 24, prep: 10, cook: 10, ings: [['beef', 200, 'g'], ['bread', 2, 'unit'], ['tomatoes', 1, 'unit'], ['onions', 1, 'unit']] },
  { slug: 'sandwich-thon-olives', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Sandwich Étudiant Thon, Œuf & Tomate', title_en: 'Moroccan Tuna & Egg Baguette', title_ar: 'سندويش تونة وبيض وطماطم', meal_type: 'lunch', veg: false, price: 15, prep: 5, cook: 8, ings: [['tuna', 1, 'unit'], ['eggs', 2, 'unit'], ['bread', 1, 'unit'], ['tomatoes', 1, 'unit']] },
  { slug: 'salade-marocaine-tomate-poivron', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Salade Marocaine Fraîche', title_en: 'Fresh Moroccan Tomato & Pepper Salad', title_ar: 'سلطة مغربية بالطماطم والفلفل', meal_type: 'snack', veg: true, price: 10, prep: 8, cook: 0, ings: [['tomatoes', 3, 'unit'], ['peppers', 1, 'unit'], ['onions', 1, 'unit'], ['oliveOil', 15, 'ml']] },
  { slug: 'soupe-semoule-lait', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Hssoua (Soupe de Semoule au Lait)', title_en: 'Moroccan Milk & Semolina Soup', title_ar: 'حسوة السميدة بالحليب', meal_type: 'breakfast', veg: true, price: 11, prep: 5, cook: 15, ings: [['semolina', 120, 'g'], ['milk', 500, 'ml'], ['oliveOil', 10, 'ml']] },
  { slug: 'loubia-marocaine', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Loubia Marocaine aux Tomates', title_en: 'Moroccan Spiced White Beans', title_ar: 'لوبيا مغربية بالطماطم', meal_type: 'lunch', veg: true, price: 19, prep: 10, cook: 35, ings: [['tomatoes', 3, 'unit'], ['onions', 1, 'unit'], ['garlic', 2, 'unit'], ['oliveOil', 20, 'ml']] },
  { slug: 'msemen-oeufs-fromage', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Crêpes Salées Œuf & Fromage', title_en: 'Savory Egg & Cheese Flatbread', title_ar: 'مسمن محشو بالبيض والجبن', meal_type: 'breakfast', veg: true, price: 14, prep: 10, cook: 10, ings: [['flour', 200, 'g'], ['eggs', 2, 'unit'], ['cheese', 50, 'g']] },
  { slug: 'poulet-roti-pommes-terre', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Poulet Rôti au Four & Pommes de Terre', title_en: 'Moroccan Roasted Chicken & Potatoes', title_ar: 'دجاج مشوي في الفرن مع البطاطس', meal_type: 'dinner', veg: false, price: 42, prep: 15, cook: 45, ings: [['chicken', 450, 'g'], ['potatoes', 4, 'unit'], ['garlic', 3, 'unit'], ['oliveOil', 25, 'ml']] },
  { slug: 'bissara-marocaine', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Bissara Traditionnelle à l’Huile d’Olive', title_en: 'Moroccan Split Pea Soup (Bissara)', title_ar: 'بصارة مغربية بزيت الزيتون', meal_type: 'breakfast', veg: true, price: 12, prep: 10, cook: 30, ings: [['lentils', 250, 'g'], ['garlic', 4, 'unit'], ['oliveOil', 30, 'ml']] },
  { slug: 'maakouda-pommes-terre', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Maakouda de Pommes de Terre au Cumin', title_en: 'Moroccan Spiced Potato Fritters', title_ar: 'معقودة البطاطس بالكمون', meal_type: 'snack', veg: true, price: 12, prep: 15, cook: 15, ings: [['potatoes', 4, 'unit'], ['eggs', 1, 'unit'], ['garlic', 2, 'unit'], ['flour', 40, 'g']] },
  { slug: 'tajine-oeufs-kefta', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Tajine Kefta aux Œufs', title_en: 'Moroccan Meatball & Egg Tagine', title_ar: 'طاجين الكفتة بالبيض', meal_type: 'dinner', veg: false, price: 34, prep: 10, cook: 20, ings: [['beef', 250, 'g'], ['tomatoes', 3, 'unit'], ['eggs', 3, 'unit'], ['onions', 1, 'unit']] },
  { slug: 'riz-poulet-epices-maroc', cuisine: 'moroccan', country: 'Morocco', title_fr: 'Riz Parfumé au Poulet & Carottes', title_en: 'Spiced Moroccan Chicken Rice', title_ar: 'أرز متبل بالدجاج والجزر', meal_type: 'lunch', veg: false, price: 29, prep: 10, cook: 25, ings: [['rice', 220, 'g'], ['chicken', 250, 'g'], ['carrots', 2, 'unit'], ['onions', 1, 'unit']] },

  // More Korean (9 more = 12 total)
  { slug: 'kimchi-fried-rice-express', cuisine: 'korean', country: 'South Korea', title_fr: 'Riz Sauté Style Kimchi & Œuf', title_en: 'Korean Style Spicy Fried Rice', title_ar: 'أرز مقلي كوري حار بالبيض', meal_type: 'lunch', veg: true, price: 22, prep: 8, cook: 10, ings: [['rice', 240, 'g'], ['eggs', 2, 'unit'], ['onions', 1, 'unit'], ['soySauce', 20, 'ml']] },
  { slug: 'korean-veggie-pancake', cuisine: 'korean', country: 'South Korea', title_fr: 'Pajeon (Galette Coréenne aux Légumes)', title_en: 'Korean Vegetable Pancake (Yachaejeon)', title_ar: 'فطيرة الخضار الكورية', meal_type: 'snack', veg: true, price: 16, prep: 10, cook: 10, ings: [['flour', 150, 'g'], ['carrots', 1, 'unit'], ['zucchini', 1, 'unit'], ['onions', 1, 'unit'], ['eggs', 1, 'unit']] },
  { slug: 'korean-soy-noodles', cuisine: 'korean', country: 'South Korea', title_fr: 'Nouilles Coréennes à l’Ail & Soja', title_en: 'Korean Garlic Soy Noodles', title_ar: 'نودلز كورية بالثوم وصلصة الصويا', meal_type: 'dinner', veg: true, price: 18, prep: 5, cook: 10, ings: [['noodles', 200, 'g'], ['garlic', 3, 'unit'], ['soySauce', 30, 'ml'], ['spinach', 60, 'g']] },
  { slug: 'korean-egg-roll', cuisine: 'korean', country: 'South Korea', title_fr: 'Gyeran-Mari (Omelette Roulée Coréenne)', title_en: 'Korean Rolled Omelette', title_ar: 'عجة كورية ملفوفة بالخضار', meal_type: 'breakfast', veg: true, price: 14, prep: 5, cook: 8, ings: [['eggs', 4, 'unit'], ['carrots', 1, 'unit'], ['onions', 1, 'unit']] },
  { slug: 'korean-beef-rice-bowl', cuisine: 'korean', country: 'South Korea', title_fr: 'Bol Coréen Bœuf Haché & Riz', title_en: 'Korean Ground Beef Rice Bowl', title_ar: 'وعاء أرز كوري باللحم المفروم', meal_type: 'dinner', veg: false, price: 32, prep: 8, cook: 12, ings: [['beef', 220, 'g'], ['rice', 220, 'g'], ['soySauce', 30, 'ml'], ['garlic', 2, 'unit']] },
  { slug: 'korean-spicy-chicken-wings', cuisine: 'korean', country: 'South Korea', title_fr: 'Poulet Croustillant Glacé Soja-Ail', title_en: 'Korean Soy-Garlic Glazed Chicken', title_ar: 'دجاج كوري مقرمش بصلصة الصويا', meal_type: 'dinner', veg: false, price: 36, prep: 15, cook: 20, ings: [['chicken', 350, 'g'], ['flour', 60, 'g'], ['soySauce', 35, 'ml'], ['garlic', 3, 'unit']] },
  { slug: 'korean-tofu-spinach-bowl', cuisine: 'korean', country: 'South Korea', title_fr: 'Bol Coréen Épinards, Carottes & Riz', title_en: 'Korean Veggie & Sesame Rice Bowl', title_ar: 'وعاء أرز كوري بالسبانخ والجزر', meal_type: 'lunch', veg: true, price: 20, prep: 10, cook: 15, ings: [['rice', 200, 'g'], ['spinach', 120, 'g'], ['carrots', 2, 'unit'], ['soySauce', 20, 'ml']] },
  { slug: 'korean-tuna-mayo-bowl', cuisine: 'korean', country: 'South Korea', title_fr: 'Chamchi Deopbap (Bol Thon & Riz)', title_en: 'Korean Tuna & Egg Rice Bowl', title_ar: 'وعاء أرز كوري بالتونة والبيض', meal_type: 'lunch', veg: false, price: 21, prep: 5, cook: 10, ings: [['tuna', 1, 'unit'], ['rice', 200, 'g'], ['eggs', 2, 'unit'], ['soySauce', 15, 'ml']] },
  { slug: 'korean-street-toast', cuisine: 'korean', country: 'South Korea', title_fr: 'Gilgeori Toast (Toast Coréen Matinal)', title_en: 'Korean Street Egg & Veggie Toast', title_ar: 'توست الشارع الكوري بالبيض والخضار', meal_type: 'breakfast', veg: true, price: 15, prep: 5, cook: 8, ings: [['bread', 2, 'unit'], ['eggs', 2, 'unit'], ['carrots', 1, 'unit'], ['cheese', 30, 'g']] },

  // More Italian (12 more = 15 total)
  { slug: 'lasagne-bolognaise-etudiante', cuisine: 'italian', country: 'Italy', title_fr: 'Lasagnes Maison à la Viande Hachée', title_en: 'Classic Homemade Beef Lasagna', title_ar: 'لازانيا منزلية باللحم المفروم', meal_type: 'dinner', veg: false, price: 46, prep: 20, cook: 35, ings: [['pasta', 250, 'g'], ['beef', 300, 'g'], ['tomatoes', 4, 'unit'], ['cheese', 120, 'g'], ['milk', 250, 'ml']] },
  { slug: 'pates-arrabbiata', cuisine: 'italian', country: 'Italy', title_fr: 'Penne Arrabbiata Épicées', title_en: 'Spicy Italian Penne Arrabbiata', title_ar: 'معكرونة أرابياتا الحارة', meal_type: 'dinner', veg: true, price: 17, prep: 5, cook: 15, ings: [['pasta', 250, 'g'], ['tomatoes', 3, 'unit'], ['garlic', 3, 'unit'], ['oliveOil', 20, 'ml']] },
  { slug: 'pates-thon-tomate', cuisine: 'italian', country: 'Italy', title_fr: 'Spaghetti au Thon & Sauce Tomate', title_en: 'Italian Tuna & Tomato Spaghetti', title_ar: 'سباغيتي بالتونة وصلصة الطماطم', meal_type: 'lunch', veg: false, price: 22, prep: 5, cook: 15, ings: [['pasta', 250, 'g'], ['tuna', 1, 'unit'], ['tomatoes', 3, 'unit'], ['garlic', 2, 'unit']] },
  { slug: 'frittata-legumes-fromage', cuisine: 'italian', country: 'Italy', title_fr: 'Frittata Italienne aux Courgettes', title_en: 'Italian Zucchini & Cheese Frittata', title_ar: 'فريتاتا إيطالية بالقرع والجبن', meal_type: 'breakfast', veg: true, price: 18, prep: 8, cook: 12, ings: [['eggs', 4, 'unit'], ['zucchini', 1, 'unit'], ['cheese', 50, 'g'], ['onions', 1, 'unit']] },
  { slug: 'salade-caprese-economique', cuisine: 'italian', country: 'Italy', title_fr: 'Salade Caprese Tomates & Fromage', title_en: 'Italian Tomato & Cheese Caprese', title_ar: 'سلطة كابريزي بالطماطم والجبن', meal_type: 'snack', veg: true, price: 16, prep: 5, cook: 0, ings: [['tomatoes', 3, 'unit'], ['cheese', 100, 'g'], ['oliveOil', 15, 'ml']] },
  { slug: 'pates-epinards-creme', cuisine: 'italian', country: 'Italy', title_fr: 'Pâtes Crémeuses aux Épinards & Ail', title_en: 'Creamy Spinach & Garlic Pasta', title_ar: 'معكرونة كريمية بالسبانخ والثوم', meal_type: 'dinner', veg: true, price: 21, prep: 5, cook: 15, ings: [['pasta', 220, 'g'], ['spinach', 150, 'g'], ['milk', 150, 'ml'], ['cheese', 50, 'g']] },
  { slug: 'risotto-tomate-basilic', cuisine: 'italian', country: 'Italy', title_fr: 'Risotto Tomate & Parmesan', title_en: 'Tomato & Cheese Risotto', title_ar: 'ريزوتو بالطماطم والجبن', meal_type: 'lunch', veg: true, price: 23, prep: 10, cook: 22, ings: [['rice', 220, 'g'], ['tomatoes', 3, 'unit'], ['onions', 1, 'unit'], ['cheese', 50, 'g']] },
  { slug: 'bruschetta-tomate-ail', cuisine: 'italian', country: 'Italy', title_fr: 'Bruschetta Tomates Fraîches & Huile d’Olive', title_en: 'Classic Tomato Garlic Bruschetta', title_ar: 'بروشيتا بالطماطم الطازجة والثوم', meal_type: 'snack', veg: true, price: 12, prep: 8, cook: 5, ings: [['bread', 1, 'unit'], ['tomatoes', 3, 'unit'], ['garlic', 1, 'unit'], ['oliveOil', 20, 'ml']] },
  { slug: 'pates-poulet-creme', cuisine: 'italian', country: 'Italy', title_fr: 'Tagliatelles au Poulet & Sauce Blanche', title_en: 'Creamy Chicken Alfredo Pasta', title_ar: 'معكرونة بالدجاج والصلصة البيضاء', meal_type: 'dinner', veg: false, price: 32, prep: 10, cook: 18, ings: [['pasta', 250, 'g'], ['chicken', 220, 'g'], ['milk', 200, 'ml'], ['cheese', 60, 'g']] },
  { slug: 'minestrone-legumes', cuisine: 'italian', country: 'Italy', title_fr: 'Soupe Minestrone aux Pâtes & Légumes', title_en: 'Italian Minestrone Vegetable Soup', title_ar: 'شوربة مينيستروني الإيطالية', meal_type: 'dinner', veg: true, price: 19, prep: 12, cook: 25, ings: [['pasta', 100, 'g'], ['carrots', 2, 'unit'], ['zucchini', 1, 'unit'], ['tomatoes', 2, 'unit']] },
  { slug: 'focaccia-express-poele', cuisine: 'italian', country: 'Italy', title_fr: 'Focaccia Maison à l’Huile d’Olive', title_en: 'Homemade Olive Oil Focaccia', title_ar: 'فوكاتشيا منزلية بزيت الزيتون', meal_type: 'snack', veg: true, price: 14, prep: 15, cook: 20, ings: [['flour', 300, 'g'], ['oliveOil', 40, 'ml'], ['tomatoes', 1, 'unit']] },
  { slug: 'lasagne-legumes-grilles', cuisine: 'italian', country: 'Italy', title_fr: 'Lasagnes Végétariennes Courgettes & Aubergines', title_en: 'Roasted Veggie Lasagna', title_ar: 'لازانيا نباتية بالقرع والباذنجان', meal_type: 'lunch', veg: true, price: 30, prep: 20, cook: 35, ings: [['pasta', 220, 'g'], ['zucchini', 2, 'unit'], ['eggplant', 1, 'unit'], ['tomatoes', 3, 'unit'], ['cheese', 100, 'g']] },

  // More Japanese (10 more = 12 total)
  { slug: 'curry-japonais-poulet', cuisine: 'japanese', country: 'Japan', title_fr: 'Curry Japonais Doux au Poulet & Pommes de Terre', title_en: 'Japanese Chicken & Potato Curry', title_ar: 'كاري ياباني بالدجاج والبطاطس', meal_type: 'lunch', veg: false, price: 34, prep: 12, cook: 25, ings: [['chicken', 250, 'g'], ['potatoes', 2, 'unit'], ['carrots', 2, 'unit'], ['rice', 220, 'g']] },
  { slug: 'onigiri-thon-riz', cuisine: 'japanese', country: 'Japan', title_fr: 'Onigiri au Thon (Boulettes de Riz)', title_en: 'Japanese Tuna Onigiri Rice Balls', title_ar: 'أونيغيري ياباني بالتونة والأرز', meal_type: 'snack', veg: false, price: 16, prep: 10, cook: 15, ings: [['rice', 250, 'g'], ['tuna', 1, 'unit'], ['soySauce', 10, 'ml']] },
  { slug: 'sushi-bowl-saumon-avocat', cuisine: 'japanese', country: 'Japan', title_fr: 'Chirashi Bowl Économique au Thon & Riz', title_en: 'Budget Japanese Chirashi Bowl', title_ar: 'وعاء سوشي ياباني بالتونة والأرز', meal_type: 'lunch', veg: false, price: 24, prep: 10, cook: 15, ings: [['rice', 220, 'g'], ['tuna', 1, 'unit'], ['carrots', 1, 'unit'], ['soySauce', 20, 'ml']] },
  { slug: 'yakisoba-nouilles-sautees', cuisine: 'japanese', country: 'Japan', title_fr: 'Yakisoba (Nouilles Sautées Japonaises)', title_en: 'Japanese Yakisoba Stir-Fry', title_ar: 'ياكيسوبا نودلز يابانية مقلية', meal_type: 'dinner', veg: false, price: 27, prep: 10, cook: 12, ings: [['noodles', 200, 'g'], ['chicken', 150, 'g'], ['carrots', 1, 'unit'], ['soySauce', 25, 'ml']] },
  { slug: 'tamagoyaki-omelette', cuisine: 'japanese', country: 'Japan', title_fr: 'Tamagoyaki (Omelette Sucrée-Salée)', title_en: 'Japanese Tamagoyaki Omelette', title_ar: 'تاماغوياكي عجة يابانية', meal_type: 'breakfast', veg: true, price: 12, prep: 5, cook: 8, ings: [['eggs', 4, 'unit'], ['soySauce', 10, 'ml']] },
  { slug: 'teriyaki-poulet-riz', cuisine: 'japanese', country: 'Japan', title_fr: 'Poulet Teriyaki Laqué & Riz', title_en: 'Japanese Teriyaki Chicken & Rice', title_ar: 'دجاج ترياكي ياباني مع الأرز', meal_type: 'dinner', veg: false, price: 33, prep: 10, cook: 15, ings: [['chicken', 280, 'g'], ['soySauce', 35, 'ml'], ['rice', 220, 'g'], ['garlic', 2, 'unit']] },
  { slug: 'okonomiyaki-chou-oeuf', cuisine: 'japanese', country: 'Japan', title_fr: 'Okonomiyaki (Galette Japonaise Express)', title_en: 'Japanese Savory Vegetable Pancake', title_ar: 'أوكونومياكي فطيرة يابانية بالخضار', meal_type: 'dinner', veg: true, price: 18, prep: 10, cook: 10, ings: [['flour', 120, 'g'], ['eggs', 2, 'unit'], ['carrots', 1, 'unit'], ['soySauce', 15, 'ml']] },
  { slug: 'ramen-vegetarien-legumes', cuisine: 'japanese', country: 'Japan', title_fr: 'Ramen Végétarien aux Épinards & Œuf', title_en: 'Vegetarian Spinach & Egg Ramen', title_ar: 'رامن نباتي بالسبانخ والبيض', meal_type: 'dinner', veg: true, price: 20, prep: 8, cook: 12, ings: [['noodles', 200, 'g'], ['spinach', 100, 'g'], ['eggs', 2, 'unit'], ['soySauce', 25, 'ml']] },
  { slug: 'katsu-poulet-croustillant', cuisine: 'japanese', country: 'Japan', title_fr: 'Chicken Katsu (Poulet Pané Japonais)', title_en: 'Crispy Japanese Chicken Katsu', title_ar: 'دجاج كاتسو ياباني مقرمش', meal_type: 'lunch', veg: false, price: 34, prep: 12, cook: 12, ings: [['chicken', 250, 'g'], ['eggs', 1, 'unit'], ['flour', 60, 'g'], ['rice', 200, 'g']] },
  { slug: 'soupe-nouilles-claire', cuisine: 'japanese', country: 'Japan', title_fr: 'Soupe Udon Légère aux Carottes', title_en: 'Light Japanese Noodle Broth', title_ar: 'شوربة نودلز يابانية خفيفة', meal_type: 'dinner', veg: true, price: 16, prep: 5, cook: 10, ings: [['noodles', 200, 'g'], ['carrots', 1, 'unit'], ['soySauce', 20, 'ml']] },

  // More Mediterranean (13 more = 15 total)
  { slug: 'wrap-poulet-mediterraneen', cuisine: 'mediterranean', country: 'Mediterranean', title_fr: 'Wrap Sain Poulet, Yaourt & Tomates', title_en: 'Healthy Mediterranean Chicken Wrap', title_ar: 'راب صحي بالدجاج والزبادي والطماطم', meal_type: 'lunch', veg: false, price: 25, prep: 10, cook: 10, ings: [['chicken', 200, 'g'], ['yogurt', 60, 'g'], ['tomatoes', 2, 'unit'], ['flour', 120, 'g']] },
  { slug: 'legumes-grilles-herbes', cuisine: 'mediterranean', country: 'Greece', title_fr: 'Poêlée de Légumes Grillés à l’Huile d’Olive', title_en: 'Herb-Grilled Mediterranean Vegetables', title_ar: 'خضار مشوية بزيت الزيتون والأعشاب', meal_type: 'dinner', veg: true, price: 18, prep: 10, cook: 15, ings: [['zucchini', 2, 'unit'], ['eggplant', 1, 'unit'], ['peppers', 1, 'unit'], ['oliveOil', 25, 'ml']] },
  { slug: 'salade-lentilles-mediterraneenne', cuisine: 'mediterranean', country: 'Lebanon', title_fr: 'Salade Tiède de Lentilles & Tomates', title_en: 'Mediterranean Warm Lentil Salad', title_ar: 'سلطة العدس المتوسطية بالطماطم', meal_type: 'lunch', veg: true, price: 16, prep: 10, cook: 20, ings: [['lentils', 200, 'g'], ['tomatoes', 2, 'unit'], ['onions', 1, 'unit'], ['oliveOil', 20, 'ml']] },
  { slug: 'mujaddara-riz-lentilles', cuisine: 'mediterranean', country: 'Lebanon', title_fr: 'Mujaddara (Riz, Lentilles & Oignons Caramélisés)', title_en: 'Lebanese Mujaddara Lentils & Rice', title_ar: 'مجدرة بالأرز والعدس والبصل المقلي', meal_type: 'lunch', veg: true, price: 15, prep: 10, cook: 25, ings: [['rice', 180, 'g'], ['lentils', 150, 'g'], ['onions', 2, 'unit'], ['oliveOil', 25, 'ml']] },
  { slug: 'houmous-maison-pain', cuisine: 'mediterranean', country: 'Lebanon', title_fr: 'Houmous Maison aux Pois Chiches', title_en: 'Homemade Creamy Chickpea Hummus', title_ar: 'حمص منزلي بالزيت الزيتون', meal_type: 'snack', veg: true, price: 14, prep: 10, cook: 0, ings: [['chickpeas', 250, 'g'], ['garlic', 2, 'unit'], ['oliveOil', 30, 'ml'], ['bread', 1, 'unit']] },
  { slug: 'salade-thon-pois-chiches', cuisine: 'mediterranean', country: 'Spain', title_fr: 'Salade Complète Thon & Pois Chiches', title_en: 'Mediterranean Tuna & Chickpea Salad', title_ar: 'سلطة التونة والحمص المتوسطية', meal_type: 'lunch', veg: false, price: 20, prep: 8, cook: 0, ings: [['tuna', 1, 'unit'], ['chickpeas', 150, 'g'], ['tomatoes', 2, 'unit'], ['oliveOil', 15, 'ml']] },
  { slug: 'riz-espagnol-poulet', cuisine: 'mediterranean', country: 'Spain', title_fr: 'Riz Façon Paella Express au Poulet', title_en: 'Quick Spanish-Style Chicken Rice', title_ar: 'أرز إسباني سريع بالدجاج والخضار', meal_type: 'lunch', veg: false, price: 32, prep: 10, cook: 25, ings: [['rice', 220, 'g'], ['chicken', 220, 'g'], ['peppers', 1, 'unit'], ['tomatoes', 2, 'unit']] },
  { slug: 'omelette-espagnole-patatas', cuisine: 'mediterranean', country: 'Spain', title_fr: 'Tortilla Espagnole aux Pommes de Terre', title_en: 'Spanish Potato & Onion Tortilla', title_ar: 'تورتيلا إسبانية بالبطاطس والبصل', meal_type: 'dinner', veg: true, price: 16, prep: 10, cook: 20, ings: [['potatoes', 3, 'unit'], ['eggs', 4, 'unit'], ['onions', 1, 'unit'], ['oliveOil', 25, 'ml']] },
  { slug: 'bowl-yaourt-avoine-matin', cuisine: 'mediterranean', country: 'Mediterranean', title_fr: 'Bol Matinal Yaourt & Pain Grillé', title_en: 'Mediterranean Yogurt Breakfast Bowl', title_ar: 'وعاء الفطور بالزبادي', meal_type: 'breakfast', veg: true, price: 12, prep: 5, cook: 0, ings: [['yogurt', 200, 'g'], ['bread', 1, 'unit']] },
  { slug: 'aubergines-farcies-viande', cuisine: 'mediterranean', country: 'Greece', title_fr: 'Aubergines Rôties à la Viande Hachée', title_en: 'Stuffed Mediterranean Eggplants', title_ar: 'باذنجان محشي باللحم والطماطم', meal_type: 'dinner', veg: false, price: 34, prep: 15, cook: 30, ings: [['eggplant', 2, 'unit'], ['beef', 220, 'g'], ['tomatoes', 2, 'unit'], ['cheese', 40, 'g']] },
  { slug: 'soupe-tomate-rotie', cuisine: 'mediterranean', country: 'Mediterranean', title_fr: 'Velouté de Tomates Rôties à l’Ail', title_en: 'Roasted Tomato & Garlic Soup', title_ar: 'شوربة الطماطم المشوية بالثوم', meal_type: 'dinner', veg: true, price: 14, prep: 10, cook: 20, ings: [['tomatoes', 5, 'unit'], ['garlic', 3, 'unit'], ['onions', 1, 'unit'], ['oliveOil', 20, 'ml']] },
  { slug: 'wrap-vegetarien-houmous', cuisine: 'mediterranean', country: 'Lebanon', title_fr: 'Wrap Végétarien Pois Chiches & Légumes', title_en: 'Mediterranean Veggie & Chickpea Wrap', title_ar: 'راب نباتي بالحمص والخضار', meal_type: 'lunch', veg: true, price: 16, prep: 8, cook: 5, ings: [['chickpeas', 150, 'g'], ['tomatoes', 1, 'unit'], ['peppers', 1, 'unit'], ['flour', 100, 'g']] },
  { slug: 'courgettes-sautees-oeufs', cuisine: 'mediterranean', country: 'Mediterranean', title_fr: 'Poêlée Courgettes, Ail & Œufs', title_en: 'Garlic Zucchini & Egg Skillet', title_ar: 'مقلاة القرع الأخضر بالثوم والبيض', meal_type: 'breakfast', veg: true, price: 14, prep: 5, cook: 10, ings: [['zucchini', 2, 'unit'], ['eggs', 3, 'unit'], ['garlic', 2, 'unit'], ['oliveOil', 15, 'ml']] },

  // French (8 more = 9 total)
  { slug: 'omelette-fines-herbes', cuisine: 'french', country: 'France', title_fr: 'Omelette Baveuse au Fromage', title_en: 'Classic French Cheese Omelette', title_ar: 'عجة فرنسية بالجبن', meal_type: 'breakfast', veg: true, price: 14, prep: 5, cook: 5, ings: [['eggs', 3, 'unit'], ['cheese', 40, 'g'], ['milk', 30, 'ml']] },
  { slug: 'quiche-epinards-fromage', cuisine: 'french', country: 'France', title_fr: 'Quiche Sans Pâte aux Épinards', title_en: 'Crustless Spinach & Cheese Quiche', title_ar: 'كيش فرنسي بالسبانخ والجبن', meal_type: 'dinner', veg: true, price: 22, prep: 10, cook: 25, ings: [['eggs', 4, 'unit'], ['spinach', 150, 'g'], ['milk', 200, 'ml'], ['cheese', 80, 'g'], ['flour', 60, 'g']] },
  { slug: 'gratin-pommes-terre', cuisine: 'french', country: 'France', title_fr: 'Gratin de Pommes de Terre au Lait', title_en: 'French Creamy Potato Gratin', title_ar: 'غراتان البطاطس بالحليب والجبن', meal_type: 'dinner', veg: true, price: 20, prep: 15, cook: 35, ings: [['potatoes', 4, 'unit'], ['milk', 250, 'ml'], ['cheese', 80, 'g'], ['garlic', 2, 'unit']] },
  { slug: 'crepes-salees-poulet', cuisine: 'french', country: 'France', title_fr: 'Crêpes Salées au Poulet & Fromage', title_en: 'Savory Chicken & Cheese Crepes', title_ar: 'كريب مالح بالدجاج والجبن', meal_type: 'lunch', veg: false, price: 26, prep: 10, cook: 15, ings: [['flour', 150, 'g'], ['milk', 250, 'ml'], ['eggs', 2, 'unit'], ['chicken', 180, 'g'], ['cheese', 50, 'g']] },
  { slug: 'crepes-sucrees-express', cuisine: 'french', country: 'France', title_fr: 'Crêpes Légères du Matin', title_en: 'Classic French Breakfast Crepes', title_ar: 'كريب فرنسي خفيف للفطور', meal_type: 'breakfast', veg: true, price: 13, prep: 5, cook: 10, ings: [['flour', 150, 'g'], ['milk', 250, 'ml'], ['eggs', 2, 'unit']] },
  { slug: 'potage-carottes-pommes-terre', cuisine: 'french', country: 'France', title_fr: 'Velouté Carottes & Pommes de Terre', title_en: 'French Carrot & Potato Velouté', title_ar: 'شوربة الجزر والبطاطس الفرنسية', meal_type: 'dinner', veg: true, price: 14, prep: 10, cook: 20, ings: [['carrots', 3, 'unit'], ['potatoes', 2, 'unit'], ['onions', 1, 'unit'], ['milk', 100, 'ml']] },
  { slug: 'croque-monsieur-poele', cuisine: 'french', country: 'France', title_fr: 'Croque-Monsieur Croustillant à la Poêle', title_en: 'Pan-Toasted Cheese Croque', title_ar: 'كروك مسيو بالجبن والخبز', meal_type: 'snack', veg: true, price: 15, prep: 5, cook: 6, ings: [['bread', 1, 'unit'], ['cheese', 80, 'g'], ['milk', 50, 'ml']] },
  { slug: 'poulet-moutarde-riz', cuisine: 'french', country: 'France', title_fr: 'Émincé de Poulet Crème & Riz', title_en: 'French Creamy Chicken & Rice', title_ar: 'دجاج بالصلصة الكريمية والأرز', meal_type: 'lunch', veg: false, price: 30, prep: 8, cook: 15, ings: [['chicken', 250, 'g'], ['milk', 150, 'ml'], ['onions', 1, 'unit'], ['rice', 200, 'g']] },

  // Mexican (7 more = 8 total)
  { slug: 'quesadillas-fromage-haricots', cuisine: 'mexican', country: 'Mexico', title_fr: 'Quesadillas Fondantes au Fromage & Poivrons', title_en: 'Cheesy Pepper Quesadillas', title_ar: 'كيساديلا بالجبن والفلفل', meal_type: 'snack', veg: true, price: 18, prep: 5, cook: 8, ings: [['flour', 150, 'g'], ['cheese', 100, 'g'], ['peppers', 1, 'unit']] },
  { slug: 'burrito-bowl-poulet-riz', cuisine: 'mexican', country: 'Mexico', title_fr: 'Burrito Bowl Poulet, Riz & Tomates', title_en: 'Mexican Chicken Burrito Bowl', title_ar: 'وعاء بوريتو بالدجاج والأرز', meal_type: 'lunch', veg: false, price: 29, prep: 10, cook: 15, ings: [['rice', 200, 'g'], ['chicken', 200, 'g'], ['tomatoes', 2, 'unit'], ['peppers', 1, 'unit']] },
  { slug: 'huevos-rancheros', cuisine: 'mexican', country: 'Mexico', title_fr: 'Huevos Rancheros (Œufs & Sauce Tomate)', title_en: 'Mexican Huevos Rancheros', title_ar: 'ويفوس رانشيروس بالبيض والطماطم', meal_type: 'breakfast', veg: true, price: 16, prep: 5, cook: 10, ings: [['eggs', 3, 'unit'], ['tomatoes', 3, 'unit'], ['onions', 1, 'unit'], ['flour', 100, 'g']] },
  { slug: 'chili-sin-carne-lentilles', cuisine: 'mexican', country: 'Mexico', title_fr: 'Chili Végétarien aux Lentilles & Tomates', title_en: 'Budget Lentil & Tomato Chili', title_ar: 'تشيلي نباتي بالعدس والطماطم', meal_type: 'dinner', veg: true, price: 19, prep: 10, cook: 25, ings: [['lentils', 200, 'g'], ['tomatoes', 3, 'unit'], ['peppers', 1, 'unit'], ['onions', 1, 'unit']] },
  { slug: 'chili-con-carne-riz', cuisine: 'mexican', country: 'Mexico', title_fr: 'Chili Con Carne Express & Riz', title_en: 'Quick Beef Chili con Carne', title_ar: 'تشيلي كون كارني مع الأرز', meal_type: 'dinner', veg: false, price: 34, prep: 10, cook: 20, ings: [['beef', 250, 'g'], ['tomatoes', 3, 'unit'], ['rice', 200, 'g'], ['peppers', 1, 'unit']] },
  { slug: 'fajitas-poulet-poivrons', cuisine: 'mexican', country: 'Mexico', title_fr: 'Fajitas de Poulet aux Poivrons', title_en: 'Sizzling Chicken Fajitas', title_ar: 'فاهيتا الدجاج بالفلفل', meal_type: 'dinner', veg: false, price: 30, prep: 10, cook: 12, ings: [['chicken', 250, 'g'], ['peppers', 2, 'unit'], ['onions', 1, 'unit'], ['flour', 120, 'g']] },
  { slug: 'tacos-oeufs-brouilles', cuisine: 'mexican', country: 'Mexico', title_fr: 'Breakfast Tacos aux Œufs & Fromage', title_en: 'Mexican Egg & Cheese Breakfast Tacos', title_ar: 'تاكو الفطور بالبيض والجبن', meal_type: 'breakfast', veg: true, price: 15, prep: 5, cook: 8, ings: [['eggs', 3, 'unit'], ['cheese', 40, 'g'], ['tomatoes', 1, 'unit'], ['flour', 100, 'g']] },

  // Indian (7 more = 8 total)
  { slug: 'dahl-lentilles-indien', cuisine: 'indian', country: 'India', title_fr: 'Dahl de Lentilles au Curcuma & Riz', title_en: 'Indian Spiced Lentil Dahl', title_ar: 'دال العدس الهندي بالكركم والأرز', meal_type: 'lunch', veg: true, price: 17, prep: 10, cook: 25, ings: [['lentils', 220, 'g'], ['tomatoes', 2, 'unit'], ['onions', 1, 'unit'], ['rice', 200, 'g']] },
  { slug: 'chana-masala-pois-chiches', cuisine: 'indian', country: 'India', title_fr: 'Chana Masala (Curry de Pois Chiches)', title_en: 'Indian Chickpea Chana Masala', title_ar: 'تشانا ماسالا بالحمص والتوابل', meal_type: 'dinner', veg: true, price: 18, prep: 10, cook: 20, ings: [['chickpeas', 250, 'g'], ['tomatoes', 3, 'unit'], ['onions', 1, 'unit'], ['garlic', 2, 'unit']] },
  { slug: 'aloo-gobi-pommes-terre', cuisine: 'indian', country: 'India', title_fr: 'Aloo Masala (Pommes de Terre aux Épices)', title_en: 'Indian Spiced Potato Masala', title_ar: 'بطاطس ماسالا بالتوابل الهندية', meal_type: 'lunch', veg: true, price: 15, prep: 10, cook: 20, ings: [['potatoes', 4, 'unit'], ['tomatoes', 2, 'unit'], ['onions', 1, 'unit'], ['garlic', 2, 'unit']] },
  { slug: 'palak-egg-curry', cuisine: 'indian', country: 'India', title_fr: 'Curry d’Épinards & Œufs Durs', title_en: 'Indian Spinach & Egg Curry', title_ar: 'كاري السبانخ الهندي بالبيض', meal_type: 'dinner', veg: true, price: 20, prep: 10, cook: 18, ings: [['spinach', 200, 'g'], ['eggs', 4, 'unit'], ['tomatoes', 2, 'unit'], ['rice', 180, 'g']] },
  { slug: 'poulet-tikka-riz', cuisine: 'indian', country: 'India', title_fr: 'Poulet Tikka à la Poêle & Riz', title_en: 'Pan-Seared Chicken Tikka & Rice', title_ar: 'دجاج تيكا مشوي مع الأرز', meal_type: 'lunch', veg: false, price: 32, prep: 15, cook: 15, ings: [['chicken', 280, 'g'], ['yogurt', 100, 'g'], ['rice', 200, 'g'], ['garlic', 2, 'unit']] },
  { slug: 'naan-rapide-yaourt', cuisine: 'indian', country: 'India', title_fr: 'Pain Naan Express au Yaourt', title_en: 'Quick Yogurt Skillet Naan', title_ar: 'خبز نان سريع بالزبادي', meal_type: 'snack', veg: true, price: 11, prep: 10, cook: 10, ings: [['flour', 250, 'g'], ['yogurt', 120, 'g'], ['garlic', 1, 'unit']] },
  { slug: 'biryani-poulet-simplifie', cuisine: 'indian', country: 'India', title_fr: 'Biryani Express au Poulet', title_en: 'Quick Indian Chicken Biryani', title_ar: 'برياني الدجاج السريع', meal_type: 'lunch', veg: false, price: 34, prep: 12, cook: 25, ings: [['rice', 250, 'g'], ['chicken', 250, 'g'], ['onions', 1, 'unit'], ['yogurt', 80, 'g']] },

  // Turkish, Chinese, American (10 more = 105+ total!)
  { slug: 'borek-fromage-epinards', cuisine: 'turkish', country: 'Turkey', title_fr: 'Börek Turc aux Épinards & Fromage', title_en: 'Turkish Spinach & Cheese Börek', title_ar: 'بوريك تركي بالسبانخ والجبن', meal_type: 'snack', veg: true, price: 20, prep: 15, cook: 20, ings: [['flour', 200, 'g'], ['spinach', 150, 'g'], ['cheese', 80, 'g'], ['eggs', 1, 'unit']] },
  { slug: 'lahmacun-express-viande', cuisine: 'turkish', country: 'Turkey', title_fr: 'Lahmacun Maison (Pizza Turque)', title_en: 'Homemade Turkish Lahmacun', title_ar: 'لحم بعجين تركي منزلي', meal_type: 'dinner', veg: false, price: 28, prep: 15, cook: 12, ings: [['flour', 220, 'g'], ['beef', 200, 'g'], ['tomatoes', 2, 'unit'], ['peppers', 1, 'unit']] },
  { slug: 'soupe-lentilles-turque', cuisine: 'turkish', country: 'Turkey', title_fr: 'Mercimek Çorbası (Velouté de Lentilles Turc)', title_en: 'Turkish Red Lentil Soup', title_ar: 'شوربة العدس التركية', meal_type: 'dinner', veg: true, price: 14, prep: 8, cook: 22, ings: [['lentils', 200, 'g'], ['carrots', 1, 'unit'], ['potatoes', 1, 'unit'], ['onions', 1, 'unit']] },
  { slug: 'chow-mein-poulet', cuisine: 'chinese', country: 'China', title_fr: 'Chow Mein (Nouilles Sautées au Poulet)', title_en: 'Chinese Chicken Chow Mein', title_ar: 'تشاو مين نودلز بالدجاج', meal_type: 'lunch', veg: false, price: 28, prep: 10, cook: 12, ings: [['noodles', 200, 'g'], ['chicken', 200, 'g'], ['carrots', 1, 'unit'], ['soySauce', 25, 'ml']] },
  { slug: 'poulet-aigre-doux-riz', cuisine: 'chinese', country: 'China', title_fr: 'Poulet Sauté Sauce Soja & Poivrons', title_en: 'Chinese Stir-Fry Chicken & Peppers', title_ar: 'دجاج صيني مقلي بالفلفل وصلصة الصويا', meal_type: 'dinner', veg: false, price: 30, prep: 10, cook: 12, ings: [['chicken', 250, 'g'], ['peppers', 2, 'unit'], ['soySauce', 30, 'ml'], ['rice', 200, 'g']] },
  { slug: 'soupe-chinoise-oeuf', cuisine: 'chinese', country: 'China', title_fr: 'Soupe Chinoise aux Œufs & Tomates', title_en: 'Chinese Tomato & Egg Drop Soup', title_ar: 'شوربة صينية بالطماطم والبيض', meal_type: 'dinner', veg: true, price: 12, prep: 5, cook: 10, ings: [['tomatoes', 3, 'unit'], ['eggs', 2, 'unit'], ['soySauce', 15, 'ml']] },
  { slug: 'mac-and-cheese-etudiant', cuisine: 'american', country: 'USA', title_fr: 'Mac & Cheese Crémeux Étudiant', title_en: 'Budget Creamy Mac & Cheese', title_ar: 'ماك أند تشيز كريمي اقتصادي', meal_type: 'dinner', veg: true, price: 22, prep: 5, cook: 15, ings: [['pasta', 250, 'g'], ['milk', 250, 'ml'], ['cheese', 120, 'g'], ['flour', 20, 'g']] },
  { slug: 'pancakes-avoine-lait', cuisine: 'american', country: 'USA', title_fr: 'Pancakes Moelleux du Matin', title_en: 'Fluffy Breakfast Pancakes', title_ar: 'بان كيك خفيف للفطور', meal_type: 'breakfast', veg: true, price: 13, prep: 5, cook: 10, ings: [['flour', 180, 'g'], ['milk', 200, 'ml'], ['eggs', 2, 'unit']] },
  { slug: 'burger-poulet-maison', cuisine: 'american', country: 'USA', title_fr: 'Burger Maison au Poulet Grillé', title_en: 'Homemade Grilled Chicken Burger', title_ar: 'برغر منزلي بالدجاج المشوي', meal_type: 'lunch', veg: false, price: 28, prep: 10, cook: 12, ings: [['chicken', 220, 'g'], ['bread', 2, 'unit'], ['tomatoes', 1, 'unit'], ['cheese', 40, 'g']] },
  { slug: 'hash-browns-oeuf', cuisine: 'american', country: 'USA', title_fr: 'Galettes de Pommes de Terre & Œuf', title_en: 'Crispy Hash Browns & Fried Egg', title_ar: 'فطائر البطاطس المقرمشة مع البيض', meal_type: 'breakfast', veg: true, price: 12, prep: 10, cook: 12, ings: [['potatoes', 3, 'unit'], ['eggs', 2, 'unit'], ['onions', 1, 'unit']] },
];

// Generate additional regional variations to reach 105+ distinct recipes
const EXTRA_VARIATIONS = EXTRA_RECIPE_TEMPLATES.map((t, idx): SeedRecipe => {
  const imgs = CUISINE_IMAGES[t.cuisine] || CUISINE_IMAGES.mediterranean;
  return {
    slug: t.slug,
    cuisine: t.cuisine,
    country_of_origin: t.country,
    image_url: imgs[idx % imgs.length],
    prep_time_min: t.prep,
    cook_time_min: t.cook,
    servings: 2,
    difficulty: t.prep + t.cook > 35 ? 'medium' : 'easy',
    estimated_price_mad: t.price,
    meal_type: t.meal_type,
    is_vegetarian: t.veg,
    allergens: t.ings.some(([k]) => k === 'eggs') ? ['eggs'] : [],
    calories_kcal: 360 + (idx % 5) * 45,
    protein_g: t.veg ? 14 : 28,
    carbs_g: 42 + (idx % 4) * 8,
    fat_g: 12 + (idx % 3) * 4,
    title_fr: t.title_fr,
    title_en: t.title_en,
    title_ar: t.title_ar,
    desc_fr: `Recette ${t.country} équilibrée et économique (~${Math.round(t.price / 2)} DH/portion), prête en ${t.prep + t.cook} min.`,
    desc_en: `Balanced, budget-friendly ${t.country} dish (~${Math.round(t.price / 2)} MAD/serving), ready in ${t.prep + t.cook} min.`,
    desc_ar: `وصفة متوازنة واقتصادية (~${Math.round(t.price / 2)} درهم للحصة)، جاهزة في ${t.prep + t.cook} دقيقة.`,
    ingredients: t.ings.map(([k, qty, unit]) => makeIng(k, qty, unit)),
    steps_fr: [
      'Préparer et découper tous les ingrédients frais.',
      'Cuire à feu moyen avec les épices et l’assaisonnement jusqu’à cuisson parfaite.',
      'Servir chaud et ajuster l’assaisonnement.',
    ],
    steps_en: [
      'Prep and chop all fresh ingredients.',
      'Cook over medium heat with spices and seasoning until tender.',
      'Serve warm and adjust seasoning to taste.',
    ],
    steps_ar: [
      'تُحضر وتُقطع جميع المكونات الطازجة.',
      'تُطهى على نار متوسطة مع التوابل حتى تنضج.',
      'تُقدم ساخنة.',
    ],
  };
});

// Add 17 more quick budget-friendly dishes across cuisines so total > 105
const MORE_BUDGET_DISHES: Array<[string, string, string, string, string, string, 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'dessert', boolean, number, keyof typeof ING, keyof typeof ING]> = [
  ['tajine-pommes-terre-oeufs', 'moroccan', 'Morocco', 'Tajine Pommes de Terre & Œufs', 'Potato & Egg Tagine', 'طاجين البطاطس والبيض', 'dinner', true, 16, 'potatoes', 'eggs'],
  ['salade-riz-thon-maroc', 'moroccan', 'Morocco', 'Salade de Riz Marocaine au Thon', 'Moroccan Tuna Rice Salad', 'سلطة الأرز المغربية بالتونة', 'lunch', false, 20, 'rice', 'tuna'],
  ['soupe-legumes-marocaine', 'moroccan', 'Morocco', 'Soupe Marocaine aux Légumes Mixés', 'Moroccan Blended Vegetable Soup', 'شوربة الخضار المغربية', 'dinner', true, 14, 'carrots', 'potatoes'],
  ['kimbap-thon-express', 'korean', 'South Korea', 'Kimbap Express au Thon & Carottes', 'Quick Tuna Kimbap Roll', 'كيمباب كوري بالتونة والجزر', 'lunch', false, 24, 'rice', 'tuna'],
  ['ramyeon-oeuf-epinards', 'korean', 'South Korea', 'Ramyeon Amélioré aux Épinards & Œuf', 'Upgraded Spinach & Egg Ramyeon', 'راميون كوري بالسبانخ والبيض', 'dinner', true, 16, 'noodles', 'eggs'],
  ['pates-ail-huile-olive', 'italian', 'Italy', 'Spaghetti Aglio e Olio', 'Classic Spaghetti Aglio e Olio', 'سباغيتي بالثوم وزيت الزيتون', 'dinner', true, 14, 'pasta', 'garlic'],
  ['gnocchi-poele-tomate', 'italian', 'Italy', 'Pâtes Courtes aux Courgettes & Fromage', 'Zucchini & Cheese Pasta', 'معكرونة بالقرع والجبن', 'lunch', true, 20, 'pasta', 'zucchini'],
  ['riz-saute-japonais-poulet', 'japanese', 'Japan', 'Yakimeshi (Riz Sauté Japonais au Poulet)', 'Japanese Chicken Fried Rice', 'أرز مقلي ياباني بالدجاج', 'lunch', false, 28, 'rice', 'chicken'],
  ['salade-concombre-thon-jp', 'japanese', 'Japan', 'Bol Frais Riz, Thon & Sauce Soja', 'Fresh Soy Tuna Rice Bowl', 'وعاء أرز بالتونة وصلصة الصويا', 'lunch', false, 20, 'rice', 'tuna'],
  ['pita-poulet-yaourt', 'mediterranean', 'Greece', 'Pita Grecque Poulet & Sauce Yaourt', 'Greek Chicken Yogurt Pita', 'خبز بيتا بالدجاج والزبادي', 'lunch', false, 25, 'chicken', 'yogurt'],
  ['salade-pois-chiches-carottes', 'mediterranean', 'Mediterranean', 'Salade Pois Chiches, Carottes & Cumin', 'Cumin Chickpea & Carrot Salad', 'سلطة الحمص والجزر بالكمون', 'snack', true, 13, 'chickpeas', 'carrots'],
  ['tartine-oeuf-tomate-fr', 'french', 'France', 'Tartine Grillée Œuf & Tomate', 'Toasted Egg & Tomato Tartine', 'توست فرنسي بالبيض والطماطم', 'breakfast', true, 12, 'bread', 'eggs'],
  ['gratin-pates-fromage', 'french', 'France', 'Gratin de Pâtes au Fromage', 'French Baked Cheese Pasta', 'غراتان المعكرونة بالجبن', 'dinner', true, 22, 'pasta', 'cheese'],
  ['tacos-vegetarien-lentilles', 'mexican', 'Mexico', 'Tacos Végétariens aux Lentilles Épicées', 'Spiced Lentil Veggie Tacos', 'تاكو نباتي بالعدس المتبل', 'dinner', true, 18, 'lentils', 'tomatoes'],
  ['riz-epice-lentilles-indien', 'indian', 'India', 'Khichdi (Riz & Lentilles au Curcuma)', 'Indian Comfort Khichdi', 'كيتشدي هندي بالأرز والعدس', 'dinner', true, 15, 'rice', 'lentils'],
  ['wrap-kefta-turc', cuisine_turk('turkish'), 'Turkey', 'Dürüm Express à la Viande Hachée', 'Turkish Ground Beef Dürüm Wrap', 'دوروم تركي باللحم المفروم', 'lunch', false, 28, 'beef', 'tomatoes'],
  ['nouilles-sautees-legumes-cn', 'chinese', 'China', 'Lo Mein aux Légumes Croquants', 'Chinese Vegetable Lo Mein', 'لو مين نودلز صينية بالخضار', 'dinner', true, 18, 'noodles', 'carrots'],
  // Desserts across countries
  ['baghrir-miel-maroc', 'moroccan', 'Morocco', 'Baghrir Marocain (Crêpes Mille Trous)', 'Moroccan Baghrir Pancakes', 'بغرير مغربي تقليدي', 'dessert', true, 12, 'semolina', 'flour'],
  ['salade-oranges-cannelle-maroc', 'moroccan', 'Morocco', 'Salade d’Oranges à la Cannelle & Fleur d’Oranger', 'Moroccan Cinnamon Orange Dessert', 'سلطة البرتقال بالقرفة المغربية', 'dessert', true, 10, 'yogurt', 'milk'],
  ['mousse-yaourt-miel-fr', 'french', 'France', 'Crème Légère au Yaourt & Vanille', 'French Light Yogurt Cream', 'كريم الزبادي الفرنسي الخفيف', 'dessert', true, 12, 'yogurt', 'milk'],
  ['pain-perdu-francais', 'french', 'France', 'Pain Perdu Doré à la Poêle', 'Classic French Toast Dessert', 'خبز محمص فرنسي حلو', 'dessert', true, 11, 'bread', 'eggs'],
  ['panna-cotta-express-it', 'italian', 'Italy', 'Panna Cotta Express au Lait', 'Quick Italian Milk Panna Cotta', 'بانا كوتا إيطالية سريعة بالحليب', 'dessert', true, 14, 'milk', 'yogurt'],
  ['riz-au-lait-italien', 'italian', 'Italy', 'Riz au Lait Doux à la Vanille', 'Creamy Italian Rice Pudding', 'أرز بالحليب والفانيليا', 'dessert', true, 12, 'rice', 'milk'],
  ['dorayaki-japonais', 'japanese', 'Japan', 'Dorayaki Express (Pancakes Japonais)', 'Japanese Sweet Dorayaki Pancakes', 'دوراياكي ياباني حلو', 'dessert', true, 14, 'flour', 'eggs'],
  ['sutlac-turc-riz', 'turkish', 'Turkey', 'Sütlaç Turc (Riz au Lait Caramélisé)', 'Turkish Baked Rice Pudding (Sütlaç)', 'سوتلاش تركي (أرز بالحليب)', 'dessert', true, 14, 'rice', 'milk'],
  ['flan-espagnol-express', 'mediterranean', 'Spain', 'Flan Maison aux Œufs & Lait', 'Spanish Homemade Egg Flan', 'فلان منزلي بالبيض والحليب', 'dessert', true, 14, 'eggs', 'milk'],
  ['mug-cake-yaourt-usa', 'american', 'USA', 'Gâteau Doux au Yaourt Express', 'Quick American Yogurt Cake', 'كيك الزبادي السريع', 'dessert', true, 15, 'flour', 'yogurt'],
];

function cuisine_turk(s: string) {
  return s;
}

const EXTRA_BATCH_2: SeedRecipe[] = MORE_BUDGET_DISHES.map(([slug, cuisine, country, tfr, ten, tar, meal, veg, price, ing1, ing2], i) => {
  const imgs = CUISINE_IMAGES[cuisine] || CUISINE_IMAGES.mediterranean;
  return {
    slug,
    cuisine,
    country_of_origin: country,
    image_url: imgs[i % imgs.length],
    prep_time_min: 10,
    cook_time_min: 15,
    servings: 2,
    difficulty: 'easy',
    estimated_price_mad: price,
    meal_type: meal,
    is_vegetarian: veg,
    allergens: ing2 === 'eggs' ? ['eggs'] : [],
    calories_kcal: 380 + (i % 4) * 35,
    protein_g: veg ? 14 : 26,
    carbs_g: 46,
    fat_g: 12,
    title_fr: tfr,
    title_en: ten,
    title_ar: tar,
    desc_fr: `Recette ${country} simple et abordable (~${Math.round(price / 2)} DH/portion).`,
    desc_en: `Simple, affordable ${country} recipe (~${Math.round(price / 2)} MAD/serving).`,
    desc_ar: `وصفة بسيطة واقتصادية (~${Math.round(price / 2)} درهم للحصة).`,
    ingredients: [makeIng(ing1, 200, 'g'), makeIng(ing2, 2, 'unit'), makeIng('onions', 1, 'unit'), makeIng('oliveOil', 15, 'ml')],
    steps_fr: ['Préparer les ingrédients.', 'Cuire à la poêle ou casserole 15 minutes avec épices.', 'Servir chaud.'],
    steps_en: ['Prepare ingredients.', 'Cook in a pan or pot for 15 minutes with spices.', 'Serve warm.'],
    steps_ar: ['تُحضر المكونات.', 'تُطهى لمدة 15 دقيقة مع التوابل.', 'تُقدم ساخنة.'],
  };
});

export const ALL_SEED_RECIPES: SeedRecipe[] = [...CORE_RECIPES, ...EXTRA_VARIATIONS, ...EXTRA_BATCH_2];

const DISTINCT_FOOD_PHOTOS = [
  'https://images.unsplash.com/photo-1541518763669-27fef04b14ea',
  'https://images.unsplash.com/photo-1511690656952-34342bb7c2f2',
  'https://images.unsplash.com/photo-1585937421612-70a008356fbe',
  'https://images.unsplash.com/photo-1553163147-622ab57be1c7',
  'https://images.unsplash.com/photo-1590301157890-4810ed352733',
  'https://images.unsplash.com/photo-1580651315530-69c8e0026377',
  'https://images.unsplash.com/photo-1621996346565-e3d646d55a07',
  'https://images.unsplash.com/photo-1574071318508-1cdbab80d002',
  'https://images.unsplash.com/photo-1476124369491-e7addf5db371',
  'https://images.unsplash.com/photo-1569718212165-3a8278d5f624',
  'https://images.unsplash.com/photo-1579871494447-9811cf80d66c',
  'https://images.unsplash.com/photo-1547592166-23ac45744acd',
  'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe',
  'https://images.unsplash.com/photo-1512621776951-a57141f2eefd',
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c',
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836',
  'https://images.unsplash.com/photo-1482049016688-2d3e1b311543',
  'https://images.unsplash.com/photo-1565299585323-38d6b0865b47',
  'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b',
  'https://images.unsplash.com/photo-1565557623262-b51c2513a641',
  'https://images.unsplash.com/photo-1529006557810-274b9b2fc783',
  'https://images.unsplash.com/photo-1512058564366-18510be2db19',
  'https://images.unsplash.com/photo-1568901346375-23c9450c58cd',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1',
  'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445',
  'https://images.unsplash.com/photo-1565958011703-44f9829ba187',
  'https://images.unsplash.com/photo-1484723091739-30a097e8f929',
  'https://images.unsplash.com/photo-1473093295043-cdd812d0e601',
  'https://images.unsplash.com/photo-1498837167922-ddd27525d352',
  'https://images.unsplash.com/photo-1490645935967-10de6ba17061',
  'https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd',
  'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb',
  'https://images.unsplash.com/photo-1563379926898-05f4575a45d8',
  'https://images.unsplash.com/photo-1551183053-bf91a1d81141',
  'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d',
  'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b',
];

type RecipeImage = {url:string;source:string;author:string;license:string;licenseUrl?:string;title:string};
const recipeImages: Record<string,RecipeImage> = JSON.parse(
  fs.readFileSync(new URL('./recipe-images.json', import.meta.url),'utf8')
);
const previousRecipePhotos: Record<string,RecipeImage> = JSON.parse(
  fs.readFileSync(new URL('./recipe-photos.json', import.meta.url),'utf8')
);
const reviewedPhotosV2: Record<string,RecipeImage> = JSON.parse(
  fs.readFileSync(new URL('./recipe-photos-v2.json', import.meta.url),'utf8')
);
const recipePhotos: Record<string,RecipeImage> = JSON.parse(
  fs.readFileSync(new URL('./recipe-photos-reviewed.json', import.meta.url),'utf8')
);
function migrateRecipeImages() {
  db.exec('CREATE TABLE IF NOT EXISTS app_migrations (name TEXT PRIMARY KEY)');
  if(db.prepare("SELECT name FROM app_migrations WHERE name='commons-recipe-images-v1'").get()) return;
  const update=db.prepare('UPDATE recipes SET image_url=?,image_credit_json=? WHERE slug=? AND (image_url LIKE ? OR image_url=?)');
  for(const r of ALL_SEED_RECIPES) {
    const image=recipeImages[r.slug];
    update.run(image?.url||'',image?JSON.stringify(image):null,r.slug,'https://images.unsplash.com/%','');
  }
  db.prepare("INSERT INTO app_migrations(name) VALUES ('commons-recipe-images-v1')").run();
}
function illustrationUrl(slug:string) { return '/recipes/illustrations/'+slug+'.svg'; }
function migrateRealPhotos() {
  if(db.prepare("SELECT name FROM app_migrations WHERE name='foodly-real-photos-v1'").get()) return;
  const update=db.prepare(`UPDATE recipes SET image_url=?,image_credit_json=? WHERE slug=?
    AND (image_url LIKE '/recipes/illustrations/%' OR image_url LIKE 'https://images.unsplash.com/%' OR image_url='' OR image_url=?)`);
  for(const r of ALL_SEED_RECIPES) {
    const photo=recipePhotos[r.slug];
    if(photo) update.run(photo.url,JSON.stringify(photo),r.slug,recipeImages[r.slug]?.url||'');
    else db.prepare(`UPDATE recipes SET image_url='',image_credit_json=NULL WHERE slug=?
      AND (image_url LIKE '/recipes/illustrations/%' OR image_url LIKE 'https://images.unsplash.com/%')`).run(r.slug);
  }
  db.prepare("INSERT INTO app_migrations(name) VALUES ('foodly-real-photos-v1')").run();
}
function migrateReviewedPhotos() {
  if(db.prepare("SELECT name FROM app_migrations WHERE name='foodly-reviewed-photos-v2'").get()) return;
  const update=db.prepare('UPDATE recipes SET image_url=?,image_credit_json=? WHERE slug=? AND (image_url=? OR image_url=? OR image_url LIKE ? OR image_url=?)');
  for(const r of ALL_SEED_RECIPES) {
    const photo=reviewedPhotosV2[r.slug];
    update.run(photo?.url||'',photo?JSON.stringify(photo):null,r.slug,previousRecipePhotos[r.slug]?.url||'','', '/recipes/illustrations/%', 'https://images.unsplash.com/');
    db.prepare("UPDATE recipes SET image_url='',image_credit_json=NULL WHERE slug=? AND image_url LIKE 'https://images.unsplash.com/%'").run(r.slug);
  }
  db.prepare("INSERT INTO app_migrations(name) VALUES ('foodly-reviewed-photos-v2')").run();
}
function migrateSearchedPhotos() {
  if(db.prepare("SELECT name FROM app_migrations WHERE name='foodly-searched-photos-v3'").get()) return;
  const update=db.prepare('UPDATE recipes SET image_url=?,image_credit_json=? WHERE slug=? AND (image_url=? OR image_url=? OR image_url=?)');
  for(const r of ALL_SEED_RECIPES) {
    const photo=recipePhotos[r.slug];
    update.run(photo?.url||'',photo?JSON.stringify(photo):null,r.slug,
      reviewedPhotosV2[r.slug]?.url||'',previousRecipePhotos[r.slug]?.url||'','');
  }
  db.prepare("INSERT INTO app_migrations(name) VALUES ('foodly-searched-photos-v3')").run();
}

export function seedRecipesIfEmpty() {
  migrateRecipeImages();
  migrateRealPhotos();
  migrateReviewedPhotos();
  migrateSearchedPhotos();
  const countRow = db.prepare('SELECT COUNT(*) as c FROM recipes').get() as { c: number };
  const dessertCount = (db.prepare("SELECT COUNT(*) as c FROM recipes WHERE meal_type = 'dessert'").get() as { c: number }).c;

  if (countRow.c >= 100 && dessertCount > 0) {
    // Ensure existing seeded recipes also have unique image_url & student_friendly flag
    const rows = db.prepare('SELECT id, price_per_serving_mad, prep_time_min, cook_time_min FROM recipes ORDER BY created_at ASC').all() as Array<{
      id: string;
      price_per_serving_mad: number;
      prep_time_min: number;
      cook_time_min: number;
    }>;
    rows.forEach((row, i) => {
      const studentOk = row.price_per_serving_mad <= 16 && row.prep_time_min + row.cook_time_min <= 40 ? 1 : 0;
      db.prepare('UPDATE recipes SET is_student_friendly=? WHERE id=?').run(studentOk,row.id);
    });
    return;
  }

  const insert = db.prepare(`
    INSERT OR IGNORE INTO recipes (
      id, slug, cuisine, country_of_origin, image_url, prep_time_min, cook_time_min,
      servings, difficulty, estimated_price_mad, price_per_serving_mad, meal_type,
      is_vegetarian, is_halal, is_student_friendly, dietary_tags, allergens, calories_kcal, protein_g, carbs_g, fat_g,
      translations_json, ingredients_json, steps_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  ALL_SEED_RECIPES.forEach((r, idx) => {
    const id = crypto.randomUUID();
    const pricePerServing = Number((r.estimated_price_mad / r.servings).toFixed(2));
    const dietaryTags = r.is_vegetarian ? ['vegetarian', 'halal', 'balanced'] : ['halal', 'high_protein'];
    const studentOk = pricePerServing <= 16 && r.prep_time_min + r.cook_time_min <= 40 ? 1 : 0;
    insert.run(
      id,
      r.slug,
      r.cuisine,
      r.country_of_origin,
      recipePhotos[r.slug]?.url || '',
      r.prep_time_min,
      r.cook_time_min,
      r.servings,
      r.difficulty,
      r.estimated_price_mad,
      pricePerServing,
      r.meal_type,
      r.is_vegetarian ? 1 : 0,
      studentOk,
      JSON.stringify(dietaryTags),
      JSON.stringify(r.allergens),
      r.calories_kcal,
      r.protein_g,
      r.carbs_g,
      r.fat_g,
      JSON.stringify({
        fr: { title: r.title_fr, description: r.desc_fr },
        en: { title: r.title_en, description: r.desc_en },
        ar: { title: r.title_ar, description: r.desc_ar },
      }),
      JSON.stringify(r.ingredients),
      JSON.stringify({ fr: r.steps_fr, en: r.steps_en, ar: r.steps_ar })
    );
  });
  const credit=db.prepare('UPDATE recipes SET image_credit_json=? WHERE slug=? AND image_url=?');
  for(const [slug,photo] of Object.entries(recipePhotos)) credit.run(JSON.stringify(photo),slug,photo.url);
}
