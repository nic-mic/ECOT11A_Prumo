function requireRole(...perfisPermitidos) {
  return (req, res, next) => {
    const usuario = req.session.usuario;

    if (!usuario || !perfisPermitidos.includes(usuario.perfil)) {
      return res.status(403).send('Acesso não permitido para o seu perfil.');
    }

    next();
  };
}

module.exports = requireRole;
