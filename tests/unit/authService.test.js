const bcrypt = require('bcryptjs');
const AuthService = require('../../src/services/authService');

function criarRepositorioFalso(usuarioInicial) {
  const usuario = { ...usuarioInicial };

  return {
    async buscarPorEmail(email) {
      return email === usuario.email ? { ...usuario } : null;
    },
    async registrarTentativaFalha(id, tentativas, bloqueadoUntil) {
      usuario.tentativas_falhas = tentativas;
      usuario.bloqueado_until = bloqueadoUntil;
    },
    async resetarTentativas() {
      usuario.tentativas_falhas = 0;
      usuario.bloqueado_until = null;
    },
    estadoAtual: () => usuario,
  };
}

describe('AuthService.autenticar', () => {
  let senhaHash;

  beforeAll(async () => {
    senhaHash = await bcrypt.hash('senha-correta', 10);
  });

  function novoRepositorio() {
    return criarRepositorioFalso({
      id: 1,
      email: 'tecnico@prumo.local',
      senha_hash: senhaHash,
      perfil: 'trabalhador',
      tentativas_falhas: 0,
      bloqueado_until: null,
    });
  }

  test('autentica com sucesso quando a senha está correta', async () => {
    const service = new AuthService(novoRepositorio());

    const resultado = await service.autenticar('tecnico@prumo.local', 'senha-correta');

    expect(resultado.sucesso).toBe(true);
    expect(resultado.usuario.perfil).toBe('trabalhador');
  });

  test('rejeita quando o e-mail não existe', async () => {
    const service = new AuthService(novoRepositorio());

    const resultado = await service.autenticar('naoexiste@prumo.local', 'qualquer');

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('credenciais_invalidas');
  });

  test('incrementa as tentativas falhas a cada senha incorreta', async () => {
    const repositorio = novoRepositorio();
    const service = new AuthService(repositorio);

    await service.autenticar('tecnico@prumo.local', 'senha-errada');

    expect(repositorio.estadoAtual().tentativas_falhas).toBe(1);
  });

  test('bloqueia o usuário após 5 tentativas incorretas consecutivas', async () => {
    const repositorio = novoRepositorio();
    const service = new AuthService(repositorio);

    for (let i = 0; i < 5; i += 1) {
      await service.autenticar('tecnico@prumo.local', 'senha-errada');
    }

    const resultado = await service.autenticar('tecnico@prumo.local', 'senha-correta');

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('bloqueado');
  });

  test('zera as tentativas falhas depois de um login bem-sucedido', async () => {
    const repositorio = novoRepositorio();
    const service = new AuthService(repositorio);

    await service.autenticar('tecnico@prumo.local', 'senha-errada');
    await service.autenticar('tecnico@prumo.local', 'senha-correta');

    expect(repositorio.estadoAtual().tentativas_falhas).toBe(0);
  });
});
