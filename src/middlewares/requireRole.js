const { renderizarErro } = require('./tratarErros');

function requireRole(...perfisPermitidos) {
  return (req, res, next) => {
    const usuario = req.session.usuario;

    if (!usuario || !perfisPermitidos.includes(usuario.perfil)) {
      return renderizarErro(res, 403);
    }

    next();
  };
}

module.exports = requireRole;
