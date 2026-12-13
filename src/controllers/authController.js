const AuthService = require('../services/authService');
const usuarioRepository = require('../repositories/usuarioRepository');
const { validarDadosDeConta } = require('../utils/validacaoUsuario');
const { formatarHoraBR } = require('../utils/data');

const authService = new AuthService(usuarioRepository);

const { MAX_TENTATIVAS, BLOQUEIO_MINUTOS } = AuthService;

// A mesma mensagem (e o mesmo aviso) para e-mail inexistente e senha errada:
// não revela quais e-mails têm conta.
const MENSAGEM_POR_MOTIVO = {
  inativo: 'Esta conta foi desativada. Fale com um administrador.',
  senha_nao_definida: 'Essa conta ainda não tem senha definida. Use o link de ativação enviado pelo administrador.',
  credenciais_invalidas: `Usuário ou senha inválidos. Atenção: após ${MAX_TENTATIVAS} tentativas incorretas seguidas, a conta fica bloqueada por ${BLOQUEIO_MINUTOS} minutos.`,
};

function mensagemDeBloqueio(bloqueadoUntil) {
  return `Muitas tentativas incorretas. Após ${MAX_TENTATIVAS} erros seguidos, a conta fica bloqueada por ${BLOQUEIO_MINUTOS} minutos — tente novamente a partir das ${formatarHoraBR(bloqueadoUntil)}.`;
}

function mensagemDeFalha({ motivo, bloqueadoUntil }) {
  if (motivo === 'bloqueado') return mensagemDeBloqueio(bloqueadoUntil);
  return MENSAGEM_POR_MOTIVO[motivo] || MENSAGEM_POR_MOTIVO.credenciais_invalidas;
}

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
    return renderAcesso(res, { modo: 'entrar', erro: mensagemDeFalha(resultado), status: 401 });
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
