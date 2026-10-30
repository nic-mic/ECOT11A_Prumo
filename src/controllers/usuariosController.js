const { usuariosMock } = require('../mocks/dadosMocados');

const SITUACAO_LABEL = {
  ativo: { texto: 'Ativo', classe: 'etiqueta-sucesso' },
  bloqueado: { texto: 'Bloqueado', classe: 'etiqueta-erro' },
};

function getUsuarios(req, res) {
  res.render('usuarios/index', {
    paginaAtiva: 'usuarios',
    usuarios: usuariosMock,
    situacaoLabel: SITUACAO_LABEL,
    totais: {
      todos: usuariosMock.length,
      administradores: usuariosMock.filter((u) => u.perfil === 'administrador').length,
      almoxarifes: usuariosMock.filter((u) => u.perfil === 'almoxarife').length,
      trabalhadores: usuariosMock.filter((u) => u.perfil === 'trabalhador').length,
    },
  });
}

module.exports = { getUsuarios };
