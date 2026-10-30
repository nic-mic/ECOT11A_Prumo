const pool = require('../db/pool');

const movimentacaoRepository = {
  async criar({ materialId, usuarioId, tipo, quantidade, obraId }) {
    const { rows } = await pool.query(
      `INSERT INTO movimentacoes_estoque (material_id, usuario_id, tipo, quantidade, obra_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [materialId, usuarioId, tipo, quantidade, obraId || null]
    );
    return rows[0];
  },
};

module.exports = movimentacaoRepository;
