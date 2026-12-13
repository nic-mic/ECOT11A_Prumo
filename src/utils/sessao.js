// Recorte do usuário (linha do banco) que fica guardado na sessão — nunca a
// senha nem o token de ativação.
function dadosDeSessao(usuario) {
  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
    fotoUrl: usuario.foto_url,
  };
}

module.exports = { dadosDeSessao };
