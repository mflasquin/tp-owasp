const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/login', (req, res) => {
  res.render('login', { error: null });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const db = getDb();
  console.log(`[LOGIN] email=${email} password=${password}`);
  try {
    const query = `SELECT * FROM users WHERE email='${email}' AND password='${password}'`;
    console.log(`[SQL] ${query}`);
    const [rows] = await db.query(query);
    if (rows.length > 0) {
      req.session.user = rows[0];
      return res.redirect('/');
    }
    res.render('login', { error: 'Email ou mot de passe incorrect.' });
  } catch (err) {
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

router.get('/register', (req, res) => {
  res.render('register', { error: null });
});

router.post('/register', async (req, res) => {
  const { username, email, password, bio } = req.body;
  const db = getDb();
  try {
    const query = `INSERT INTO users (username, email, password, bio) VALUES ('${username}', '${email}', '${password}', '${bio || ''}')`;
    console.log(`[SQL] ${query}`);
    await db.query(query);
    res.redirect('/login');
  } catch (err) {
    res.render('register', { error: `Erreur : ${err.message}` });
  }
});

router.get('/logout', (req, res) => {
  req.session.user = null;
  res.redirect('/');
});

module.exports = router;
