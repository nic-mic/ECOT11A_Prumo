const usuarioRepository = require('../repositories/usuarioRepository');
const UsuarioService = require('../services/usuarioService');
const { validarSenha } = require('../utils/validacaoUsuario');

const usuarioService = new UsuarioService(usuarioRepository);

const MENSAGEM_POR_MOTIVO = {
  token_invalido: 'Esse link é inválido ou expirou.',
  token_expirado: 'Esse link expirou. Peça um novo ao administrador.',
  inativo: 'Esta conta foi desativada. Fale com um administrador.',
};

function renderLinkRecusado(res, motivo, status = 200) {
  res.status(status).render('auth/definir-senha', { tokenValido: false, nome: null, erro: MENSAGEM_POR_MOTIVO[motivo] });
}

async function getDefinirSenha(req, res) {
  const { sucesso, motivo, usuario } = await usuarioService.verificarToken(req.params.token);

  if (!sucesso) {
    return renderLinkRecusado(res, motivo);
  }

  res.render('auth/definir-senha', { tokenValido: true, nome: usuario.nome, erro: null });
}

async function postDefinirSenha(req, res) {
  const { token } = req.params;
  const { senha, confirmarSenha } = req.body;

  const { sucesso, motivo, usuario } = await usuarioService.verificarToken(token);
  if (!sucesso) {
    return renderLinkRecusado(res, motivo, 400);
  }

  const erroValidacao = validarSenha({ senha, confirmarSenha });
  if (erroValidacao) {
    return res.status(400).render('auth/definir-senha', { tokenValido: true, nome: usuario.nome, erro: erroValidacao });
  }

  const resultado = await usuarioService.definirSenha(token, senha);

  // O link pode ter sido usado ou a conta desativada entre a verificação e a gravação.
  if (!resultado.sucesso) {
    return renderLinkRecusado(res, resultado.motivo, 400);
  }

  req.session.usuario = resultado.usuario;
  res.redirect('/');
}

module.exports = { getDefinirSenha, postDefinirSenha };
