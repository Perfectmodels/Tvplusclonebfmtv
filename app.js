'use strict';

/**
 * Point d'entree Passenger pour l'hebergement mutualise LWS cPanel.
 *
 * Dans "Setup Node.js App", definir "Application startup file" sur app.js.
 * Compiler l'application avec "npm run build" AVANT le redemarrage.
 * Passenger pilote le processus et intercepte server.listen().
 */
const http = require('node:http');
const next = require('next');

const publicHosts = new Set((process.env.LWS_PUBLIC_HOSTS || '')
  .split(',').map(host => host.trim().toLowerCase()).filter(Boolean));
const options = { dev: false, dir: __dirname };
if (publicHosts.size) {
  const { config } = require('./.next/required-server-files.json');
  options.conf = { ...config, experimental: { ...config.experimental, trustHostHeader: true } };
}
const app = next(options);
const handle = app.getRequestHandler();

app.prepare()
  .then(() => {
    const server = http.createServer((req, res) => {
      if (publicHosts.size) {
        const host = req.headers.host?.toLowerCase();
        if (!publicHosts.has(host)) {
          res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Hôte non autorisé');
          return;
        }
        // Apache termine TLS. Seul le Host explicite et autorisé détermine l’origine.
        req.headers.host = host;
        req.headers['x-forwarded-host'] = host;
        req.headers['x-forwarded-proto'] = 'https';
        req.headers['x-forwarded-port'] = '443';
      }
      Promise.resolve(handle(req, res)).catch((error) => {
        console.error('[LWS] Erreur pendant la requete :', error);
        if (!res.headersSent) {
          res.statusCode = 500;
          res.end('Internal Server Error');
        } else {
          res.destroy(error);
        }
      });
    });

    server.listen(process.env.PORT || 3000, () => {
      console.log('[LWS] Next.js est pret (Passenger / production).');
    });
  })
  .catch((error) => {
    console.error('[LWS] Echec de demarrage Next.js :', error);
    process.exit(1);
  });
