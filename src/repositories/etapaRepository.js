const pool = require('../db/pool');

const etapaRepository = {
  // LEFT JOIN: etapa sem responsável ainda é normal (responsavel_nome fica null).
  async listarPorObra(obraId) {
    const { rows } = await pool.query(
      `SELECT etapas.*, usuarios.nome AS responsavel_nome
       FROM etapas
       LEFT JOIN usuarios ON usuarios.id = etapas.responsavel_id
       WHERE etapas.obra_id = $1
       ORDER BY etapas.id`,
      [obraId]
    );
    return rows;
  },

  async criar({ obraId, nome, responsavelId, percentual }) {
    const { rows } = await pool.query(
      'INSERT INTO etapas (obra_id, nome, responsavel_id, percentual) VALUES ($1, $2, $3, $4) RETURNING *',
      [obraId, nome, responsavelId || null, percentual || 0]
    );
    return rows[0];
  },

  async atualizarStatus(id, status) {
    await pool.query('UPDATE etapas SET status = $1 WHERE id = $2', [status, id]);
  },

  async atualizarResponsavel(id, responsavelId) {
    await pool.query('UPDATE etapas SET responsavel_id = $1 WHERE id = $2', [responsavelId || null, id]);
  },
};

module.exports = etapaRepository;
