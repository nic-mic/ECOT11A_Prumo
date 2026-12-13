const ROTULOS = {
  administrador: 'Administrador',
  almoxarife: 'Almoxarife',
  trabalhador: 'Trabalhador de Campo',
};

// Lista ordenada pra popular <select> de perfil nos formulários.
const PERFIS = Object.entries(ROTULOS).map(([valor, rotulo]) => ({ valor, rotulo }));

function perfilLabel(perfil) {
  return ROTULOS[perfil] || perfil;
}

// Nome em branco vira '' em vez de erro: o avatar aparece em toda tela, e um
// único registro ruim não pode derrubar a página inteira.
function iniciais(nome) {
  return nome
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');
}

module.exports = { perfilLabel, iniciais, PERFIS };
