# Audience TV+ Afrique

## Déjà disponible
Le tableau de bord /admin-v2/audience affiche les lectures cumulées des articles publiés via la fonction SQL tvplus_audience_history, avec les signatures historiques. Ces compteurs ne représentent pas des visiteurs uniques. Les permissions settings.manage ou articles.review sont requises.

## Activation GA4
1. Créer une propriété Web GA4 pour https://www.tvplusafrique.com, fuseau Africa/Libreville.
2. Désactiver les mesures améliorées automatiques (notamment les changements d'historique et les clics sortants) pour éviter les doublons et limiter les données envoyées. Les pages et clics sont suivis explicitement.
3. Renseigner NEXT_PUBLIC_GA4_MEASUREMENT_ID (G-...) sur Vercel.
4. Activer Google Analytics Data API dans un projet Google Cloud, créer un compte de service de lecture, lui donner le rôle Lecteur sur la propriété GA4.
5. Renseigner GA4_PROPERTY_ID (numérique), GA4_CLIENT_EMAIL et GA4_PRIVATE_KEY dans les variables serveur de Vercel. Ne jamais placer la clé privée dans un fichier public, le dépôt ou une variable NEXT_PUBLIC.
6. Redéployer. Vérifier les événements dans DebugView/Temps réel après consentement, puis les rapports dans l'administration. Les rapports standards peuvent être différés.
7. Compléter la politique de confidentialité avec les informations relatives à Google Analytics, les finalités, la durée de conservation et les choix du visiteur. Le chargement de la balise est conditionné à un accord explicite, la publicité personnalisée est désactivée.

Événements: tvplus_article_click, tvplus_menu_click, tvplus_link_click, tvplus_ad_click, tvplus_ad_impression. Les impressions sont des affichages suivis lorsque le carrousel est visible pendant au moins une seconde, et non des impressions certifiées publicitaires. Les mesures ne couvrent pas les visiteurs ayant refusé le suivi ou bloqué les scripts. Les rapports sont mis en cache 60 secondes. L'historique de visiteurs avant activation ne peut pas être reconstruit à partir des lectures.

Documentation: https://developers.google.com/analytics/devguides/reporting/data/v1/quickstart
