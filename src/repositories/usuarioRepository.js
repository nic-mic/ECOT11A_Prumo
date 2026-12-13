const pool = require('../db/pool');

const usuarioRepository = {
  async buscarPorEmail(email) {
    // lower() encontra também contas antigas, gravadas com maiúsculas. Se duas
    // só diferirem nisso, vale a de grafia idêntica à informada.
    const { rows } = await pool.query(
      'SELECT * FROM usuarios WHERE lower(email) = lower($1) ORDER BY (email = $1) DESC, id LIMIT 1',
      [email]
    );
    return rows[0] || null;
  },

  async buscarPorId(id) {
    const { rows } = await pool.query('SELECT * FROM usuarios WHERE id = $1', [id]);
    return rows[0] || null;
  },

  async listarTodos() {
    const { rows } = await pool.query('SELECT * FROM usuarios ORDER BY nome');
    return rows;
  },

  async registrarTentativaFalha(id, tentativas, bloqueadoUntil) {
    await pool.query('UPDATE usuarios SET tentativas_falhas = $1, bloqueado_until = $2 WHERE id = $3', [
      tentativas,
      bloqueadoUntil,
      id,
    ]);
  },

  // Roda a cada login bem-sucedido: zera o contador de tentativas e marca
  // quando foi o último acesso (exibido na tela de Usuários).
  async registrarLoginBemSucedido(id) {
    await pool.query(
      'UPDATE usuarios SET tentativas_falhas = 0, bloqueado_until = NULL, ultimo_login = now() WHERE id = $1',
      [id]
    );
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

  // Criado pelo administrador: sem senha_hash — fica "pendente" até o
  // próprio usuário definir a senha pelo link (token_definicao_senha).
  async criarPendente({ nome, email, perfil, token, tokenExpira }) {
    const { rows } = await pool.query(
      `INSERT INTO usuarios (nome, email, perfil, token_definicao_senha, token_definicao_senha_expira)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [nome, email, perfil, token, tokenExpira]
    );
    return rows[0] || null;
  },

  // A condição no UPDATE garante que só conta ainda sem senha recebe link novo,
  // mesmo se a pessoa ativar a conta nesse meio-tempo (aí retorna null).
  async renovarTokenDefinicaoSenha(id, { token, tokenExpira }) {
    const { rows } = await pool.query(
      `UPDATE usuarios
       SET token_definicao_senha = $1, token_definicao_senha_expira = $2
       WHERE id = $3 AND senha_hash IS NULL
       RETURNING id`,
      [token, tokenExpira, id]
    );
    return rows[0] || null;
  },

  async buscarPorTokenDefinicaoSenha(token) {
    const { rows } = await pool.query('SELECT * FROM usuarios WHERE token_definicao_senha = $1', [token]);
    return rows[0] || null;
  },

  async definirSenha(id, senhaHash) {
    await pool.query(
      `UPDATE usuarios
       SET senha_hash = $1, token_definicao_senha = NULL, token_definicao_senha_expira = NULL
       WHERE id = $2`,
      [senhaHash, id]
    );
  },

  async atualizar(id, { nome, email, perfil }) {
    const { rows } = await pool.query(
      `UPDATE usuarios SET nome = $1, email = $2, perfil = $3
       WHERE id = $4
       RETURNING id`,
      [nome, email, perfil, id]
    );
    return rows[0] || null;
  },

  async atualizarSituacao(id, ativo) {
    await pool.query('UPDATE usuarios SET ativo = $1 WHERE id = $2', [ativo, id]);
  },

  // Autoatualização pela tela de Perfil — não toca no campo perfil (papel),
  // que só um administrador muda, pelo painel de Usuários.
  async atualizarDadosProprios(id, { nome, email, dataAdmissao }) {
    const { rows } = await pool.query(
      `UPDATE usuarios SET nome = $1, email = $2, data_admissao = $3
       WHERE id = $4
       RETURNING id`,
      [nome, email, dataAdmissao || null, id]
    );
    return rows[0] || null;
  },

  async atualizarFoto(id, fotoUrl) {
    await pool.query('UPDATE usuarios SET foto_url = $1 WHERE id = $2', [fotoUrl, id]);
  },
};

module.exports = usuarioRepository;
