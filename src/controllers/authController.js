const AuthService = require('../services/authService');
const usuarioRepository = require('../repositories/usuarioRepository');
const { validarDadosDeConta } = require('../utils/validacaoUsuario');

const authService = new AuthService(usuarioRepository);

const MENSAGEM_POR_MOTIVO = {
  bloqueado: 'Muitas tentativas incorretas. Tente novamente em alguns minutos.',
  inativo: 'Esta conta foi desativada. Fale com um administrador.',
  senha_nao_definida: 'Essa conta ainda não tem senha definida. Use o link de ativação enviado pelo administrador.',
  credenciais_invalidas: 'Usuário ou senha inválidos.',
};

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
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || MENSAGEM_POR_MOTIVO.credenciais_invalidas;
    return renderAcesso(res, { modo: 'entrar', erro: mensagem, status: 401 });
  }

  req.session.usuario = resultado.usuario;
  res.redirect('/');
}

async function postCadastro(req, res) {
  const { nome, email, senha, confirmarSenha } = req.body;
  const cadastro = { nome, email };

  const erroValidacao = validarDadosDeConta({ nome, email, senha, confirmarSenha });
  if (erroValidacao) {
    return renderAcesso(res, { modo: 'cadastro', erro: erroValidacao, cadastro, status: 400 });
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
