const path = require('path');
const express = require('express');
const session = require('express-session');

const authRoutes = require('./routes/authRoutes');
const requireAuth = require('./middlewares/requireAuth');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-secret-troque-em-producao',
    resave: false,
    saveUninitialized: false,
  })
);

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/', authRoutes);

// Dashboard ainda não foi construído: placeholder só pra validar o login.
app.get('/', requireAuth, (req, res) => {
  res.send(`Logado como ${req.session.usuario.nome} (${req.session.usuario.perfil}). Dashboard em construção.`);
});

module.exports = app;
