const { Pool, types } = require('pg');

// Colunas DATE (oid 1082, ex: obras.data_inicio/data_fim) voltam do pg como
// objeto Date do JS por padrão — e qualquer toLocaleDateString()/toISOString()
// depois disso depende do fuso horário do processo, podendo mostrar o dia
// errado se o servidor não estiver em UTC. Aqui elas voltam como texto puro
// 'YYYY-MM-DD', sem Date nenhum no meio: nunca muda de fuso pra fuso.
types.setTypeParser(1082, (valor) => valor);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Conexão ociosa que cai (ex: Postgres reiniciou) emite 'error' no pool; sem
// este listener o Node trata como exceção não capturada e encerra o processo.
// O pool descarta a conexão quebrada e abre outra na próxima consulta.
pool.on('error', (erro) => {
  console.error('[banco] conexão ociosa perdida:', erro.message);
});

module.exports = pool;
