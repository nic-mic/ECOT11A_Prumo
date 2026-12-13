// Fluxo do administrador: cria a conta (sem senha), o usuário ativa pelo
// link de definição de senha e passa a conseguir entrar.
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const { limparBanco, criarUsuario, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

let agente;
let admin;

beforeEach(async () => {
  await limparBanco();
  ({ agente, usuario: admin } = await entrarComo('administrador'));
});
afterAll(encerrarBanco);

async function criarPeloPainel(dados) {
  await agente.post('/usuarios').type('form').send(dados);
  return buscarUm('SELECT * FROM usuarios WHERE email = $1', [dados.email]);
}

describe('Criação de usuário pelo administrador', () => {
  test('cria a conta pendente (sem senha) com o perfil escolhido e mostra o link de ativação', async () => {
    const criado = await criarPeloPainel({ nome: 'João Almox', email: 'joao@obra.com', perfil: 'almoxarife' });

    expect(criado.perfil).toBe('almoxarife');
    expect(criado.senha_hash).toBeNull();
    expect(criado.token_definicao_senha).toBeTruthy();

    const lista = await agente.get('/usuarios');
    expect(lista.text).toContain(`/definir-senha/${criado.token_definicao_senha}`);
  });

  test('conta pendente não consegue entrar antes de definir a senha', async () => {
    await criarPeloPainel({ nome: 'João', email: 'joao@obra.com', perfil: 'trabalhador' });

    const resposta = await request(app).post('/login').type('form').send({ email: 'joao@obra.com', senha: 'qualquer-coisa' });

    expect(resposta.status).toBe(401);
    expect(resposta.text).toContain('Essa conta ainda não tem senha definida.');
  });

  test('recusa e-mail já usado com 409', async () => {
    await criarUsuario({ email: 'joao@obra.com' });

    const resposta = await agente.post('/usuarios').type('form').send({ nome: 'João', email: 'joao@obra.com', perfil: 'trabalhador' });

    expect(resposta.status).toBe(409);
  });
});

describe('Ativação pelo link (/definir-senha/:token)', () => {
  test('o usuário define a senha, entra logado e o link deixa de valer', async () => {
    const criado = await criarPeloPainel({ nome: 'João', email: 'joao@obra.com', perfil: 'trabalhador' });
    const link = `/definir-senha/${criado.token_definicao_senha}`;
    const novoUsuario = request.agent(app);

    const pagina = await novoUsuario.get(link);
    expect(pagina.status).toBe(200);
    expect(pagina.text).toContain('João');

    const resposta = await novoUsuario.post(link).type('form').send({ senha: 'minha-senha-1', confirmarSenha: 'minha-senha-1' });
    expect(resposta.headers.location).toBe('/');
    expect((await novoUsuario.get('/')).status).toBe(200);

    const reuso = await request(app).post(link).type('form').send({ senha: 'outra-senha-1', confirmarSenha: 'outra-senha-1' });
    expect(reuso.status).toBe(400);

    const login = await request(app).post('/login').type('form').send({ email: 'joao@obra.com', senha: 'minha-senha-1' });
    expect(login.headers.location).toBe('/');
  });

  test('link expirado é recusado', async () => {
    const criado = await criarPeloPainel({ nome: 'João', email: 'joao@obra.com', perfil: 'trabalhador' });
    // Regressão: expiração gravada pelo relógio do Postgres (UTC) e comparada
    // pelo Node (fuso local). Com TIMESTAMP sem fuso o link vencido era aceito.
    await pool.query("UPDATE usuarios SET token_definicao_senha_expira = now() - interval '1 hour' WHERE id = $1", [criado.id]);

    const resposta = await request(app)
      .post(`/definir-senha/${criado.token_definicao_senha}`)
      .type('form')
      .send({ senha: 'minha-senha-1', confirmarSenha: 'minha-senha-1' });

    expect(resposta.status).toBe(400);
    const salvo = await buscarUm('SELECT senha_hash FROM usuarios WHERE id = $1', [criado.id]);
    expect(salvo.senha_hash).toBeNull();
  });

  test('conta desativada não define senha nem entra pelo link; reativada, o link volta a servir', async () => {
    const { agente } = await entrarComo('administrador');
    await agente.post('/usuarios').type('form').send({ nome: 'Rui', email: 'rui@obra.com', perfil: 'administrador' });
    const rui = await buscarUm("SELECT * FROM usuarios WHERE email = 'rui@obra.com'");
    const link = `/definir-senha/${rui.token_definicao_senha}`;
    const senhas = { senha: 'senha-do-rui', confirmarSenha: 'senha-do-rui' };
    await agente.post(`/usuarios/${rui.id}/situacao`).type('form').send({ ativo: 'false' });

    const visitante = request.agent(app);
    const pagina = await visitante.get(link);
    const envio = await visitante.post(link).type('form').send(senhas);

    expect(pagina.text).toContain('Esta conta foi desativada. Fale com um administrador.');
    expect(pagina.text).not.toContain('name="senha"');
    expect(envio.status).toBe(400);
    expect((await visitante.get('/')).headers.location).toBe('/login');
    expect((await buscarUm('SELECT senha_hash FROM usuarios WHERE id = $1', [rui.id])).senha_hash).toBeNull();

    await agente.post(`/usuarios/${rui.id}/situacao`).type('form').send({ ativo: 'true' });
    const envioAposReativar = await visitante.post(link).type('form').send(senhas);
    expect(envioAposReativar.headers.location).toBe('/');
    expect((await visitante.get('/usuarios')).status).toBe(200);
  });

  test('token inexistente mostra a mensagem de link inválido', async () => {
    const resposta = await request(app).get('/definir-senha/token-que-nao-existe');

    expect(resposta.text).toContain('Esse link é inválido ou expirou.');
  });
});

describe('Novo link de ativação', () => {
  test('substitui um link expirado: a tela mostra o novo e ele ativa a conta', async () => {
    const criado = await criarPeloPainel({ nome: 'João', email: 'joao@obra.com', perfil: 'trabalhador' });
    await pool.query("UPDATE usuarios SET token_definicao_senha_expira = now() - interval '1 hour' WHERE id = $1", [criado.id]);

    expect((await agente.get('/usuarios')).text).toContain(`/usuarios/${criado.id}/link-ativacao`);
    await agente.post(`/usuarios/${criado.id}/link-ativacao`);

    const { token_definicao_senha: novo } = await buscarUm('SELECT token_definicao_senha FROM usuarios WHERE id = $1', [criado.id]);
    expect(novo).not.toBe(criado.token_definicao_senha);
    expect((await agente.get('/usuarios')).text).toContain(`/definir-senha/${novo}`);

    const senhas = { senha: 'minha-senha-1', confirmarSenha: 'minha-senha-1' };
    const antigo = await request(app).post(`/definir-senha/${criado.token_definicao_senha}`).type('form').send(senhas);
    const ativacao = await request(app).post(`/definir-senha/${novo}`).type('form').send(senhas);
    expect(antigo.status).toBe(400);
    expect(ativacao.headers.location).toBe('/');
  });

  test('conta com senha definida não mostra o botão nem recebe link', async () => {
    const outro = await criarUsuario({ email: 'ana@obra.com' });

    expect((await agente.get('/usuarios')).text).not.toContain(`/usuarios/${outro.id}/link-ativacao`);
    const resposta = await agente.post(`/usuarios/${outro.id}/link-ativacao`);

    expect(decodeURIComponent(resposta.headers.location)).toContain('já definiu a senha');
    const salvo = await buscarUm('SELECT token_definicao_senha FROM usuarios WHERE id = $1', [outro.id]);
    expect(salvo.token_definicao_senha).toBeNull();
  });

  test('só o administrador gera link', async () => {
    const criado = await criarPeloPainel({ nome: 'João', email: 'joao@obra.com', perfil: 'trabalhador' });
    const { agente: almoxarife } = await entrarComo('almoxarife');

    const resposta = await almoxarife.post(`/usuarios/${criado.id}/link-ativacao`);

    expect(resposta.status).toBe(403);
    const salvo = await buscarUm('SELECT token_definicao_senha FROM usuarios WHERE id = $1', [criado.id]);
    expect(salvo.token_definicao_senha).toBe(criado.token_definicao_senha);
  });
});

describe('Edição e situação de usuários', () => {
  test('administrador altera o perfil de outro usuário', async () => {
    const outro = await criarUsuario({ nome: 'Ana', email: 'ana@obra.com', perfil: 'trabalhador' });

    await agente.post(`/usuarios/${outro.id}`).type('form').send({ nome: 'Ana', email: 'ana@obra.com', perfil: 'almoxarife' });

    const salvo = await buscarUm('SELECT perfil FROM usuarios WHERE id = $1', [outro.id]);
    expect(salvo.perfil).toBe('almoxarife');
  });

  test('RN: administrador não pode alterar o próprio perfil', async () => {
    const resposta = await agente
      .post(`/usuarios/${admin.id}`)
      .type('form')
      .send({ nome: admin.nome, email: admin.email, perfil: 'trabalhador' });

    expect(resposta.status).toBe(409);
    const salvo = await buscarUm('SELECT perfil FROM usuarios WHERE id = $1', [admin.id]);
    expect(salvo.perfil).toBe('administrador');
  });

  test('desativar um usuário impede o login dele', async () => {
    const outro = await criarUsuario({ email: 'ana@obra.com' });

    await agente.post(`/usuarios/${outro.id}/situacao`).type('form').send({ ativo: 'false' });

    const salvo = await buscarUm('SELECT ativo FROM usuarios WHERE id = $1', [outro.id]);
    expect(salvo.ativo).toBe(false);
  });

  test('RN: administrador não pode desativar a própria conta', async () => {
    const resposta = await agente.post(`/usuarios/${admin.id}/situacao`).type('form').send({ ativo: 'false' });

    expect(decodeURIComponent(resposta.headers.location)).toContain('Você não pode desativar a própria conta.');
    const salvo = await buscarUm('SELECT ativo FROM usuarios WHERE id = $1', [admin.id]);
    expect(salvo.ativo).toBe(true);
  });
});
