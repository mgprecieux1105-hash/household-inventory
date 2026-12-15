# Suivi des modules

Statuts : NOT STARTED · IN PROGRESS · IMPLEMENTED · TESTED · VALIDATED · BLOCKED

| # | Module | Statut | Remarques |
| --- | --- | --- | --- |
| — | Design system | IMPLEMENTED | Jetons, thème clair/sombre, composants de base, contrastes AA testés |
| 0 | Socle (projet, CI, déploiement) | IN PROGRESS | Dépôt, CI, version web et base Supabase (Paris) en place ; premier APK Android en attente |
| 1 | Authentification | IMPLEMENTED | Connexion, inscription avec confirmation d'e-mail, mot de passe oublié, déconnexion, aiguillage des écrans ; tests unitaires et parcours web simulé |
| 2 | Foyers | IMPLEMENTED | Création, liste, membres, quitter/retirer, invitation par lien (copier/partager), rejoindre même sans être connecté ; parcours web simulé |
| 3 | Rôles et permissions | IN PROGRESS | Base testée ; choix du rôle à l'invitation. Reste : changer un rôle, transférer la propriété, révoquer une invitation |
| 4 | Tableau de bord | IMPLEMENTED | Accueil du foyer : chiffres clés, alertes (périmés, bientôt périmés, à racheter, inventaire), activité récente ; parcours web simulé |
| 5 | Inventaire | IMPLEMENTED | Produits (catégorie, emplacement, unité, péremption, stock minimum, note), recherche, filtres, +/− optimiste et idempotent, correction, « tout jeter », historique, suppression journalisée |
| 6 | Quantités intelligentes | IN PROGRESS | Pas adapté à l'unité (1, 100 g, 0,5 kg…), stock minimum et alerte « à racheter » |
| 7 | Consommation | IMPLEMENTED | Retrait en un geste, motif consommé/jeté/correction/inventaire tracé, statistiques |
| 8 | Inventaire périodique | IMPLEMENTED | Session par foyer, comptage à plusieurs (hors ligne possible), validation qui corrige le stock, fréquence et rappel ; tests base + parcours web |
| 9 | Listes de courses | IMPLEMENTED | Liste partagée, ajout manuel ou automatique (stock bas), cocher et ranger dans le stock, vider le panier |
| 10 | Historique et statistiques | IMPLEMENTED | Activité récente, statistiques 7/30/90 jours calculées par la base |
| 11 | Notifications | IMPLEMENTED | Android : rappels locaux (péremption, à racheter, inventaire). iPhone (web) : alertes dans l'app ; les notifications push iPhone demanderaient un serveur d'envoi (non fait) |
| 12 | Administration | IN PROGRESS | Suppression de compte faite ; export des données à venir |
| 13 | Mode hors ligne | IMPLEMENTED | Cache local 7 jours, gestes en attente rejoués au retour du réseau, PWA ouvrable sans réseau |

Aucun module n'est VALIDATED : la validation se fait sur les deux téléphones de référence.
