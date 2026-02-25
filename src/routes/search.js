const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

router.get('/search', async (req, res) => {
  const db = getDb();
  const q = req.query.q || '';
  let results = [];
  let error = null;
  try {
    const query = `SELECT posts.*, users.username FROM posts JOIN users ON posts.user_id = users.id WHERE posts.title LIKE '%${q}%' OR posts.content LIKE '%${q}%'`;
    console.log(`[SQL] ${query}`);
    const [rows] = await db.query(query);
    results = rows;
  } catch (err) {
    error = err.message;
  }
  res.render('search', { q, results, error });
});

module.exports = router;
