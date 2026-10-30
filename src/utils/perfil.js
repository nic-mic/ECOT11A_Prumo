const ROTULOS = {
  administrador: 'Administrador',
  almoxarife: 'Almoxarife',
  trabalhador: 'Trabalhador de Campo',
};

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

module.exports = { perfilLabel, iniciais };
