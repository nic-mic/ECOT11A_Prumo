// Um nome só de espaços passava pela validação e quebrava o cálculo das
// iniciais (avatar) — um cadastro público derrubava a tela de Usuários.
const request = require('supertest');
const app = require('../../src/app');
const { limparBanco, criarUsuario, criarObra, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

const NOME_EM_BRANCO = '   ';
const SENHA = 'senha-segura-123';

beforeEach(limparBanco);
afterAll(encerrarBanco);

describe('Nome só com espaços', () => {
  test('cadastro público é recusado e a tela de Usuários continua abrindo', async () => {
    const { agente: admin } = await entrarComo('administrador');

    const cadastro = await request(app)
      .post('/cadastro')
      .type('form')
      .send({ nome: NOME_EM_BRANCO, email: 'branco@teste.local', senha: SENHA, confirmarSenha: SENHA });

    expect(cadastro.status).toBe(400);
    expect(cadastro.text).toContain('Preencha todos os campos.');
    expect(await buscarUm("SELECT id FROM usuarios WHERE email = 'branco@teste.local'")).toBeNull();
    expect((await admin.get('/usuarios')).status).toBe(200);
  });

  test('administrador não cria nem edita usuário com nome em branco', async () => {
    const { agente: admin } = await entrarComo('administrador');
    const alvo = await criarUsuario({ nome: 'Beto' });

    const criacao = await admin
      .post('/usuarios')
      .type('form')
      .send({ nome: NOME_EM_BRANCO, email: 'novo@teste.local', perfil: 'trabalhador' });
    const edicao = await admin
      .post(`/usuarios/${alvo.id}`)
      .type('form')
      .send({ nome: NOME_EM_BRANCO, email: alvo.email, perfil: 'trabalhador' });

    expect(criacao.status).toBe(400);
    expect(edicao.status).toBe(400);
    expect((await buscarUm('SELECT nome FROM usuarios WHERE id = $1', [alvo.id])).nome).toBe('Beto');
  });

  test('usuário não apaga o próprio nome pela tela de Perfil', async () => {
    const { agente, usuario } = await entrarComo('trabalhador', { nome: 'Caio' });

    const resposta = await agente.post('/perfil').type('form').send({ nome: NOME_EM_BRANCO, email: usuario.email });

    expect(decodeURIComponent(resposta.headers.location)).toContain('erro=Preencha nome e e-mail.');
    expect((await buscarUm('SELECT nome FROM usuarios WHERE id = $1', [usuario.id])).nome).toBe('Caio');
  });

  test('registro antigo já gravado com nome em branco não derruba a listagem', async () => {
    const { agente: admin } = await entrarComo('administrador');
    await criarUsuario({ nome: NOME_EM_BRANCO });

    expect((await admin.get('/usuarios')).status).toBe(200);
  });
});

describe('Nome da obra só com espaços', () => {
  test('é recusado na criação', async () => {
    const { agente } = await entrarComo('administrador');

    const resposta = await agente.post('/obras').type('form').send({ nome: NOME_EM_BRANCO });

    expect(resposta.status).toBe(400);
    expect(resposta.text).toContain('Informe o nome da obra.');
    expect(await buscarUm('SELECT id FROM obras')).toBeNull();
  });

  test('é recusado na edição e mantém o nome anterior', async () => {
    const { agente } = await entrarComo('administrador');
    const obra = await criarObra({ nome: 'Ponte' });

    const resposta = await agente.post(`/obras/${obra.id}`).type('form').send({ nome: NOME_EM_BRANCO, status: 'planejada' });

    expect(decodeURIComponent(resposta.headers.location)).toContain('Informe o nome da obra.');
    expect((await buscarUm('SELECT nome FROM obras')).nome).toBe('Ponte');
  });
});
