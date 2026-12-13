const { renderizarErro } = require('./tratarErros');

const MAIOR_ID = 2147483647; // limite do INTEGER/SERIAL no Postgres

// Para router.param(): um id que não é inteiro positivo não pode existir no
// banco, então a rota responde 404 sem nem consultá-lo.
function validarId(req, res, next, valor) {
  const ehIdPossivel = /^\d+$/.test(valor) && Number(valor) > 0 && Number(valor) <= MAIOR_ID;
  return ehIdPossivel ? next() : renderizarErro(res, 404);
}

module.exports = validarId;
