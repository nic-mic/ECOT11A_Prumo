const AuthService = require('../services/authService');
const usuarioRepository = require('../repositories/usuarioRepository');

const authService = new AuthService(usuarioRepository);

function getLogin(req, res) {
  if (req.session.usuario) {
    return res.redirect('/');
  }
  res.render('auth/login', { erro: null });
}

async function postLogin(req, res) {
  const { email, senha } = req.body;
  const resultado = await authService.autenticar(email, senha);

  if (!resultado.sucesso) {
    const mensagem =
      resultado.motivo === 'bloqueado'
        ? 'Muitas tentativas incorretas. Tente novamente em alguns minutos.'
        : 'Usuário ou senha inválidos.';
    return res.status(401).render('auth/login', { erro: mensagem });
  }

  req.session.usuario = resultado.usuario;
  res.redirect('/');
}

function postLogout(req, res) {
  req.session.destroy(() => res.redirect('/login'));
}

module.exports = { getLogin, postLogin, postLogout };
