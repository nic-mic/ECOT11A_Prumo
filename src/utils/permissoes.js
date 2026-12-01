// Quem pode fazer o quê nas obras — fonte única usada pelas rotas (bloqueio
// de verdade, via requireRole) e pelas telas (esconder o que o perfil não
// pode usar). Segue o Documento de Requisitos:
//   RF03/RN01: criar, editar, excluir e concluir obras é só do Administrador;
//              todos os perfis podem consultar.
//   RF04:      etapas são geridas pelo Administrador; o Trabalhador de Campo
//              só atualiza o status de cada etapa.
const PERMISSOES = {
  gerenciarObras: ['administrador'],
  atualizarStatusEtapa: ['administrador', 'trabalhador'],
};

function pode(usuario, acao) {
  return Boolean(usuario) && PERMISSOES[acao].includes(usuario.perfil);
}

module.exports = { PERMISSOES, pode };
