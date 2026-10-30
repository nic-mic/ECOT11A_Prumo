// Tema claro/escuro/sistema é 100% client-side (ver public/js/tema.js) —
// não existe estado de configuração salvo no servidor ainda.
function getConfiguracoes(req, res) {
  res.render('configuracoes/index', { paginaAtiva: 'configuracoes' });
}

module.exports = { getConfiguracoes };
