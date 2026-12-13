// Só espaços conta como vazio: o `required` do HTML e um simples !valor não pegam.
function estaEmBranco(valor) {
  return String(valor ?? '').trim() === '';
}

// Campo não obrigatório: em branco vira null, para a tela mostrar o aviso de
// "não informado" em vez de um espaço vazio.
function textoOpcional(valor) {
  return estaEmBranco(valor) ? null : valor;
}

module.exports = { estaEmBranco, textoOpcional };
