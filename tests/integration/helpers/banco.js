// Utilitários de banco para os testes de integração: limpar entre testes e
// criar registros de apoio direto via SQL (sem passar pela tela), para que
// cada teste exercite só o fluxo que ele quer verificar.
const bcrypt = require('bcryptjs');
const pool = require('../../../src/db/pool');

const SENHA_PADRAO = 'senha-segura-123';

async function limparBanco() {
  await pool.query(
    'TRUNCATE movimentacoes_estoque, etapas, materiais, obras, usuarios RESTART IDENTITY CASCADE'
  );
}

async function criarUsuario({ nome = 'Usuário Teste', email, perfil = 'trabalhador', senha = SENHA_PADRAO, ativo = true } = {}) {
  const senhaHash = await bcrypt.hash(senha, 4);
  const { rows } = await pool.query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil, ativo)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [nome, email || `${perfil}-${Date.now()}-${Math.random()}@teste.local`, senhaHash, perfil, ativo]
  );
  return rows[0];
}

async function criarObra({ nome = 'Obra Teste', status = 'planejada' } = {}) {
  const { rows } = await pool.query('INSERT INTO obras (nome, status) VALUES ($1, $2) RETURNING *', [nome, status]);
  return rows[0];
}

async function criarMaterial({ codigo = 'MAT-001', nome = 'Cimento', unidade = 'saco', quantidade = 0, quantidadeMinima = 0 } = {}) {
  const { rows } = await pool.query(
    `INSERT INTO materiais (codigo, nome, unidade, quantidade, quantidade_minima)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [codigo, nome, unidade, quantidade, quantidadeMinima]
  );
  return rows[0];
}

async function buscarUm(sql, parametros = []) {
  const { rows } = await pool.query(sql, parametros);
  return rows[0] || null;
}

async function encerrarBanco() {
  await pool.end();
}

module.exports = {
  SENHA_PADRAO,
  limparBanco,
  criarUsuario,
  criarObra,
  criarMaterial,
  buscarUm,
  encerrarBanco,
};
