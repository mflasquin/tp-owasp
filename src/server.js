const express = require('express');
const session = require('express-session');
const path = require('path');

const { connectDb } = require('./db');
const authRoutes = require('./routes/auth');
const postsRoutes = require('./routes/posts');
const profileRoutes = require('./routes/profile');
const searchRoutes = require('./routes/search');
const adminRoutes = require('./routes/admin');
const toolsRoutes = require('./routes/tools');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
  secret: 'secret123',
  resave: false,
  saveUninitialized: true,
  cookie: {
    httpOnly: false,
    secure: false
  }
}));

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

app.use('/', postsRoutes);
app.use('/', authRoutes);
app.use('/', profileRoutes);
app.use('/', searchRoutes);
app.use('/', adminRoutes);
app.use('/', toolsRoutes);

const PORT = process.env.PORT || 3000;
connectDb().then(() => {
  app.listen(PORT, () => {
    console.log(`FakeBook démarré sur http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Impossible de se connecter à la BDD :', err.message);
  process.exit(1);
});
