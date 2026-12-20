# Corrections fonctionnelles

| Module | Fichiers et API | État |
|---|---|---|
| Authentification et profil | `server/routes/auth.ts`, `src/pages/AuthPages.tsx`, `src/context/AuthContext.tsx`, `/auth/*` | Inscription sans vérification, préférences persistées et lien de récupération à usage unique. Envoi réel à configurer avec Resend. |
| Allergies et planning | `server/services/foodSafety.ts`, `server/routes/app.ts`, `/meal-plans/*` | Contrôle des ingrédients et catégories côté serveur. Validation exhaustive des allergènes composés à compléter. |
| Recettes | `src/pages/app/RecipesPage.tsx`, `/recipes` | Filtres existants conservés, noms canoniques pour les courses. Images individuelles à vérifier. |
| Inventaire et courses | `server/routes/app.ts`, `server/services/units.ts`, `server/db.ts`, `/inventory`, `/shopping-lists/*` | Conversion des unités compatibles et régénération des besoins sans cumul. Deux colonnes de suivi ajoutées à SQLite. |
| Assistant | `server/services/aiAssistant.ts`, `/ai/chat` | Suivi contextuel et clarification en cas de demande imprécise. Fournisseur externe non testé. |
| Marchés et administration | `server/routes/adminMarket.ts`, `server/seedMarket.ts`, `src/pages/app/AdminCatalog.tsx`, `/admin/catalog/*` | Catalogue administrable, historique des prix, données de démonstration classées estimées. |
| Notifications | `server/services/notifications.ts`, `/notifications` | Promotions vérifiées en cours et mises à jour de marchés fondées sur l’historique. |
| Langues | `src/components/ui/index.tsx`, `src/context/AuthContext.tsx`, `src/i18n/locales/*` | Synchronisation du choix avec le profil. Traduction exhaustive des textes intégrés aux pages encore à vérifier. |

Le logo reste inchangé. Les tests unitaires se lancent avec `node --import tsx --test tests/*.test.ts`. Les tests de bout en bout et les services externes restent à valider.
