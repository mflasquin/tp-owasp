const express = require('express');
const router = express.Router();
const { exec } = require('child_process');
const axios = require('axios');
const fs = require('fs');

router.get('/tools', (req, res) => {
  res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: null });
});

router.get('/tools/ping', (req, res) => {
  const host = req.query.host || '';
  if (!host) {
    return res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: 'Veuillez fournir un hôte.' });
  }
  const cmd = `ping -c 3 ${host}`;
  console.log(`[CMD] ${cmd}`);
  exec(cmd, { timeout: 10000 }, (err, stdout, stderr) => {
    const pingResult = stdout || stderr || (err ? err.message : '');
    res.render('tools', { pingResult, fetchResult: null, fileResult: null, error: null });
  });
});

router.get('/tools/fetch', async (req, res) => {
  const url = req.query.url || '';
  if (!url) {
    return res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: 'Veuillez fournir une URL.' });
  }
  try {
    console.log(`[FETCH] ${url}`);
    const response = await axios.get(url, { timeout: 5000 });
    const fetchResult = typeof response.data === 'string'
      ? response.data.substring(0, 2000)
      : JSON.stringify(response.data, null, 2).substring(0, 2000);
    res.render('tools', { pingResult: null, fetchResult, fileResult: null, error: null });
  } catch (err) {
    res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: err.message });
  }
});

router.get('/tools/file', (req, res) => {
  const name = req.query.name || '';
  if (!name) {
    return res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: 'Veuillez fournir un nom de fichier.' });
  }
  const filePath = '/var/www/' + name;
  console.log(`[FILE] ${filePath}`);
  try {
    const fileResult = fs.readFileSync(filePath, 'utf8');
    res.render('tools', { pingResult: null, fetchResult: null, fileResult, error: null });
  } catch (err) {
    res.render('tools', { pingResult: null, fetchResult: null, fileResult: null, error: `Impossible de lire : ${filePath} — ${err.message}` });
  }
});

module.exports = router;
