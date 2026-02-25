const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/profile/:id', async (req, res) => {
  const db = getDb();
  const userId = req.params.id;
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

module.exports = router;
