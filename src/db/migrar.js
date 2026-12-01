// Aplica src/db/schema.sql no banco de DATABASE_URL. No Docker local isso
// acontece pelo init-script do Postgres; em produção (Render) não existe
// esse gancho, então o start roda este script antes de subir o servidor.
// É seguro rodar a cada inicialização: o schema só usa CREATE TABLE IF NOT
// EXISTS, então um banco já criado não é alterado.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('./pool');

const CAMINHO_SCHEMA = path.join(__dirname, 'schema.sql');

async function migrar() {
  await pool.query(fs.readFileSync(CAMINHO_SCHEMA, 'utf8'));
  console.log('Schema do banco verificado/aplicado.');
}

migrar()
  .catch((erro) => {
    console.error('Erro ao aplicar o schema:', erro);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
