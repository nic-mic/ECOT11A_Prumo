// Executado antes de cada arquivo de teste de integração, ANTES de qualquer
// require do app — o pool (src/db/pool.js) lê DATABASE_URL no momento em que
// é carregado, então a variável precisa estar certa já aqui.
const { URL_BANCO_TESTE, garantirBancoDeTeste } = require('./configBanco');

garantirBancoDeTeste(URL_BANCO_TESTE);
process.env.DATABASE_URL = URL_BANCO_TESTE;
process.env.SESSION_SECRET = 'segredo-dos-testes';
