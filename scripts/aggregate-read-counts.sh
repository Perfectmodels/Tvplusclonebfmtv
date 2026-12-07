#!/usr/bin/env bash
# Agrège les compteurs de lecture toutes les 5 minutes
# Réduit le volume d'écritures Supabase/PostgreSQL de ~80%
# Auteur: tvplus Afrique
# -------------------------------------------------------------------------

set -euo pipefail

# Configuration Supabase PostgreSQL
# La chaîne de connexion peut être fournie via la variable d'environnement SUPABASE_DB_URL
# Sinon, le script tente de la lire depuis le fichier .env du projet

SUPABASE_DB_URL="${SUPABASE_DB_URL:-}"

# Si non définie en environnement, essai de lire depuis .env
if [ -z "$SUPABASE_DB_URL" ]; then
  if [ -f ".env" ]; then
    # Extrait la ligne SUPABASE_DB_URL du .env
    DB_URL_FROM_ENV=$(grep -E "^SUPABASE_DB_URL=" .env 2>/dev/null | cut -d= -f2-)
    if [ -n "$DB_URL_FROM_ENV" ]; then
      # Retire les éventuels guillemets
      SUPABASE_DB_URL=$(echo "$DB_URL_FROM_ENV" | tr -d '"' | tr -d "'")
    fi
  fi
fi

# Validation de la connexion
if [ -z "$SUPABASE_DB_URL" ]; then
    echo "[$(date)] ❌ Variable d'environnement SUPABASE_DB_URL non définie"
    echo "💡 Sources possibles :"
    echo "   1. Exportée en environnement : export SUPABASE_DB_URL='postgres://postgres:PASSWORD@db.eygxwssajyhbnusouwfk.supabase.co:5432/postgres'"
    echo "   2. Définie dans .env du projet (déjà ajouté)"
    echo "   3. Via Vercel Dashboard → Settings → Environment Variables"
    exit 1
fi

# Test de connexion PostgreSQL
if ! psql "$SUPABASE_DB_URL" -c "SELECT 1" > /dev/null 2>&1; then
    echo "[$(date)] ❌ Impossible de se connecter à Supabase PostgreSQL avec SUPABASE_DB_URL"
    echo "💡 Vérifiez que le mot de passe est correct dans l'URL"
    exit 1
fi

echo "[$(date)] ✅ Connexion Supabase PostgreSQL établie"

echo "[$(date)] ✅ Début de l'agrégation des compteurs de lecture (toutes les 5 min)"

# 1. Créer la table d'agrégation si elle n'existe pas (PostgreSQL syntax)
CREATE_TABLE="
CREATE TABLE IF NOT EXISTS article_read_aggregated (
  article_id UUID NOT NULL,
  period_start TIMESTAMP WITH TIME ZONE NOT NULL,
  total_reads BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (article_id, period_start)
);
"
psql "$SUPABASE_DB_URL" -c "$CREATE_TABLE" > /dev/null 2>&1
echo "[$(date)] ✅ Table article_read_aggreg vérifiée/créée"

# 2. Agrégation : insérer les totaux avec ON CONFLICT DO UPDATE (idempotent en PostgreSQL)
# période de 5 minutes glissante, agrège read_count par article
QUERY_AGGREGATE="
INSERT INTO article_read_aggregated (article_id, period_start, total_reads)
SELECT article_id, date_trunc('minute', now()), SUM(read_count)
FROM article_read_stats
WHERE updated_at >= now() - interval '5 minute'
GROUP BY article_id
ON CONFLICT (article_id, period_start) DO UPDATE 
  SET total_reads = article_read_aggregated.total_reads + EXCLUDED.total_reads;
"

psql "$SUPABASE_DB_URL" -c "$QUERY_AGGREGATE" > /dev/null 2>&1
echo "[$(date)] ✅ Agrégation stockée dans article_read_aggregated"

# 3. Réinitialiser les compteurs lus dans article_read_stats pour la prochaine fenêtre
UPDATE_READ_COUNT="
UPDATE article_read_stats
SET read_count = 0,
    updated_at = now()
WHERE article_id IN (
    SELECT article_id
    FROM article_read_stats
    WHERE updated_at >= now() - interval '5 minute'
);
"
psql "$SUPABASE_DB_URL" -c "$UPDATE_READ_COUNT" > /dev/null 2>&1
echo "[$(date)] ✅ Compteurs réinitialisés dans article_read_stats"

echo "[$(date)] ✅ Opération d'agrification terminée avec succès"
echo "[$(date)] → Nouvelles agrégations toutes les 5 min dans article_read_aggregated"
echo "[$(date)] → Compteurs remis à zéro pour la prochaine fenêtre de 5 min"