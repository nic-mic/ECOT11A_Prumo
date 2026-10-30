const bcrypt = require('bcryptjs');
const UsuarioService = require('../../src/services/usuarioService');

function criarRepositorioFalso(usuariosIniciais = []) {
  const usuarios = usuariosIniciais.map((u) => ({ ...u }));
  let proximoId = usuarios.length + 1;

  return {
    async buscarPorEmail(email) {
      return usuarios.find((u) => u.email === email) || null;
    },
    async buscarPorId(id) {
      return usuarios.find((u) => u.id === id) || null;
    },
    async listarTodos() {
      return usuarios.map((u) => ({ ...u }));
    },
    async criarPendente({ nome, email, perfil, token, tokenExpira }) {
      if (usuarios.some((u) => u.email === email)) return null;
      const criado = {
        id: proximoId,
        nome,
        email,
        perfil,
        ativo: true,
        senha_hash: null,
        token_definicao_senha: token,
        token_definicao_senha_expira: tokenExpira,
      };
      proximoId += 1;
      usuarios.push(criado);
      return criado;
    },
    async buscarPorTokenDefinicaoSenha(token) {
      return usuarios.find((u) => u.token_definicao_senha === token) || null;
    },
    async definirSenha(id, senhaHash) {
      const usuario = usuarios.find((u) => u.id === id);
      if (usuario) {
        usuario.senha_hash = senhaHash;
        usuario.token_definicao_senha = null;
        usuario.token_definicao_senha_expira = null;
      }
    },
    async atualizar(id, { nome, email, perfil }) {
      const usuario = usuarios.find((u) => u.id === id);
      if (!usuario) return null;
      Object.assign(usuario, { nome, email, perfil });
      return { id };
    },
    async atualizarSituacao(id, ativo) {
      const usuario = usuarios.find((u) => u.id === id);
      if (usuario) usuario.ativo = ativo;
    },
    estadoAtual: () => usuarios,
  };
}

describe('UsuarioService.criar', () => {
  test('cria usuário pendente (sem senha) com o perfil escolhido pelo administrador', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);

    const resultado = await service.criar({ nome: 'Rafael Lima', email: 'rafael@prumo.local', perfil: 'almoxarife' });

    expect(resultado.sucesso).toBe(true);
    expect(resultado.usuario.perfil).toBe('almoxarife');
    expect(resultado.token).toBeTruthy();
    expect(repositorio.estadoAtual()[0].senha_hash).toBeNull();
  });

  test('rejeita e-mail já cadastrado', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, email: 'rafael@prumo.local' }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.criar({ nome: 'Outro Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('email_em_uso');
  });
});

describe('UsuarioService.definirSenha', () => {
  test('define a senha (em hash) e invalida o token', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);

    const { token } = await service.criar({ nome: 'Rafael Lima', email: 'rafael@prumo.local', perfil: 'trabalhador' });
    const resultado = await service.definirSenha(token, 'senha-forte');

    expect(resultado.sucesso).toBe(true);
    const usuario = repositorio.estadoAtual()[0];
    expect(usuario.senha_hash).not.toBe('senha-forte');
    expect(await bcrypt.compare('senha-forte', usuario.senha_hash)).toBe(true);
    expect(usuario.token_definicao_senha).toBeNull();
  });

  test('rejeita token inexistente', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);

    const resultado = await service.definirSenha('token-que-nao-existe', 'senha-forte');

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('token_invalido');
  });

  test('rejeita token expirado', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);

    const { token } = await service.criar({ nome: 'Rafael Lima', email: 'rafael@prumo.local', perfil: 'trabalhador' });
    repositorio.estadoAtual()[0].token_definicao_senha_expira = new Date(Date.now() - 1000);

    const resultado = await service.definirSenha(token, 'senha-forte');

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('token_expirado');
  });
});

describe('UsuarioService.atualizar', () => {
  test('atualiza nome, e-mail e perfil normalmente', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizar(
      1,
      { nome: 'Rafael Lima', email: 'rafael@prumo.local', perfil: 'almoxarife' },
      { usuarioLogadoId: 99 }
    );

    expect(resultado.sucesso).toBe(true);
    expect(repositorio.estadoAtual()[0].perfil).toBe('almoxarife');
  });

  test('impede o administrador de rebaixar o próprio perfil', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, nome: 'Admin', email: 'admin@prumo.local', perfil: 'administrador' }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizar(
      1,
      { nome: 'Admin', email: 'admin@prumo.local', perfil: 'trabalhador' },
      { usuarioLogadoId: 1 }
    );

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('nao_pode_alterar_proprio_perfil');
    expect(repositorio.estadoAtual()[0].perfil).toBe('administrador');
  });

  test('permite o administrador editar nome/e-mail da própria conta mantendo o perfil', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, nome: 'Admin', email: 'admin@prumo.local', perfil: 'administrador' }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizar(
      1,
      { nome: 'Admin Prumo', email: 'admin@prumo.local', perfil: 'administrador' },
      { usuarioLogadoId: 1 }
    );

    expect(resultado.sucesso).toBe(true);
    expect(repositorio.estadoAtual()[0].nome).toBe('Admin Prumo');
  });

  test('rejeita quando o novo e-mail já pertence a outro usuário', async () => {
    const repositorio = criarRepositorioFalso([
      { id: 1, nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' },
      { id: 2, nome: 'Carla', email: 'carla@prumo.local', perfil: 'trabalhador' },
    ]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizar(
      1,
      { nome: 'Rafael', email: 'carla@prumo.local', perfil: 'trabalhador' },
      { usuarioLogadoId: 99 }
    );

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('email_em_uso');
  });
});

describe('UsuarioService.alternarSituacao', () => {
  test('ativa e desativa um usuário normalmente', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, ativo: true }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.alternarSituacao(1, false, { usuarioLogadoId: 99 });

    expect(resultado.sucesso).toBe(true);
    expect(repositorio.estadoAtual()[0].ativo).toBe(false);
  });

  test('impede o administrador de desativar a própria conta', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, ativo: true }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.alternarSituacao(1, false, { usuarioLogadoId: 1 });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('nao_pode_desativar_a_si_mesmo');
    expect(repositorio.estadoAtual()[0].ativo).toBe(true);
  });
});
