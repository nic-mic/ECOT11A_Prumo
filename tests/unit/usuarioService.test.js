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
    async renovarTokenDefinicaoSenha(id, { token, tokenExpira }) {
      const usuario = usuarios.find((u) => u.id === id && !u.senha_hash);
      if (!usuario) return null;
      Object.assign(usuario, { token_definicao_senha: token, token_definicao_senha_expira: tokenExpira });
      return { id };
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
    async atualizarDadosProprios(id, { nome, email, dataAdmissao }) {
      const usuario = usuarios.find((u) => u.id === id);
      if (!usuario) return null;
      Object.assign(usuario, { nome, email, data_admissao: dataAdmissao || null });
      return { id };
    },
    async atualizarFoto(id, fotoUrl) {
      const usuario = usuarios.find((u) => u.id === id);
      if (usuario) usuario.foto_url = fotoUrl;
    },
    estadoAtual: () => usuarios,
  };
}

describe('UsuarioService.gerarNovoLink', () => {
  test('troca o token de uma conta pendente: o antigo deixa de valer e o novo vale', async () => {
    const service = new UsuarioService(criarRepositorioFalso());
    const { usuario, token: antigo } = await service.criar({ nome: 'Rui', email: 'rui@prumo.local', perfil: 'trabalhador' });

    const resultado = await service.gerarNovoLink(usuario.id);

    expect(resultado.sucesso).toBe(true);
    expect((await service.verificarToken(antigo)).motivo).toBe('token_invalido');
    expect((await service.verificarToken(resultado.token)).sucesso).toBe(true);
  });

  test('recusa conta que já definiu a senha e usuário inexistente', async () => {
    const service = new UsuarioService(criarRepositorioFalso([{ id: 1, email: 'ana@prumo.local', senha_hash: 'hash' }]));

    expect(await service.gerarNovoLink(1)).toEqual({ sucesso: false, motivo: 'senha_ja_definida' });
    expect(await service.gerarNovoLink(99)).toEqual({ sucesso: false, motivo: 'nao_encontrado' });
  });
});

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

  test('rejeita conta desativada e não grava a senha', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);

    const { token } = await service.criar({ nome: 'Rafael Lima', email: 'rafael@prumo.local', perfil: 'trabalhador' });
    repositorio.estadoAtual()[0].ativo = false;

    const resultado = await service.definirSenha(token, 'senha-forte');

    expect(resultado).toEqual({ sucesso: false, motivo: 'inativo' });
    expect(repositorio.estadoAtual()[0].senha_hash).toBeNull();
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

describe('UsuarioService.atualizarDadosProprios', () => {
  test('atualiza nome, e-mail e data de admissão, sem tocar no perfil', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizarDadosProprios(1, { nome: 'Rafael Lima', email: 'rafael.lima@prumo.local', dataAdmissao: '2024-03-01' });

    expect(resultado.sucesso).toBe(true);
    expect(repositorio.estadoAtual()[0]).toMatchObject({ nome: 'Rafael Lima', email: 'rafael.lima@prumo.local', perfil: 'trabalhador' });
  });

  test('rejeita nome ou e-mail em branco', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizarDadosProprios(1, { nome: '', email: 'rafael@prumo.local' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('campos_obrigatorios');
  });

  test('rejeita e-mail com formato inválido', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizarDadosProprios(1, { nome: 'Rafael', email: 'nao-é-email' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('email_invalido');
  });

  test('rejeita e-mail que já pertence a outro usuário', async () => {
    const repositorio = criarRepositorioFalso([
      { id: 1, nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' },
      { id: 2, nome: 'Carla', email: 'carla@prumo.local', perfil: 'trabalhador' },
    ]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizarDadosProprios(1, { nome: 'Rafael', email: 'carla@prumo.local' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('email_em_uso');
  });
});

describe('UsuarioService.trocarSenha', () => {
  test('troca a senha quando a atual está correta', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);
    const { token } = await service.criar({ nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' });
    await service.definirSenha(token, 'senha-antiga');

    const resultado = await service.trocarSenha(1, { senhaAtual: 'senha-antiga', novaSenha: 'senha-nova-123', confirmarSenha: 'senha-nova-123' });

    expect(resultado.sucesso).toBe(true);
    const usuario = repositorio.estadoAtual()[0];
    expect(await bcrypt.compare('senha-nova-123', usuario.senha_hash)).toBe(true);
  });

  test('rejeita quando a senha atual está incorreta', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);
    const { token } = await service.criar({ nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' });
    await service.definirSenha(token, 'senha-antiga');

    const resultado = await service.trocarSenha(1, { senhaAtual: 'senha-errada', novaSenha: 'senha-nova-123', confirmarSenha: 'senha-nova-123' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('senha_atual_incorreta');
  });

  test('rejeita quando a nova senha e a confirmação não coincidem', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);
    const { token } = await service.criar({ nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' });
    await service.definirSenha(token, 'senha-antiga');

    const resultado = await service.trocarSenha(1, { senhaAtual: 'senha-antiga', novaSenha: 'senha-nova-123', confirmarSenha: 'outra-coisa' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('senha_invalida');
  });

  test('rejeita nova senha curta demais', async () => {
    const repositorio = criarRepositorioFalso();
    const service = new UsuarioService(repositorio);
    const { token } = await service.criar({ nome: 'Rafael', email: 'rafael@prumo.local', perfil: 'trabalhador' });
    await service.definirSenha(token, 'senha-antiga');

    const resultado = await service.trocarSenha(1, { senhaAtual: 'senha-antiga', novaSenha: 'curta', confirmarSenha: 'curta' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('senha_invalida');
  });

  test('rejeita usuário sem senha definida ainda (conta criada pelo administrador)', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, nome: 'Rafael', email: 'rafael@prumo.local', senha_hash: null }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.trocarSenha(1, { senhaAtual: 'qualquer', novaSenha: 'senha-nova-123', confirmarSenha: 'senha-nova-123' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('nao_encontrado');
  });
});

describe('UsuarioService.atualizarFoto', () => {
  test('salva a URL da foto', async () => {
    const repositorio = criarRepositorioFalso([{ id: 1, nome: 'Rafael' }]);
    const service = new UsuarioService(repositorio);

    const resultado = await service.atualizarFoto(1, '/uploads/avatars/usuario-1-123.jpg');

    expect(resultado.sucesso).toBe(true);
    expect(repositorio.estadoAtual()[0].foto_url).toBe('/uploads/avatars/usuario-1-123.jpg');
  });
});
