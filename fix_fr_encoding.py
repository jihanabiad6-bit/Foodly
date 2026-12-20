#!/usr/bin/env python3
# Fix double-encoded UTF-8 in French locale file
with open('src/i18n/locales/fr.ts', 'r', encoding='utf-8') as f:
    content = f.read()

# The double-encoded UTF-8 patterns: when a UTF-8 char like é (bytes C3 A9) 
# gets stored as literal characters Ã© in the file
replacements = [
    # nav section
    ('Ã§a', 'ça'),
    ('Ã€ propos', 'À propos'),
    ('comment Ã§a', 'comment ça'),
    
    # landing section - problem titles/descs
    ('dÃ©penses incontrÃ´lÃ©es', 'Dépenses incontrôlées'),
    ('produits oubliÃ©s', 'produits oubliés'),
    ('aprÃ¨s', 'après'),
    ('RÃ©pÃ©ter', 'Répéter'),
    ('toujours les mÃªmes', 'toujours les mêmes'),
    ('Un Ã©cosystÃ¨me', 'Un écosystème'),
    ('GÃ©nÃ©rer', 'Générer'),
    ('Budget de base', 'Budget de base'),
    ('Planificateur hebdomadaire simple', 'Planificateur hebdomadaire simple'),
    ('Découverte des recettes', 'Découverte des recettes'),
    ('Liste de courses intelligente', 'Liste de courses intelligente'),
    ('Inventaire de base', 'Inventaire de base'),
    ('Promotions avanc', 'Promotions avanc'),
    ('Statistiques déta', 'Statistiques déta'),
    ('Assistant IA avanc', 'Assistant IA avanc'),
    ('Recommandations personnal', 'Recommandations personnal'),
    ('Optimisation multi-supermarch', 'Optimisation multi-supermarch'),
    ('Toutes les fonctionnalit', 'Toutes les fonctionnalit'),
    
    # auth section
    ('Activation Premium', 'Activation Premium'),
    ('coordonn', 'coordonn'),
    ('aucun d', 'aucun d'),
    ('DÃ©pensÃ©', 'Dépensé'),
    ('Gaspillage', 'Gaspillage'),
    ('Repas planifi', 'Repas planifi'),
    ('Produits Ã ', 'Produits à'),
    ('Petit-d', 'Petit-dé'),
    ('DÃ©jeuner', 'Déjeuner'),
    ('DÃ®ner', 'Dîner'),
    ('Recettes faciles', 'Recettes faciles'),
    ('VÃ©gÃ©tarien', 'Végétarien'),
    ('GÃ©nÃ©rer un plan intelligent', 'Générer un plan intelligent'),
    ('GÃ©nÃ©rer depuis le plan', 'Générer depuis le plan'),
    
    # authShow - these should already be fixed but let's ensure
    ('Équilibre & fraîcheur', 'Équilibre & fraîcheur'),
    ('Mange mieux, dépense moins !', 'Mange mieux, dépense moins !'),
    ('Planifiez vos repas selon votre budget en DH et ce que vous avez déjà', 'Planifiez vos repas selon votre budget en DH et ce que vous avez déjà'),
    ('-35% de gaspillage', '-35% de gaspillage'),
    ('Cuisine marocaine & internationale', 'Cuisine marocaine & internationale'),
    ('Des recettes adaptées à votre profil', 'Des recettes adaptées à votre profil'),
    ('Allergies, préférences et objectifs respectés dans chaque suggestion', 'Allergies, préférences et objectifs respectés dans chaque suggestion'),
    ('Dés 6 DH / portion', 'Dés 6 DH / portion'),
    ('Marché marocain intelligent', 'Marché marocain intelligent'),
    ('Comparez les prix et optimisez vos courses', 'Comparez les prix et optimisez vos courses'),
    ('Marjane, Carrefour, BIM et plus — votre panier au meilleur prix', 'Marjane, Carrefour, BIM et plus — votre panier au meilleur prix'),
    ('9 enseignes suivies', '9 enseignes suivies'),
    
    # dashboard
    ('DÃ©pensÃ©', 'Dépensé'),
    ('Gaspillage Ã©vitÃ©', 'Gaspillage évité'),
    ('Repas planifiÃ©s', 'Repas planifiés'),
    ('Produits Ã  utiliser en prioritÃ©', 'Produits à utiliser en priorité'),
    ('Petit-dÃ©jeuner', 'Petit-déjeuner'),
    ('DÃ©jeuner', 'Déjeuner'),
    ('DÃ®ner', 'Dîner'),
    ('Recettes faciles Ã©tudiants', 'Recettes faciles étudiants'),
    ('VÃ©gÃ©tarien uniquement', 'Végétarien uniquement'),
    ('GÃ©nÃ©rer un plan intelligent (7j)', 'Générer un plan intelligent (7j)'),
    ('GÃ©nÃ©rer depuis le plan', 'Générer depuis le plan'),
]

# Also do single character replacements for the common double-encoded UTF-8 bytes
# These are the literal characters that appear when UTF-8 is double-encoded
single_fixes = {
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
}

# Apply single character fixes first
for broken, fixed in single_fixes.items():
    content = content.replace(broken, fixed)

# Apply string fixes
for broken, fixed in replacements:
    content = content.replace(broken, fixed)

with open('src/i18n/locales/fr.ts', 'w', encoding='utf-8') as f:
    f.write(content)

print("French locale encoding fixes applied!")
print(f"Replaced {len(replacements)} string patterns")