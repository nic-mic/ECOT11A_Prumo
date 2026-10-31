const pool = require('../db/pool');

const obraRepository = {
  // progresso: soma do peso (percentual) de cada etapa da obra, contando
  // metade pra etapa em andamento e tudo pra concluída (ver utils/obraStatus.js
  // — aqui é a mesma conta, só que em SQL pra não precisar de N+1 query).
  async listarTodas() {
    const { rows } = await pool.query(
      `SELECT obras.*,
              LEAST(100, ROUND(COALESCE((
                SELECT SUM(etapas.percentual * CASE etapas.status
                  WHEN 'concluida' THEN 1
                  WHEN 'andamento' THEN 0.5
                  ELSE 0
                END)
                FROM etapas WHERE etapas.obra_id = obras.id
              ), 0))) AS progresso
       FROM obras
       ORDER BY obras.nome`
    );
    return rows;
  },

  async buscarPorId(id) {
    const { rows } = await pool.query('SELECT * FROM obras WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async criar({ nome, endereco, cidade, estado, anotacoes, status, dataInicio, dataFim }) {
    const { rows } = await pool.query(
      `INSERT INTO obras (nome, endereco, cidade, estado, anotacoes, status, data_inicio, data_fim)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [nome, endereco || null, cidade || null, estado || null, anotacoes || null, status, dataInicio || null, dataFim || null]
    );
    return rows[0];
  },

  async atualizar(id, { nome, endereco, cidade, estado, anotacoes, status, dataInicio, dataFim }) {
    const { rows } = await pool.query(
      `UPDATE obras
       SET nome = $1, endereco = $2, cidade = $3, estado = $4, anotacoes = $5,
           status = $6, data_inicio = $7, data_fim = $8
       WHERE id = $9
       RETURNING id`,
      [nome, endereco || null, cidade || null, estado || null, anotacoes || null, status, dataInicio || null, dataFim || null, id]
    );
    return rows[0] || null;
  },

  async atualizarStatus(id, status) {
    await pool.query('UPDATE obras SET status = $1 WHERE id = $2', [status, id]);
  },

  async excluir(id) {
    await pool.query('DELETE FROM obras WHERE id = $1', [id]);
  },
};

module.exports = obraRepository;
