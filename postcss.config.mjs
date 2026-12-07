// Ce projet n'utilise pas de plugin PostCSS.
// Ce fichier explicite empêche Next.js de remonter jusqu'à un éventuel
// postcss.config.mjs présent dans le dossier parent sur l'hébergement LWS.
const config = {
  plugins: {},
};

export default config;
