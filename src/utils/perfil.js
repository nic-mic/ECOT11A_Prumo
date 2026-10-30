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

function iniciais(nome) {
  return nome
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');
}

module.exports = { perfilLabel, iniciais, PERFIS };
