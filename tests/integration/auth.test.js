const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const { limparBanco, criarUsuario, buscarUm, encerrarBanco, SENHA_PADRAO } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

const CADASTRO_VALIDO = {
  nome: 'Maria Pedreira',
  email: 'maria@obra.com',
  senha: 'senha-forte-1',
  confirmarSenha: 'senha-forte-1',
};

function tentarLogin(email, senha) {
  return request(app).post('/login').type('form').send({ email, senha });
}

beforeEach(limparBanco);
afterAll(encerrarBanco);

describe('Saúde da aplicação', () => {
  test('GET /health responde 200 com status ok', async () => {
    const resposta = await request(app).get('/health');

    expect(resposta.status).toBe(200);
    expect(resposta.body).toEqual({ status: 'ok' });
  });
});

describe('Cadastro público (/cadastro)', () => {
  test('cria a conta, grava a senha com hash e já deixa o usuário logado', async () => {
    const agente = request.agent(app);

    const resposta = await agente.post('/cadastro').type('form').send(CADASTRO_VALIDO);

    expect(resposta.status).toBe(302);
    expect(resposta.headers.location).toBe('/');

    const salvo = await buscarUm('SELECT * FROM usuarios WHERE email = $1', [CADASTRO_VALIDO.email]);
    expect(salvo.nome).toBe(CADASTRO_VALIDO.nome);
    expect(salvo.senha_hash).not.toBe(CADASTRO_VALIDO.senha);
    expect(salvo.senha_hash).toMatch(/^\$2[aby]\$/);

    const painel = await agente.get('/');
    expect(painel.status).toBe(200);
  });

  test('sempre cria como trabalhador, mesmo se o formulário for adulterado com outro perfil', async () => {
    await request(app)
      .post('/cadastro')
      .type('form')
      .send({ ...CADASTRO_VALIDO, perfil: 'administrador' });

    const salvo = await buscarUm('SELECT perfil FROM usuarios WHERE email = $1', [CADASTRO_VALIDO.email]);
    expect(salvo.perfil).toBe('trabalhador');
  });

  test('recusa e-mail já cadastrado com 409', async () => {
    await criarUsuario({ email: CADASTRO_VALIDO.email });

    const resposta = await request(app).post('/cadastro').type('form').send(CADASTRO_VALIDO);

    expect(resposta.status).toBe(409);
    expect(resposta.text).toContain('Esse e-mail já está cadastrado.');
  });

  test.each([
    ['senha curta', { senha: 'curta', confirmarSenha: 'curta' }, 'A senha deve ter pelo menos 8 caracteres.'],
    ['senhas diferentes', { confirmarSenha: 'outra-senha-1' }, 'As senhas não coincidem.'],
    ['e-mail inválido', { email: 'nao-e-email' }, 'Informe um e-mail válido.'],
    ['nome vazio', { nome: '' }, 'Preencha todos os campos.'],
  ])('recusa %s com 400 e não grava nada', async (_caso, alteracao, mensagem) => {
    const resposta = await request(app)
      .post('/cadastro')
      .type('form')
      .send({ ...CADASTRO_VALIDO, ...alteracao });

    expect(resposta.status).toBe(400);
    expect(resposta.text).toContain(mensagem);

    const total = await buscarUm('SELECT COUNT(*)::int AS n FROM usuarios');
    expect(total.n).toBe(0);
  });
});

describe('Login (/login)', () => {
  test('credenciais corretas criam a sessão, zeram tentativas e registram o último acesso', async () => {
    const usuario = await criarUsuario({ email: 'ana@obra.com' });

    const resposta = await tentarLogin('ana@obra.com', SENHA_PADRAO);

    expect(resposta.status).toBe(302);
    expect(resposta.headers.location).toBe('/');
    expect(resposta.headers['set-cookie']).toBeDefined();

    const salvo = await buscarUm('SELECT tentativas_falhas, ultimo_login FROM usuarios WHERE id = $1', [usuario.id]);
    expect(salvo.tentativas_falhas).toBe(0);
    // Regressão de fuso: now() do banco lido pelo Node tem que bater com o
    // relógio do Node (antes saía deslocado pela diferença de fuso).
    expect(Math.abs(salvo.ultimo_login.getTime() - Date.now())).toBeLessThan(60 * 1000);
  });

  test('bloqueio gravado pelo banco é respeitado pelo Node, qualquer que seja o fuso', async () => {
    await criarUsuario({ email: 'ana@obra.com' });
    await pool.query("UPDATE usuarios SET bloqueado_until = now() + interval '10 minutes' WHERE email = 'ana@obra.com'");

    const resposta = await tentarLogin('ana@obra.com', SENHA_PADRAO);

    expect(resposta.status).toBe(401);
    expect(resposta.text).toContain('Muitas tentativas incorretas.');
    // Mostra o horário de desbloqueio, em Brasília (o mesmo que o banco gravou).
    const salvo = await buscarUm("SELECT to_char(bloqueado_until AT TIME ZONE 'America/Sao_Paulo', 'HH24:MI') AS hora FROM usuarios WHERE email = 'ana@obra.com'");
    expect(resposta.text).toContain(`tente novamente a partir das ${salvo.hora}`);
  });

  test('senha errada responde 401 e incrementa o contador de tentativas', async () => {
    const usuario = await criarUsuario({ email: 'ana@obra.com' });

    const resposta = await tentarLogin('ana@obra.com', 'senha-errada');

    expect(resposta.status).toBe(401);
    expect(resposta.text).toContain('Usuário ou senha inválidos.');
    expect(resposta.text).toContain('após 5 tentativas incorretas seguidas, a conta fica bloqueada por 15 minutos');

    const salvo = await buscarUm('SELECT tentativas_falhas FROM usuarios WHERE id = $1', [usuario.id]);
    expect(salvo.tentativas_falhas).toBe(1);
  });

  test('e-mail inexistente responde 401 com a mesma mensagem genérica', async () => {
    const resposta = await tentarLogin('ninguem@obra.com', SENHA_PADRAO);

    expect(resposta.status).toBe(401);
    expect(resposta.text).toContain('Usuário ou senha inválidos.');
  });

  test('bloqueia a conta por 15 minutos após 5 tentativas incorretas, mesmo com a senha certa depois', async () => {
    const usuario = await criarUsuario({ email: 'ana@obra.com' });

    for (let i = 0; i < 5; i++) {
      await tentarLogin('ana@obra.com', 'senha-errada');
    }

    const salvo = await buscarUm('SELECT tentativas_falhas, bloqueado_until FROM usuarios WHERE id = $1', [usuario.id]);
    expect(salvo.tentativas_falhas).toBe(5);
    const minutosDeBloqueio = (new Date(salvo.bloqueado_until) - new Date()) / 60000;
    expect(minutosDeBloqueio).toBeGreaterThan(14);
    expect(minutosDeBloqueio).toBeLessThanOrEqual(15);

    const comSenhaCerta = await tentarLogin('ana@obra.com', SENHA_PADRAO);
    expect(comSenhaCerta.status).toBe(401);
    expect(comSenhaCerta.text).toContain('Muitas tentativas incorretas.');
    expect(comSenhaCerta.text).toContain('bloqueada por 15 minutos');
  });

  test('passados os 15 minutos, errar uma vez não bloqueia de novo', async () => {
    const usuario = await criarUsuario({ email: 'ana@obra.com' });
    for (let i = 0; i < 5; i++) {
      await tentarLogin('ana@obra.com', 'senha-errada');
    }
    await pool.query("UPDATE usuarios SET bloqueado_until = now() - interval '1 minute' WHERE id = $1", [usuario.id]);

    const erroUnico = await tentarLogin('ana@obra.com', 'senha-errada');

    expect(erroUnico.text).toContain('Usuário ou senha inválidos.');
    const salvo = await buscarUm('SELECT tentativas_falhas, bloqueado_until FROM usuarios WHERE id = $1', [usuario.id]);
    expect(salvo).toEqual({ tentativas_falhas: 1, bloqueado_until: null });
    expect((await tentarLogin('ana@obra.com', SENHA_PADRAO)).headers.location).toBe('/');
  });

  test('conta desativada não consegue entrar', async () => {
    await criarUsuario({ email: 'ana@obra.com', ativo: false });

    const resposta = await tentarLogin('ana@obra.com', SENHA_PADRAO);

    expect(resposta.status).toBe(401);
    expect(resposta.text).toContain('Esta conta foi desativada.');
  });

  test('usuário já logado que abre /login é mandado para o painel', async () => {
    const { agente } = await entrarComo('trabalhador');

    const resposta = await agente.get('/login');

    expect(resposta.status).toBe(302);
    expect(resposta.headers.location).toBe('/');
  });
});

describe('Logout (/logout)', () => {
  test('encerra a sessão: depois dele as páginas internas voltam a exigir login', async () => {
    const { agente } = await entrarComo('trabalhador');

    const saida = await agente.post('/logout');
    expect(saida.headers.location).toBe('/login');

    const painel = await agente.get('/');
    expect(painel.status).toBe(302);
    expect(painel.headers.location).toBe('/login');
  });
});
