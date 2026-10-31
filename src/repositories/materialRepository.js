const pool = require('../db/pool');

const materialRepository = {
  async listarTodos() {
    const { rows } = await pool.query('SELECT * FROM materiais ORDER BY nome');
    return rows;
  },

  async buscarPorId(id) {
    const { rows } = await pool.query('SELECT * FROM materiais WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async buscarPorCodigo(codigo) {
    const { rows } = await pool.query('SELECT * FROM materiais WHERE codigo = $1', [codigo]);
    return rows[0] || null;
  },

  // Estoque inicial é informado no cadastro; depois disso só muda por
  // movimentação (ver movimentacaoRepository.ajustarEstoque), pra manter o
  // histórico de entrada/saída coerente com a quantidade atual.
  async criar({ codigo, nome, categoria, unidade, quantidade, quantidadeMinima }) {
    const { rows } = await pool.query(
      `INSERT INTO materiais (codigo, nome, categoria, unidade, quantidade, quantidade_minima)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [codigo, nome, categoria || null, unidade, quantidade || 0, quantidadeMinima || 0]
    );
    return rows[0];
  },

  async atualizar(id, { codigo, nome, categoria, unidade, quantidadeMinima }) {
    const { rows } = await pool.query(
      `UPDATE materiais
       SET codigo = $1, nome = $2, categoria = $3, unidade = $4, quantidade_minima = $5
       WHERE id = $6
       RETURNING *`,
      [codigo, nome, categoria || null, unidade, quantidadeMinima || 0, id]
    );
    return rows[0] || null;
  },

  async ajustarEstoque(id, delta) {
    const { rows } = await pool.query(
      'UPDATE materiais SET quantidade = quantidade + $1 WHERE id = $2 RETURNING *',
      [delta, id]
    );
    return rows[0];
  },

  async excluir(id) {
    await pool.query('DELETE FROM materiais WHERE id = $1', [id]);
  },
};

module.exports = materialRepository;
