# Données personnelles (RGPD)

Ce document décrit les traitements ; il ne vaut pas attestation de conformité. Les points marqués « à valider » demandent une décision humaine.

## Données collectées (état actuel)

| Donnée | Finalité | Stockage | Conservation |
| --- | --- | --- | --- |
| E-mail, mot de passe (haché par Supabase Auth) | Connexion | Supabase, Paris | Jusqu'à suppression du compte |
| Nom affiché | Identifier les membres d'un foyer | `profiles` | Jusqu'à suppression du compte |
| Appartenance aux foyers, rôles | Contrôle d'accès | `household_members` | Durée de vie du foyer |
| E-mail invité | Envoyer et vérifier une invitation | `household_invitations` | À purger 30 jours après expiration (à implémenter) |
| Journal d'audit | Sécurité, traçabilité | `audit_logs` | 12 mois proposés (à valider) |

Cache hors ligne : une copie des données du foyer est gardée sur l'appareil (AsyncStorage sur Android, localStorage sur le web) 7 jours au plus, effacée à la déconnexion et à la suppression du compte. Les réglages de rappels restent sur l'appareil.

Aucune donnée de localisation, aucun traceur publicitaire, aucune analyse tierce.

## Cadre

Avec 2 utilisateurs d'un même foyer, l'usage relève probablement de l'exemption « activité strictement personnelle ou domestique ». Si d'autres foyers rejoignent l'app, le RGPD s'applique pleinement.

## À faire

- [ ] Export des données d'un utilisateur (phase administration)
- [x] Suppression de compte (`delete_my_account`) : compte, profil, appartenances supprimés ; propriété transférée au membre de plus haut rang, ou foyer supprimé si seul ; historique et journal anonymisés ; cache et rappels effacés sur l'appareil
- [ ] Purge automatique des invitations expirées et des journaux anciens
- [ ] Accepter les DPA de Supabase et Vercel (à valider)
- [ ] Rédiger la notice d'information affichée dans l'app (à valider)
- [ ] Procédure en cas de violation de données (à valider)
