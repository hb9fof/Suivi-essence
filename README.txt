MON SUIVI CARBURANT — VERSION 1.0

Cette application est une PWA statique. Les données sont enregistrées localement dans IndexedDB sur l'appareil et le navigateur utilisés.
Aucune synchronisation cloud, aucun compte, aucun serveur de données.

FONCTIONS
- Tableau de bord
- Enregistrement de pleins complets et partiels
- Calcul du prix au litre
- Consommation calculée entre pleins complets successifs
- Historique modifiable et supprimable
- Statistiques et graphiques
- Export / import JSON

IMPORTANT
- L'application doit être hébergée en HTTPS pour être installée comme PWA sur iPhone.
- Pour la publication gratuite, utiliser GitHub Pages.
- Sur iPhone, ouvrir le site dans Safari puis Partager > Ajouter à l'écran d'accueil.
- Les données restent propres à cet appareil / navigateur. Exporter régulièrement une sauvegarde.
- Ne pas effacer les données de site Safari sans avoir exporté une sauvegarde.
- Les fichiers sont fournis comme base de départ et doivent être testés sur l'iPhone avant d'y stocker des données importantes.

CALCUL
Entre deux pleins complets, le calcul additionne les litres des ravitaillements intervenus après le plein complet précédent, y compris le plein complet de fin d'intervalle, puis divise par la distance entre les deux kilométrages.

Version 1.2 : gestion des mises à jour dans Options. Pour chaque future publication, changer le numéro du cache dans sw.js et le numéro affiché dans index.html.

Version 1.3 : Google Drive facultatif, autorisation drive.file, sauvegarde automatique pendant la session autorisée, 10 copies récentes, restauration manuelle. Reconnexion nécessaire après expiration.
