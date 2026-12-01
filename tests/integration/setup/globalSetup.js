// Roda uma vez antes de todos os testes de integração: cria o banco de teste
// (se ainda não existir) e recria o schema a partir de src/db/schema.sql, a
// mesma fonte única usada pelo Docker — assim o teste nunca roda contra um
// schema desatualizado.
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const { URL_BANCO_TESTE, nomeDoBanco, garantirBancoDeTeste } = require('./configBanco');

const CAMINHO_SCHEMA = path.join(__dirname, '..', '..', '..', 'src', 'db', 'schema.sql');

async function criarBancoSeNaoExistir() {
  const urlAdmin = new URL(URL_BANCO_TESTE);
  urlAdmin.pathname = '/postgres';
  const nome = nomeDoBanco(URL_BANCO_TESTE);

  const cliente = new Client({ connectionString: urlAdmin.toString() });
  await cliente.connect();
  try {
    const { rowCount } = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [nome]);
    if (rowCount === 0) {
      await cliente.query(`CREATE DATABASE "${nome}"`);
    }
  } finally {
    await cliente.end();
  }
}

async function recriarSchema() {
  const cliente = new Client({ connectionString: URL_BANCO_TESTE });
  await cliente.connect();
  try {
    await cliente.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await cliente.query(fs.readFileSync(CAMINHO_SCHEMA, 'utf8'));
  } finally {
    await cliente.end();
  }
}

module.exports = async () => {
  garantirBancoDeTeste(URL_BANCO_TESTE);

  try {
    await criarBancoSeNaoExistir();
    await recriarSchema();
  } catch (erro) {
    throw new Error(
      `Não foi possível preparar o banco de teste (${erro.message}). ` +
        'O Postgres está rodando? Suba com: docker compose up -d db'
    );
  }
};
