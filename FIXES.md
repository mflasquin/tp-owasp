# FIXES.md — Corrections des vulnérabilités

Ce document détaille les corrections à apporter au code pour éliminer chaque vulnérabilité intentionnellement introduite.

---

## A01 — Broken Access Control

### 1. IDOR sur `/profile/:id`
**Fichier :** `src/routes/profile.js` — ligne 9

**Problème :** n'importe quel utilisateur peut consulter le profil de n'importe qui en changeant l'`id` dans l'URL. Aucune vérification que l'utilisateur connecté est autorisé.

**Correction :** vérifier que l'utilisateur connecté est soit le propriétaire du profil, soit un admin.

```js
// AVANT
router.get('/profile/:id', async (req, res) => {
  const userId = req.params.id;
  // ...aucune vérification...
```

```js
// APRÈS
router.get('/profile/:id', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  const userId = req.params.id;
  if (String(req.session.user.id) !== String(userId) && req.session.user.role !== 'admin') {
    return res.status(403).send('Accès refusé.');
  }
  // ...
```

---

### 2. Bypass admin via paramètre URL
**Fichier :** `src/routes/admin.js` — ligne 6

**Problème :** le rôle est lu depuis `req.query.role`, ce qui permet à n'importe qui d'accéder à `/admin?role=admin`.

**Correction :** ne jamais lire le rôle depuis l'URL, uniquement depuis la session.

```js
// AVANT
const role = req.query.role || (req.session.user ? req.session.user.role : 'user');
```

```js
// APRÈS
if (!req.session.user || req.session.user.role !== 'admin') {
  return res.status(403).render('admin', { denied: true, users: [], posts: [], comments: [] });
}
```

---

### 3. Path Traversal sur `/tools/file`
**Fichier :** `src/routes/tools.js` — ligne 46

**Problème :** le paramètre `name` est concaténé à `/var/www/` sans normalisation. Un chemin comme `../etc/passwd` permet de lire n'importe quel fichier du système.

**Correction :** utiliser `path.resolve()` et vérifier que le chemin résolu reste dans le dossier autorisé.

```js
// AVANT
const filePath = '/var/www/' + name;
```

```js
// APRÈS
const BASE_DIR = '/var/www/html';
const filePath = path.resolve(BASE_DIR, name);
if (!filePath.startsWith(BASE_DIR + path.sep)) {
  return res.render('tools', { ..., error: 'Chemin non autorisé.' });
}
```

---

## A02 — Cryptographic Failures

### 4. Mots de passe stockés en clair
**Fichier :** `src/routes/auth.js` — lignes 35 et 14

**Problème :** les mots de passe sont insérés en BDD tels quels et comparés en clair dans le `SELECT`.

**Correction :** hasher avec `bcrypt` à l'inscription, et utiliser `bcrypt.compare()` à la connexion.

```bash
npm install bcrypt
```

```js
// AVANT — register (auth.js ligne 35)
const query = `INSERT INTO users (..., password, ...) VALUES (..., '${password}', ...)`;
```

```js
// APRÈS — register
const bcrypt = require('bcrypt');
const hash = await bcrypt.hash(password, 12);
await db.query('INSERT INTO users (username, email, password, bio) VALUES (?, ?, ?, ?)',
  [username, email, hash, bio || '']);
```

```js
// AVANT — login (auth.js ligne 14)
const query = `SELECT * FROM users WHERE email='${email}' AND password='${password}'`;
const [rows] = await db.query(query);
if (rows.length > 0) { ... }
```

```js
// APRÈS — login
const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
if (rows.length > 0 && await bcrypt.compare(password, rows[0].password)) { ... }
```

---

### 5. Cookie de session accessible via JavaScript
**Fichier :** `src/server.js` — ligne 26

**Problème :** `httpOnly: false` permet à un script malveillant (XSS) de lire le cookie de session.

**Correction :**

```js
// AVANT
cookie: { httpOnly: false, secure: false }
```

```js
// APRÈS
cookie: { httpOnly: true, secure: process.env.NODE_ENV === 'production' }
```

---

### 6. Secret de session faible
**Fichier :** `src/server.js` — ligne 22

**Problème :** le secret `'secret123'` est trivial à deviner ou à trouver dans le dépôt Git.

**Correction :** utiliser une variable d'environnement avec une valeur longue et aléatoire.

```js
// AVANT
secret: 'secret123',
```

```js
// APRÈS
secret: process.env.SESSION_SECRET, // ex: openssl rand -hex 64
```

---

## A03 — Injection

### 7. SQL Injection — login et register
**Fichier :** `src/routes/auth.js` — lignes 14 et 35

**Problème :** les paramètres utilisateur sont concaténés directement dans les requêtes SQL.

**Correction :** utiliser des requêtes paramétrées avec des placeholders `?`.

```js
// AVANT
const query = `SELECT * FROM users WHERE email='${email}' AND password='${password}'`;
```

```js
// APRÈS
const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
```

```js
// AVANT
const query = `INSERT INTO users (username, email, password, bio) VALUES ('${username}', '${email}', '${password}', '${bio || ''}')`;
```

```js
// APRÈS
await db.query('INSERT INTO users (username, email, password, bio) VALUES (?, ?, ?, ?)',
  [username, email, hashedPassword, bio || '']);
```

---

### 8. SQL Injection — recherche, posts, commentaires, profil
**Fichiers :** `src/routes/search.js` ligne 11, `src/routes/posts.js` lignes 45, 53, 69, `src/routes/profile.js` lignes 9 et 15

**Même correction dans tous les cas :** remplacer la concaténation par des placeholders `?`.

```js
// Exemples

// search.js
await db.query(
  'SELECT posts.*, users.username FROM posts JOIN users ON posts.user_id = users.id WHERE posts.title LIKE ? OR posts.content LIKE ?',
  [`%${q}%`, `%${q}%`]
);

// posts.js — /post/:id
await db.query(
  'SELECT posts.*, users.username, users.avatar_url FROM posts JOIN users ON posts.user_id = users.id WHERE posts.id = ?',
  [postId]
);

// posts.js — commentaire
await db.query(
  'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)',
  [postId, userId, content]
);

// profile.js
await db.query('SELECT * FROM users WHERE id = ?', [userId]);
```

---

### 9. Login via paramètres GET
**Fichier :** `src/routes/posts.js` — lignes 8–23

**Problème :** les identifiants passés en GET apparaissent dans les logs serveur, l'historique du navigateur, les en-têtes `Referer` et les proxies.

**Correction :** supprimer entièrement ce bloc. La connexion doit passer uniquement par `POST /login`.

```js
// SUPPRIMER ce bloc dans GET /
if (req.query.email && req.query.password) {
  // ...
}
```

---

### 10. XSS Stored dans les commentaires
**Fichier :** `src/views/post.ejs` — ligne 46

**Problème :** `<%-` en EJS affiche le contenu HTML brut sans échappement. Un commentaire contenant `<script>alert(document.cookie)</script>` s'exécute dans le navigateur de tous les visiteurs.

**Correction :** remplacer `<%-` par `<%=` qui échappe automatiquement les caractères spéciaux HTML.

```html
<!-- AVANT -->
<div class="small"><%- comment.content %></div>
```

```html
<!-- APRÈS -->
<div class="small"><%= comment.content %></div>
```

---

### 11. Command Injection sur `/tools/ping`
**Fichier :** `src/routes/tools.js` — ligne 16

**Problème :** la valeur de `host` est insérée directement dans une commande shell. Un payload comme `8.8.8.8; cat /etc/passwd` exécute des commandes arbitraires.

**Correction :** valider `host` avec une expression régulière stricte qui n'accepte que des noms d'hôtes ou adresses IP valides, puis éviter `exec()` au profit de `execFile()` qui ne passe pas par le shell.

```js
// AVANT
const cmd = `ping -c 3 ${host}`;
exec(cmd, { timeout: 10000 }, callback);
```

```js
// APRÈS
const { execFile } = require('child_process');
const HOSTNAME_RE = /^[a-zA-Z0-9.\-]{1,253}$/;
if (!HOSTNAME_RE.test(host)) {
  return res.render('tools', { ..., error: 'Hôte invalide.' });
}
execFile('ping', ['-c', '3', host], { timeout: 10000 }, callback);
```

---

## A04 — Insecure Design

### 12. Validation uniquement côté client
**Fichier :** `src/routes/auth.js`

**Problème :** les attributs `required` et `minlength` des formulaires HTML sont ignorables via curl ou les outils de développement. Aucune validation n'est effectuée côté serveur.

**Correction :** vérifier les champs obligatoires et les contraintes de longueur dans les routes.

```js
// APRÈS — dans POST /register
if (!username || !email || !password) {
  return res.render('register', { error: 'Tous les champs sont obligatoires.' });
}
if (password.length < 8) {
  return res.render('register', { error: 'Le mot de passe doit contenir au moins 8 caractères.' });
}
```

---

## A05 — Security Misconfiguration

### 13. Stack traces exposées en HTTP 500
**Fichiers :** `src/routes/auth.js`, `posts.js`, `profile.js`, `admin.js`, `tools.js` — tous les blocs `catch`

**Problème :** `err.stack` retourné dans la réponse HTTP expose la structure interne de l'application (chemins, versions, logique).

**Correction :** logger l'erreur en interne et retourner un message générique.

```js
// AVANT
res.status(500).send(`<pre>${err.stack}</pre>`);
```

```js
// APRÈS
console.error(err);
res.status(500).send('Une erreur interne est survenue.');
```

---

### 14. Absence de headers de sécurité HTTP
**Fichier :** `src/server.js`

**Problème :** sans headers comme `Content-Security-Policy`, `X-Frame-Options` ou `X-Content-Type-Options`, le navigateur est exposé à plusieurs classes d'attaques.

**Correction :** installer et activer `helmet`.

```bash
npm install helmet
```

```js
// APRÈS — dans server.js, avant les routes
const helmet = require('helmet');
app.use(helmet());
```

---

## A06 — Vulnerable and Outdated Components

### 15. Dépendance axios vulnérable
**Fichier :** `src/package.json` — ligne 6

**Problème :** `axios@0.21.1` est affecté par la CVE-2021-3749 (ReDoS sur les en-têtes HTTP).

**Correction :**

```bash
npm install axios@latest
```

---

## A07 — Identification and Authentication Failures

### 16. Session non détruite à la déconnexion
**Fichier :** `src/routes/auth.js` — ligne 45

**Problème :** mettre `req.session.user = null` laisse la session active en mémoire. Le cookie reste valide et peut être réutilisé.

**Correction :** appeler `session.destroy()` pour invalider complètement la session côté serveur.

```js
// AVANT
req.session.user = null;
res.redirect('/');
```

```js
// APRÈS
req.session.destroy(() => {
  res.clearCookie('connect.sid');
  res.redirect('/');
});
```

---

## A08 — Software and Data Integrity Failures

### 17. Absence de protection CSRF
**Fichiers :** tous les formulaires POST (`/login`, `/register`, `/post/:id/comment`)

**Problème :** sans token CSRF, un site tiers peut soumettre des formulaires à la place de l'utilisateur connecté.

**Correction :** utiliser le package `csrf-csrf` et inclure le token dans chaque formulaire.

```bash
npm install csrf-csrf
```

```js
// Dans server.js
const { doubleCsrf } = require('csrf-csrf');
const { generateToken, doubleCsrfProtection } = doubleCsrf({ getSecret: () => process.env.SESSION_SECRET });
app.use(doubleCsrfProtection);
app.use((req, res, next) => { res.locals.csrfToken = generateToken(req, res); next(); });
```

```html
<!-- Dans chaque formulaire EJS -->
<input type="hidden" name="_csrf" value="<%= csrfToken %>">
```

---

## A09 — Security Logging and Monitoring Failures

### 18. Mots de passe loggés en console
**Fichiers :** `src/routes/auth.js` lignes 12 et 98, `src/routes/posts.js` ligne 11

**Problème :** les mots de passe en clair apparaissent dans les logs applicatifs et potentiellement dans les logs Docker, accessibles à tout administrateur système.

**Correction :** supprimer les mots de passe des messages de log.

```js
// AVANT
console.log(`[LOGIN] email=${email} password=${password}`);
```

```js
// APRÈS
console.log(`[LOGIN] email=${email}`);
```

---

## A10 — Server-Side Request Forgery (SSRF)

### 19. SSRF sur `/tools/fetch`
**Fichier :** `src/routes/tools.js` — ligne 31

**Problème :** `axios.get(url)` sans validation permet de cibler des services internes (`http://localhost:3000`, `http://169.254.169.254/` pour les métadonnées cloud, ou d'autres machines du réseau Docker).

**Correction :** valider le schéma de l'URL, résoudre l'adresse IP et bloquer les plages privées.

```js
// APRÈS
const { URL } = require('url');
const dns = require('dns').promises;
const net = require('net');

function isPrivateIP(ip) {
  return /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|::1$|fd)/.test(ip);
}

router.get('/tools/fetch', async (req, res) => {
  let parsed;
  try { parsed = new URL(req.query.url || ''); } catch {
    return res.render('tools', { ..., error: 'URL invalide.' });
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return res.render('tools', { ..., error: 'Protocole non autorisé.' });
  }
  const addresses = await dns.resolve4(parsed.hostname).catch(() => []);
  if (addresses.some(isPrivateIP)) {
    return res.render('tools', { ..., error: 'Cible non autorisée.' });
  }
  // ...axios.get(...)
});
```

---

## Récapitulatif

| # | Catégorie OWASP | Fichier(s) concerné(s) | Fix principal |
|---|----------------|----------------------|---------------|
| 1 | A01 IDOR | `routes/profile.js` | Vérifier `session.user.id === userId` |
| 2 | A01 Bypass admin | `routes/admin.js` | Ne lire le rôle que depuis la session |
| 3 | A01 Path Traversal | `routes/tools.js` | `path.resolve()` + vérification préfixe |
| 4 | A02 Passwords en clair | `routes/auth.js` | `bcrypt.hash()` / `bcrypt.compare()` |
| 5 | A02 Cookie httpOnly | `server.js` | `httpOnly: true` |
| 6 | A02 Secret faible | `server.js` | Variable d'environnement aléatoire |
| 7 | A03 SQLi auth | `routes/auth.js` | Requêtes paramétrées `?` |
| 8 | A03 SQLi autres | `routes/posts.js`, `profile.js`, `search.js` | Requêtes paramétrées `?` |
| 9 | A03 Login GET | `routes/posts.js` | Supprimer le bloc GET login |
| 10 | A03 XSS Stored | `views/post.ejs` | `<%=` à la place de `<%-` |
| 11 | A03 Command Injection | `routes/tools.js` | Regex + `execFile()` |
| 12 | A04 Validation serveur | `routes/auth.js` | Validation explicite des champs |
| 13 | A05 Stack traces | tous les `catch` | Message générique + `console.error` |
| 14 | A05 Headers HTTP | `server.js` | `helmet()` |
| 15 | A06 axios CVE | `package.json` | `npm install axios@latest` |
| 16 | A07 Session logout | `routes/auth.js` | `session.destroy()` |
| 17 | A08 CSRF | tous les formulaires | `csrf-csrf` + token caché |
| 18 | A09 Password logging | `routes/auth.js`, `posts.js` | Retirer le mot de passe des logs |
| 19 | A10 SSRF | `routes/tools.js` | Validation URL + blocage IPs privées |
