const mysql = require('mysql2/promise');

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

function getDb() {
  return db;
}

module.exports = { connectDb, getDb };
