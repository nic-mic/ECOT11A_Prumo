const pool = require('../db/pool');

const SQL_AJUSTAR_ESTOQUE = `
  UPDATE materiais
  SET quantidade = quantidade + $1
  WHERE id = $2 AND quantidade + $1 >= 0`;

const SQL_INSERIR_MOVIMENTACAO = `
  INSERT INTO movimentacoes_estoque (material_id, usuario_id, tipo, quantidade, obra_id)
  VALUES ($1, $2, $3, $4, $5)
  RETURNING *`;

const movimentacaoRepository = {
  // Ajusta o estoque e registra a movimentação numa única transação: ou as
  // duas coisas acontecem, ou nenhuma (estoque nunca muda sem histórico).
  // A condição no UPDATE impede estoque negativo mesmo com duas saídas
  // simultâneas que passaram juntas pela checagem da service — nesse caso
  // retorna null.
  async registrarComAjusteDeEstoque({ materialId, usuarioId, tipo, quantidade, obraId }) {
    const delta = tipo === 'entrada' ? quantidade : -quantidade;
    const cliente = await pool.connect();

    try {
      await cliente.query('BEGIN');

      const { rowCount } = await cliente.query(SQL_AJUSTAR_ESTOQUE, [delta, materialId]);
      if (rowCount === 0) {
        await cliente.query('ROLLBACK');
        return null;
      }

      const { rows } = await cliente.query(SQL_INSERIR_MOVIMENTACAO, [materialId, usuarioId, tipo, quantidade, obraId || null]);
      await cliente.query('COMMIT');
      return rows[0];
    } catch (erro) {
      await cliente.query('ROLLBACK');
      throw erro;
    } finally {
      cliente.release();
    }
  },
};

module.exports = movimentacaoRepository;
