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
    async registrarLoginBemSucedido() {
      usuario.tentativas_falhas = 0;
      usuario.bloqueado_until = null;
      usuario.ultimo_login = new Date();
    },
    estadoAtual: () => usuario,
  };
}

describe('AuthService.autenticar', () => {
  let senhaHash;

  beforeAll(async () => {
    senhaHash = await bcrypt.hash('senha-correta', 10);
  });

  function novoRepositorio(overrides = {}) {
    return criarRepositorioFalso({
      id: 1,
      email: 'tecnico@prumo.local',
      senha_hash: senhaHash,
      perfil: 'trabalhador',
      tentativas_falhas: 0,
      bloqueado_until: null,
      ativo: true,
      ...overrides,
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

  test('bloqueio vencido recomeça a contagem: são mais 5 tentativas até bloquear de novo', async () => {
    const repositorio = novoRepositorio({ tentativas_falhas: 5, bloqueado_until: new Date(Date.now() - 1000) });
    const service = new AuthService(repositorio);
    const motivos = [];

    for (let i = 0; i < 5; i += 1) {
      motivos.push((await service.autenticar('tecnico@prumo.local', 'senha-errada')).motivo);
    }

    expect(motivos).toEqual([...Array(4).fill('credenciais_invalidas'), 'bloqueado']);
    expect(repositorio.estadoAtual().tentativas_falhas).toBe(5);
  });

  test('zera as tentativas falhas depois de um login bem-sucedido', async () => {
    const repositorio = novoRepositorio();
    const service = new AuthService(repositorio);

    await service.autenticar('tecnico@prumo.local', 'senha-errada');
    await service.autenticar('tecnico@prumo.local', 'senha-correta');

    expect(repositorio.estadoAtual().tentativas_falhas).toBe(0);
  });

  test('rejeita login quando a conta está desativada, mesmo com a senha certa', async () => {
    const repositorio = novoRepositorio({ ativo: false });
    const service = new AuthService(repositorio);

    const resultado = await service.autenticar('tecnico@prumo.local', 'senha-correta');

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('inativo');
  });

  test('rejeita login quando o administrador criou a conta mas o usuário ainda não definiu a senha', async () => {
    const repositorio = novoRepositorio({ senha_hash: null });
    const service = new AuthService(repositorio);

    const resultado = await service.autenticar('tecnico@prumo.local', 'qualquer-coisa');

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('senha_nao_definida');
  });
});

function criarRepositorioDeCadastroFalso() {
  const usuarios = [];
  let proximoId = 1;

  return {
    async buscarPorEmail(email) {
      return usuarios.find((usuario) => usuario.email === email) || null;
    },
    async criar({ nome, email, senhaHash, perfil }) {
      if (usuarios.some((usuario) => usuario.email === email)) {
        return null;
      }
      const criado = { id: proximoId, nome, email, senhaHash, perfil };
      proximoId += 1;
      usuarios.push(criado);
      return criado;
    },
    listarTodos: () => usuarios,
  };
}

describe('AuthService.registrar', () => {
  test('cadastra um novo usuário sempre com o perfil trabalhador', async () => {
    const repositorio = criarRepositorioDeCadastroFalso();
    const service = new AuthService(repositorio);

    const resultado = await service.registrar({
      nome: 'Maria Técnica',
      email: 'maria@prumo.local',
      senha: 'senha-forte',
    });

    expect(resultado.sucesso).toBe(true);
    expect(resultado.usuario.perfil).toBe('trabalhador');
    expect(repositorio.listarTodos()).toHaveLength(1);
  });

  test('rejeita cadastro com e-mail já existente', async () => {
    const repositorio = criarRepositorioDeCadastroFalso();
    const service = new AuthService(repositorio);

    await service.registrar({ nome: 'Maria Técnica', email: 'maria@prumo.local', senha: 'senha-forte' });
    const resultado = await service.registrar({ nome: 'Outra Maria', email: 'maria@prumo.local', senha: 'outra-senha' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('email_em_uso');
    expect(repositorio.listarTodos()).toHaveLength(1);
  });

  test('salva a senha como hash, nunca em texto puro', async () => {
    const repositorio = criarRepositorioDeCadastroFalso();
    const service = new AuthService(repositorio);

    await service.registrar({ nome: 'Maria Técnica', email: 'maria@prumo.local', senha: 'senha-forte' });

    const [usuarioSalvo] = repositorio.listarTodos();
    expect(usuarioSalvo.senhaHash).not.toBe('senha-forte');
    expect(await bcrypt.compare('senha-forte', usuarioSalvo.senhaHash)).toBe(true);
  });
});
