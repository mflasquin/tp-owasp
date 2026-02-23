const express = require('express');
const session = require('express-session');
const mysql = require('mysql2/promise');
const { exec } = require('child_process');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const app = express();

// A05 : Aucun header de sécurité (pas de helmet)
// A05 : Configuration minimale sans protection

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// A02 + A07 : Secret de session faible, cookie sans httpOnly
app.use(session({
  secret: 'secret123',
  resave: false,
  saveUninitialized: true,
  cookie: {
    httpOnly: false,  // A02 : Cookie accessible via JS (XSS)
    secure: false
  }
}));

// Connexion BDD
let db;
async function connectDb() {
  db = await mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'app_user',
    password: process.env.DB_PASSWORD || 'app_password',
    database: process.env.DB_NAME || 'app_db',
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10
  });
}

// Middleware pour passer l'utilisateur de session aux vues
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

// ─── GET / ─────────────────────────────────────────────────────────────────────
// Page principale : feed des posts + login inline via GET (A02 + A03)
app.get('/', async (req, res) => {
  // A02 + A03 : Credentials passés en GET, SQL injection directe
  if (req.query.email && req.query.password) {
    const email = req.query.email;
    const password = req.query.password;
    // A09 : Mot de passe loggé en console
    console.log(`[LOGIN ATTEMPT] email=${email} password=${password}`);
    try {
      // A03 : SQL Injection — concaténation directe
      const query = `SELECT * FROM users WHERE email='${email}' AND password='${password}'`;
      console.log(`[SQL] ${query}`);
      const [rows] = await db.query(query);
      if (rows.length > 0) {
        req.session.user = rows[0];
        return res.redirect('/');
      }
    } catch (err) {
      // A05 : Stack trace exposée
      return res.status(500).send(`<pre>${err.stack}</pre>`);
    }
  }

  try {
    const [posts] = await db.query(
      `SELECT posts.*, users.username, users.avatar_url
       FROM posts
       JOIN users ON posts.user_id = users.id
       ORDER BY posts.created_at DESC`
    );
    res.render('home', { posts });
  } catch (err) {
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

// ─── GET /login ────────────────────────────────────────────────────────────────
app.get('/login', (req, res) => {
  res.render('login', { error: null });
});

// ─── POST /login ───────────────────────────────────────────────────────────────
// A03 : SQL injection, A09 : password loggé
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  // A09 : Logging du mot de passe
  console.log(`[LOGIN] email=${email} password=${password}`);
  try {
    // A03 : SQL Injection directe
    const query = `SELECT * FROM users WHERE email='${email}' AND password='${password}'`;
    console.log(`[SQL] ${query}`);
    const [rows] = await db.query(query);
    if (rows.length > 0) {
      req.session.user = rows[0];
      return res.redirect('/');
    }
    res.render('login', { error: 'Email ou mot de passe incorrect.' });
  } catch (err) {
    // A05 : Stack trace HTTP 500
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

// ─── GET /register ─────────────────────────────────────────────────────────────
app.get('/register', (req, res) => {
  res.render('register', { error: null });
});

// ─── POST /register ────────────────────────────────────────────────────────────
// A02 : Mot de passe en clair, A03 : SQL injection
app.post('/register', async (req, res) => {
  const { username, email, password, bio } = req.body;
  try {
    // A02 : Mot de passe stocké en clair (pas de hashage)
    // A03 : SQL Injection directe
    const query = `INSERT INTO users (username, email, password, bio) VALUES ('${username}', '${email}', '${password}', '${bio || ''}')`;
    console.log(`[SQL] ${query}`);
    await db.query(query);
    res.redirect('/login');
  } catch (err) {
    res.render('register', { error: `Erreur : ${err.message}` });
  }
});

// ─── GET /logout ───────────────────────────────────────────────────────────────
// A07 : Session non détruite, juste user mis à null
app.get('/logout', (req, res) => {
  // A07 : Vulnérable — session.destroy() non appelé
  req.session.user = null;
  res.redirect('/');
});

// ─── GET /profile/:id ──────────────────────────────────────────────────────────
// A01 : IDOR — aucune vérification que l'utilisateur connecté = id demandé
app.get('/profile/:id', async (req, res) => {
  const userId = req.params.id;
  // A01 : IDOR — pas de vérification d'autorisation
  try {
    const [users] = await db.query(`SELECT * FROM users WHERE id = ${userId}`);
    if (users.length === 0) {
      return res.status(404).send('Utilisateur introuvable.');
    }
    const profileUser = users[0];
    const [posts] = await db.query(
      `SELECT * FROM posts WHERE user_id = ${userId} ORDER BY created_at DESC`
    );
    res.render('profile', { profileUser, posts });
  } catch (err) {
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

// ─── GET /post/:id ─────────────────────────────────────────────────────────────
// A03 : XSS stored — commentaires affichés sans échappement
app.get('/post/:id', async (req, res) => {
  const postId = req.params.id;
  try {
    const [posts] = await db.query(
      `SELECT posts.*, users.username, users.avatar_url
       FROM posts JOIN users ON posts.user_id = users.id
       WHERE posts.id = ${postId}`
    );
    if (posts.length === 0) return res.status(404).send('Post introuvable.');
    const post = posts[0];

    const [comments] = await db.query(
      `SELECT comments.*, users.username, users.avatar_url
       FROM comments JOIN users ON comments.user_id = users.id
       WHERE comments.post_id = ${postId}
       ORDER BY comments.created_at ASC`
    );
    res.render('post', { post, comments });
  } catch (err) {
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

// ─── POST /post/:id/comment ────────────────────────────────────────────────────
// A03 : XSS stored — contenu injecté en BDD sans sanitisation
app.post('/post/:id/comment', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  const postId = req.params.id;
  const { content } = req.body;
  const userId = req.session.user.id;
  try {
    // A03 : XSS stored + SQL injection
    const query = `INSERT INTO comments (post_id, user_id, content) VALUES (${postId}, ${userId}, '${content}')`;
    console.log(`[SQL] ${query}`);
    await db.query(query);
    res.redirect(`/post/${postId}`);
  } catch (err) {
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

// ─── GET /search ───────────────────────────────────────────────────────────────
// A03 : SQL injection — paramètre q concaténé directement
app.get('/search', async (req, res) => {
  const q = req.query.q || '';
  let results = [];
  let error = null;
  try {
    // A03 : SQL Injection — concaténation directe du paramètre q
    const query = `SELECT posts.*, users.username FROM posts JOIN users ON posts.user_id = users.id WHERE posts.title LIKE '%${q}%' OR posts.content LIKE '%${q}%'`;
    console.log(`[SQL] ${query}`);
    const [rows] = await db.query(query);
    results = rows;
  } catch (err) {
    // A05 : Erreur SQL exposée
    error = err.message;
  }
  res.render('search', { q, results, error });
});

// ─── GET /admin ────────────────────────────────────────────────────────────────
// A01 : Broken Access Control — accessible via ?role=admin dans l'URL
app.get('/admin', async (req, res) => {
  // A01 : Contournement trivial — vérification côté URL, pas en BDD
  const role = req.query.role || (req.session.user ? req.session.user.role : 'user');
  if (role !== 'admin') {
    return res.status(403).render('admin', {
      denied: true,
      users: [],
      posts: [],
      comments: []
    });
  }
  try {
    // A02 : Mots de passe visibles dans le panneau admin
    const [users] = await db.query('SELECT * FROM users');
    const [posts] = await db.query('SELECT posts.*, users.username FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.created_at DESC');
    const [comments] = await db.query('SELECT comments.*, users.username FROM comments JOIN users ON comments.user_id = users.id ORDER BY comments.created_at DESC');
    res.render('admin', { denied: false, users, posts, comments });
  } catch (err) {
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

// ─── GET /tools ────────────────────────────────────────────────────────────────
app.get('/tools', (req, res) => {
  res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: null });
});

// ─── GET /tools/ping ───────────────────────────────────────────────────────────
// A03 : Command Injection — exec('ping -c 3 ' + host) sans validation
app.get('/tools/ping', (req, res) => {
  const host = req.query.host || '';
  if (!host) {
    return res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: 'Veuillez fournir un hôte.' });
  }
  // A03 : Command Injection directe
  const cmd = `ping -c 3 ${host}`;
  console.log(`[CMD] ${cmd}`);
  exec(cmd, { timeout: 10000 }, (err, stdout, stderr) => {
    const pingResult = stdout || stderr || (err ? err.message : '');
    res.render('tools', { pingResult, fetchResult: null, fileResult: null, error: null });
  });
});

// ─── GET /tools/fetch ──────────────────────────────────────────────────────────
// A10 : SSRF — axios.get(url) sans validation ni liste blanche
app.get('/tools/fetch', async (req, res) => {
  const url = req.query.url || '';
  if (!url) {
    return res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: 'Veuillez fournir une URL.' });
  }
  try {
    // A10 : SSRF — pas de validation de l'URL
    // A06 : axios@0.21.1 (CVE-2021-3749)
    console.log(`[FETCH] ${url}`);
    const response = await axios.get(url, { timeout: 5000 });
    const fetchResult = typeof response.data === 'string'
      ? response.data.substring(0, 2000)
      : JSON.stringify(response.data, null, 2).substring(0, 2000);
    res.render('tools', { pingResult: null, fetchResult, fileResult: null, error: null });
  } catch (err) {
    // A05 : Erreur exposée
    res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: err.message });
  }
});

// ─── GET /tools/file ───────────────────────────────────────────────────────────
// A01 : Path Traversal — lecture /var/www/ + name sans normalisation
app.get('/tools/file', (req, res) => {
  const name = req.query.name || '';
  if (!name) {
    return res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: 'Veuillez fournir un nom de fichier.' });
  }
  // A01 : Path Traversal — pas de normalisation ni de vérification
  const filePath = '/var/www/' + name;
  console.log(`[FILE] ${filePath}`);
  try {
    const fileResult = fs.readFileSync(filePath, 'utf8');
    res.render('tools', { pingResult: null, fetchResult: null, fileResult, error: null });
  } catch (err) {
    res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: `Impossible de lire : ${filePath} — ${err.message}` });
  }
});

// ─── Démarrage ─────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
connectDb().then(() => {
  app.listen(PORT, () => {
    console.log(`FakeBook démarré sur http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Impossible de se connecter à la BDD :', err.message);
  process.exit(1);
});
