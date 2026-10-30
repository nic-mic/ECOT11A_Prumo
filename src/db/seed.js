require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./pool');

async function seed() {
  const nome = process.env.SEED_ADMIN_NOME || 'Administrador';
  const email = process.env.SEED_ADMIN_EMAIL || 'admin@prumo.local';
  const senha = process.env.SEED_ADMIN_SENHA || 'admin123';

  const senhaHash = await bcrypt.hash(senha, 10);

  const { rows } = await pool.query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES ($1, $2, $3, 'administrador')
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [nome, email, senhaHash]
  );

  if (rows[0]) {
    console.log(`Usuário administrador criado: ${email} / senha: ${senha}`);
  } else {
    console.log(`Usuário ${email} já existia, nada foi alterado.`);
  }

  await pool.end();
}

seed().catch((erro) => {
  console.error('Erro ao executar seed:', erro);
  process.exitCode = 1;
});
