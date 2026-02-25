const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/', async (req, res) => {
  const db = getDb();

  if (req.query.email && req.query.password) {
    const email = req.query.email;
    const password = req.query.password;
    console.log(`[LOGIN ATTEMPT] email=${email} password=${password}`);
    try {
      const query = `SELECT * FROM users WHERE email='${email}' AND password='${password}'`;
      console.log(`[SQL] ${query}`);
      const [rows] = await db.query(query);
      if (rows.length > 0) {
        req.session.user = rows[0];
        return res.redirect('/');
      }
    } catch (err) {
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

router.get('/post/:id', async (req, res) => {
  const db = getDb();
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

router.post('/post/:id/comment', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  const db = getDb();
  const postId = req.params.id;
  const { content } = req.body;
  const userId = req.session.user.id;
  try {
    const query = `INSERT INTO comments (post_id, user_id, content) VALUES (${postId}, ${userId}, '${content}')`;
    console.log(`[SQL] ${query}`);
    await db.query(query);
    res.redirect(`/post/${postId}`);
  } catch (err) {
    res.status(500).send(`<pre>${err.stack}</pre>`);
  }
});

module.exports = router;
