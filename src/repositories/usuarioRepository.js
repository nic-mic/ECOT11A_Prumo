const pool = require('../db/pool');

const usuarioRepository = {
  async buscarPorEmail(email) {
    const { rows } = await pool.query('SELECT * FROM usuarios WHERE email = $1', [email]);
    return rows[0] || null;
  },

  async registrarTentativaFalha(id, tentativas, bloqueadoUntil) {
    await pool.query('UPDATE usuarios SET tentativas_falhas = $1, bloqueado_until = $2 WHERE id = $3', [
      tentativas,
      bloqueadoUntil,
      id,
    ]);
  },

  async resetarTentativas(id) {
    await pool.query('UPDATE usuarios SET tentativas_falhas = 0, bloqueado_until = NULL WHERE id = $1', [id]);
  },

  async criar({ nome, email, senhaHash, perfil }) {
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nome, email, senha_hash, perfil)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [nome, email, senhaHash, perfil]
    );
    return rows[0] || null;
  },
};

module.exports = usuarioRepository;
