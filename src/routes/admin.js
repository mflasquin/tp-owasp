const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/admin', async (req, res) => {
  const role = req.query.role || (req.session.user ? req.session.user.role : 'user');
  if (role !== 'admin') {
    return res.status(403).render('admin', {
      denied: true,
      users: [],
      posts: [],
      comments: []
    });
  }
  const db = getDb();
  try {
    const [users] = await db.query('SELECT * FROM users');
    const [posts] = await db.query('SELECT posts.*, users.username FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.created_at DESC');
    const [comments] = await db.query('SELECT comments.*, users.username FROM comments JOIN users ON comments.user_id = users.id ORDER BY comments.created_at DESC');
    res.render('admin', { denied: false, users, posts, comments });
  } catch (err) {
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

module.exports = router;
