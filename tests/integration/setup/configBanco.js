// Banco exclusivo dos testes de integração: é zerado a cada execução, então
// nunca pode apontar pro banco de desenvolvimento (o nome precisa terminar em
// "_test" — trava de segurança contra um TEST_DATABASE_URL digitado errado).
const URL_BANCO_TESTE = process.env.TEST_DATABASE_URL || 'postgres://prumo:prumo@localhost:5432/prumo_test';

function nomeDoBanco(url) {
  return new URL(url).pathname.replace('/', '');
}

function garantirBancoDeTeste(url) {
  if (!nomeDoBanco(url).endsWith('_test')) {
    throw new Error(`Testes de integração recusados: o banco "${nomeDoBanco(url)}" não termina em "_test".`);
  }
}

module.exports = { URL_BANCO_TESTE, nomeDoBanco, garantirBancoDeTeste };
