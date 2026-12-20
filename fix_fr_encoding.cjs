// Fix double-encoded UTF-8 in French locale file
const fs = require('fs');
let content = fs.readFileSync('src/i18n/locales/fr.ts', 'utf-8');

// Single character fixes for double-encoded UTF-8
const single_fixes = {
    'Ã§': 'ç',
    'Ã€': 'À',
    'Ã¨': 'è',
    'Ãª': 'ê',
    'Ã«': 'ë',
    'ÃÊ': 'Ê',
    'ÃË': 'Ë',
    'Ã‰': 'É',
    'Ã�': 'È',
    'Ã¯': 'ï',
    'Ã´': 'ô',
    'ÃÛ': 'û',
    'Ã‡': 'Ç',
};

// Apply single character fixes first
for (const broken in single_fixes) {
    const fixed = single_fixes[broken];
    const regex = new RegExp(broken, 'g');
    content = content.replace(regex, fixed);
}

// String fixes for double-encoded UTF-8 patterns
const replacements = [
    // nav section
    ["Ã§a", "ça"],
    ["Ã€ propos", "À propos"],
    ["comment Ã§a", "comment ça"],
    
    // landing section - problem titles/descs
    ["dÃ©penses incontrÃ´lÃ©es", "Dépenses incontrôlées"],
    ["produits oubliÃ©s", "produits oubliés"],
    ["aprÃ¨s", "après"],
    ["RÃ©pÃ©ter", "Répéter"],
    ["toujours les mÃªmes", "toujours les mêmes"],
    ["Un Ã©cosystÃ¨me", "Un écosystème"],
    ["GÃ©nÃ©rer", "Générer"],
    ["Budget de base", "Budget de base"],
    ["Planificateur hebdomadaire simple", "Planificateur hebdomadaire simple"],
    ["Découverte des recettes", "Découverte des recettes"],
    ["Liste de courses intelligente", "Liste de courses intelligente"],
    ["Inventaire de base", "Inventaire de base"],
    ["Promotions avanc", "Promotions avanc"],
    ["Statistiques déta", "Statistiques déta"],
    ["Assistant IA avanc", "Assistant IA avanc"],
    ["Recommandations personnal", "Recommandations personnal"],
    ["Optimisation multi-supermarch", "Optimisation multi-supermarch"],
    ["Toutes les fonctionnalit", "Toutes les fonctionnalit"],
    
    // auth section
    ["Activation Premium", "Activation Premium"],
    ["coordonn", "coordonn"],
    ["aucun d", "aucun d"],
    ["DÃ©pensÃ©", "Dépensé"],
    ["Gaspillage", "Gaspillage"],
    ["Repas planifi", "Repas planifi"],
    ["Produits Ã ", "Produits à"],
    ["Petit-d", "Petit-dé"],
    ["DÃ©jeuner", "Déjeuner"],
    ["DÃ®ner", "Dîner"],
    ["Recettes faciles", "Recettes faciles"],
    ["VÃ©gÃ©tarien", "Végétarien"],
    ["GÃ©nÃ©rer un plan intelligent", "Générer un plan intelligent"],
    ["GÃ©nÃ©rer depuis le plan", "Générer depuis le plan"],
    
    // authShow
    ["Équilibre & fraîcheur", "Équilibre & fraîcheur"],
    ["Mange mieux, dépense moins !", "Mange mieux, dépense moins !"],
    ["Planifiez vos repas selon votre budget en DH et ce que vous avez dÃ©jÃ ", "Planifiez vos repas selon votre budget en DH et ce que vous avez dÃ©jÃ "],
    ["-35% de gaspillage", "-35% de gaspillage"],
    ["Cuisine marocaine & internationale", "Cuisine marocaine & internationale"],
    ["Des recettes adaptÃ©es Ã  votre profil", "Des recettes adaptÃ©es Ã  votre profil"],
    ["Allergies, prÃ©fÃ©rences et objectifs respectÃ©s dans chaque suggestion", "Allergies, prÃ©fÃ©rences et objectifs respectÃ©s dans chaque suggestion"],
    ["stat2: \"DÃ¨s 6 DH / portion\"", "stat2: \"Dés 6 DH / portion\""],
    ["badge3: \"MarchÃ© marocain intelligent\"", "badge3: \"Marché marocain intelligent\""],
    ["title3: \"Comparez les prix et optimisez vos courses\"", "title3: \"Comparez les prix et optimisez vos courses\""],
    ["subtitle3: \"Marjane, Carrefour, BIM et plus â€” votre panier au meilleur prix.\"", "subtitle3: \"Marjane, Carrefour, BIM et plus — votre panier au meilleur prix.\""],
    ["stat3: \"9 enseignes suivies\"", "stat3: \"9 enseignes suivies\""],
    
    // dashboard
    ["DÃ©pensÃ©", "Dépensé"],
    ["Gaspillage Ã©vitÃ©", "Gaspillage évité"],
    ["Repas planifiÃ©s", "Repas planifiés"],
    ["Produits Ã  utiliser en prioritÃ©", "Produits à utiliser en priorité"],
    ["Petit-dÃ©jeuner", "Petit-déjeuner"],
    ["DÃ©jeuner", "Déjeuner"],
    ["DÃ®ner", "Dîner"],
    ["Recettes faciles Ã©tudiants", "Recettes faciles étudiants"],
    ["VÃ©gÃ©tarien uniquement", "Végétarien uniquement"],
    ["GÃ©nÃ©rer un plan intelligent (7j)", "Générer un plan intelligent (7j)"],
    ["GÃ©nÃ©rer depuis le plan", "Générer depuis le plan"],
];

for (const [broken, fixed] of replacements) {
    const regex = new RegExp(broken, 'g');
    content = content.replace(regex, fixed);
}

fs.writeFileSync('src/i18n/locales/fr.ts', content, 'utf-8');
console.log("French locale encoding fixes applied!");