const usuarioRepository = require('../repositories/usuarioRepository');
const { dadosDeSessao } = require('../utils/sessao');
const { capturarErrosAsync } = require('./tratarErros');

// Confere o usuário no banco a cada requisição: a sessão é uma cópia feita no
// login, e sem isso uma conta desativada (ou com o perfil rebaixado) manteria
// o acesso antigo até sair por conta própria.
async function requireAuth(req, res, next) {
  if (!req.session.usuario) {
    return res.redirect('/login');
  }

  const usuario = await usuarioRepository.buscarPorId(req.session.usuario.id);

  if (!usuario || !usuario.ativo) {
    return req.session.destroy(() => res.redirect('/login'));
  }

  req.session.usuario = dadosDeSessao(usuario);
  res.locals.usuarioAtual = req.session.usuario;
  next();
}

module.exports = capturarErrosAsync(requireAuth);
