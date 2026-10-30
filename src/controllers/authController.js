const AuthService = require('../services/authService');
const usuarioRepository = require('../repositories/usuarioRepository');

const authService = new AuthService(usuarioRepository);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function renderAcesso(res, { modo = 'entrar', erro = null, cadastro = {}, status = 200 } = {}) {
  res.status(status).render('auth/login', { modo, erro, cadastro });
}

function getLogin(req, res) {
  if (req.session.usuario) {
    return res.redirect('/');
  }
  const modo = req.query.modo === 'cadastro' ? 'cadastro' : 'entrar';
  renderAcesso(res, { modo });
}

async function postLogin(req, res) {
  const { email, senha } = req.body;
  const resultado = await authService.autenticar(email, senha);

  if (!resultado.sucesso) {
    const mensagem =
      resultado.motivo === 'bloqueado'
        ? 'Muitas tentativas incorretas. Tente novamente em alguns minutos.'
        : 'Usuário ou senha inválidos.';
    return renderAcesso(res, { modo: 'entrar', erro: mensagem, status: 401 });
  }

  req.session.usuario = resultado.usuario;
  res.redirect('/');
}

async function postCadastro(req, res) {
  const { nome, email, senha, confirmarSenha } = req.body;
  const cadastro = { nome, email };

  if (!nome || !email || !senha || !confirmarSenha) {
    return renderAcesso(res, { modo: 'cadastro', erro: 'Preencha todos os campos.', cadastro, status: 400 });
  }

  if (!EMAIL_REGEX.test(email)) {
    return renderAcesso(res, { modo: 'cadastro', erro: 'Informe um e-mail válido.', cadastro, status: 400 });
  }

  if (senha !== confirmarSenha) {
    return renderAcesso(res, { modo: 'cadastro', erro: 'As senhas não coincidem.', cadastro, status: 400 });
  }

  if (senha.length < 8) {
    return renderAcesso(res, {
      modo: 'cadastro',
      erro: 'A senha deve ter pelo menos 8 caracteres.',
      cadastro,
      status: 400,
    });
  }

  const resultado = await authService.registrar({ nome, email, senha });

  if (!resultado.sucesso) {
    return renderAcesso(res, { modo: 'cadastro', erro: 'Esse e-mail já está cadastrado.', cadastro, status: 409 });
  }

  req.session.usuario = resultado.usuario;
  res.redirect('/');
}

function postLogout(req, res) {
  req.session.destroy(() => res.redirect('/login'));
}

module.exports = { getLogin, postLogin, postCadastro, postLogout };
