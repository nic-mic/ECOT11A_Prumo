const path = require('path');
const express = require('express');
const session = require('express-session');

const authRoutes = require('./routes/authRoutes');
const painelRoutes = require('./routes/painelRoutes');
const usuarioRoutes = require('./routes/usuarioRoutes');
const obraRoutes = require('./routes/obraRoutes');
const almoxarifadoRoutes = require('./routes/almoxarifadoRoutes');
const perfilRoutes = require('./routes/perfilRoutes');
const definicaoSenhaRoutes = require('./routes/definicaoSenhaRoutes');
const { perfilLabel, iniciais } = require('./utils/perfil');
const { formatarDataBR, formatarDataHoraBR } = require('./utils/data');
const { LIMITES } = require('./utils/limites');
const { pode } = require('./utils/permissoes');
const { rotaNaoEncontrada, tratarErros } = require('./middlewares/tratarErros');
const { PASTA_AVATARES, URL_AVATARES } = require('./utils/armazenamentoAvatares');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.locals.LIMITES = LIMITES; // maxlength dos formulários

// Impede o navegador de "adivinhar" o tipo de um arquivo pelo conteúdo: uma
// foto enviada por usuário é sempre tratada como imagem, nunca como página.
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});

app.use(express.urlencoded({ extended: true }));
app.use(URL_AVATARES, express.static(PASTA_AVATARES));
app.use(express.static(path.join(__dirname, '..', 'public')));

const EM_PRODUCAO = process.env.NODE_ENV === 'production';

// Em produção (Render) o app roda atrás de um proxy HTTPS: confiar nele
// permite marcar o cookie de sessão como Secure (só trafega por HTTPS).
if (EM_PRODUCAO) {
  app.set('trust proxy', 1);
}

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'dev-secret-troque-em-producao',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: EM_PRODUCAO },
  })
);

// Disponível em toda view autenticada, sem precisar passar em cada render().
app.use((req, res, next) => {
  res.locals.usuarioAtual = req.session.usuario || null;
  res.locals.perfilLabel = perfilLabel;
  res.locals.iniciais = iniciais;
  res.locals.formatarDataBR = formatarDataBR;
  res.locals.formatarDataHoraBR = formatarDataHoraBR;
  res.locals.pode = (acao) => pode(req.session.usuario, acao);
  next();
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/', authRoutes);
app.use('/', definicaoSenhaRoutes);
app.use('/usuarios', usuarioRoutes);
app.use('/obras', obraRoutes);
app.use('/almoxarifado', almoxarifadoRoutes);
app.use('/perfil', perfilRoutes);
app.use('/', painelRoutes);

// Sempre por último: nenhuma rota atendeu (404) / alguma rota falhou (500).
app.use(rotaNaoEncontrada);
app.use(tratarErros);

module.exports = app;
