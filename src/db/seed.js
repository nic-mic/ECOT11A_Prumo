require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('./pool');

const SENHA_PADRAO = 'admin123';
const EM_PRODUCAO = process.env.NODE_ENV === 'production';

// Em produção a senha do administrador precisa vir de SEED_ADMIN_SENHA: a
// senha padrão está escrita no README, então usá-la num sistema público
// deixaria qualquer pessoa entrar como administrador.
function senhaDoAdmin() {
  const senha = process.env.SEED_ADMIN_SENHA;
  if (senha) return senha;
  if (EM_PRODUCAO) {
    throw new Error('Defina SEED_ADMIN_SENHA: em produção a senha padrão do administrador não é aceita.');
  }
  return SENHA_PADRAO;
}

// Recuperação de acesso sem shell no servidor (o plano gratuito do Render não
// tem): com REDEFINIR_SENHA_ADMIN=true, o próximo start grava a senha atual
// de SEED_ADMIN_SENHA, desbloqueia a conta e garante que ela é um
// administrador ativo. É opt-in porque, sem isso, cada reinício desfaria uma
// troca de senha feita pela tela de Perfil. Retire a variável depois de usar.
async function redefinirAdmin(email, senhaHash) {
  await pool.query(
    `UPDATE usuarios
     SET senha_hash = $1, perfil = 'administrador', ativo = true,
         tentativas_falhas = 0, bloqueado_until = NULL,
         token_definicao_senha = NULL, token_definicao_senha_expira = NULL
     WHERE email = $2`,
    [senhaHash, email]
  );
  console.log(`Senha do administrador ${email} redefinida e conta desbloqueada (REDEFINIR_SENHA_ADMIN). Remova a variável.`);
}

async function seed() {
  const nome = process.env.SEED_ADMIN_NOME || 'Administrador';
  const email = process.env.SEED_ADMIN_EMAIL || 'admin@prumo.local';
  const senha = senhaDoAdmin();

  const senhaHash = await bcrypt.hash(senha, 10);

  const { rows } = await pool.query(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES ($1, $2, $3, 'administrador')
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [nome, email, senhaHash]
  );

  if (!rows[0] && process.env.REDEFINIR_SENHA_ADMIN === 'true') {
    await redefinirAdmin(email, senhaHash);
  } else if (!rows[0]) {
    console.log(`Usuário ${email} já existia, nada foi alterado.`);
  } else if (process.env.SEED_ADMIN_SENHA) {
    // Senha definida por variável de ambiente: não vai para o log.
    console.log(`Usuário administrador criado: ${email} (senha definida em SEED_ADMIN_SENHA).`);
  } else {
    console.log(`Usuário administrador criado: ${email} / senha: ${senha}`);
  }
}

seed()
  .catch((erro) => {
    console.error('Erro ao executar seed:', erro.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
