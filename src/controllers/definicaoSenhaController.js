const usuarioRepository = require('../repositories/usuarioRepository');
const UsuarioService = require('../services/usuarioService');
const { validarSenha } = require('../utils/validacaoUsuario');

const usuarioService = new UsuarioService(usuarioRepository);

const MENSAGEM_POR_MOTIVO = {
  token_invalido: 'Esse link é inválido ou já foi usado.',
  token_expirado: 'Esse link expirou. Peça um novo ao administrador.',
};

async function tokenAindaValido(token) {
  const usuario = await usuarioRepository.buscarPorTokenDefinicaoSenha(token);
  if (!usuario) return { valido: false, usuario: null };

  const expirado = usuario.token_definicao_senha_expira && new Date(usuario.token_definicao_senha_expira) < new Date();
  return { valido: !expirado, usuario };
}

async function getDefinirSenha(req, res) {
  const { valido, usuario } = await tokenAindaValido(req.params.token);

  res.render('auth/definir-senha', {
    tokenValido: valido,
    nome: usuario ? usuario.nome : null,
    erro: valido ? null : 'Esse link é inválido ou expirou.',
  });
}

async function postDefinirSenha(req, res) {
  const { token } = req.params;
  const { senha, confirmarSenha } = req.body;

  const { valido, usuario } = await tokenAindaValido(token);
  if (!valido) {
    return res.status(400).render('auth/definir-senha', {
      tokenValido: false,
      nome: null,
      erro: 'Esse link é inválido ou expirou.',
    });
  }

  const erroValidacao = validarSenha({ senha, confirmarSenha });
  if (erroValidacao) {
    return res.status(400).render('auth/definir-senha', { tokenValido: true, nome: usuario.nome, erro: erroValidacao });
  }

  const resultado = await usuarioService.definirSenha(token, senha);

  if (!resultado.sucesso) {
    const erro = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível definir a senha.';
    return res.status(400).render('auth/definir-senha', { tokenValido: false, nome: null, erro });
  }

  req.session.usuario = resultado.usuario;
  res.redirect('/');
}

module.exports = { getDefinirSenha, postDefinirSenha };
