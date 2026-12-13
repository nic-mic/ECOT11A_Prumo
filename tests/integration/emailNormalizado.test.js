// O mesmo e-mail com maiúsculas diferentes é a mesma conta: no login, no
// cadastro, no painel de Usuários e no Perfil.
const request = require('supertest');
const app = require('../../src/app');
const { limparBanco, criarUsuario, buscarUm, encerrarBanco, SENHA_PADRAO } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

const CADASTRO = { nome: 'Ana', senha: SENHA_PADRAO, confirmarSenha: SENHA_PADRAO };
const enviar = (cliente, url, dados) => cliente.post(url).type('form').send(dados);
const emailDe = (id) => buscarUm('SELECT email FROM usuarios WHERE id = $1', [id]).then((usuario) => usuario.email);
const total = () => buscarUm('SELECT COUNT(*)::int AS n FROM usuarios').then((resultado) => resultado.n);

beforeEach(limparBanco);
afterAll(encerrarBanco);

describe('E-mail sem diferença entre maiúsculas e minúsculas', () => {
  test.each(['ana@obra.com', 'ANA@obra.com', ' Ana@Obra.com '])('entra digitando "%s"', async (email) => {
    await criarUsuario({ email: 'ana@obra.com' });

    const resposta = await enviar(request(app), '/login', { email, senha: SENHA_PADRAO });

    expect(resposta.headers.location).toBe('/');
  });

  test('conta antiga gravada com maiúsculas continua entrando, digitada de qualquer jeito', async () => {
    await criarUsuario({ email: 'Ana@Obra.com' });

    for (const email of ['Ana@Obra.com', 'ana@obra.com']) {
      expect((await enviar(request(app), '/login', { email, senha: SENHA_PADRAO })).headers.location).toBe('/');
    }
  });

  test('contas antigas que só diferem nas maiúsculas continuam separadas no login', async () => {
    await criarUsuario({ nome: 'Ana Maiúscula', email: 'Ana@obra.com', senha: 'senha-da-primeira' });
    await criarUsuario({ nome: 'Ana Minúscula', email: 'ana@obra.com', senha: 'senha-da-segunda' });

    // A segunda entra primeiro: sem a prioridade da grafia exata, o banco devolveria a primeira.
    const segunda = await enviar(request(app), '/login', { email: 'ana@obra.com', senha: 'senha-da-segunda' });
    const primeira = await enviar(request(app), '/login', { email: 'Ana@obra.com', senha: 'senha-da-primeira' });

    expect([primeira.headers.location, segunda.headers.location]).toEqual(['/', '/']);
  });

  test('cadastro grava em minúsculas e não duplica a conta', async () => {
    const primeiro = await enviar(request(app), '/cadastro', { ...CADASTRO, email: 'Ana@Obra.com' });
    const repetido = await enviar(request(app), '/cadastro', { ...CADASTRO, email: 'ANA@OBRA.COM' });

    expect(primeiro.headers.location).toBe('/');
    expect(repetido.status).toBe(409);
    expect((await buscarUm('SELECT email FROM usuarios')).email).toBe('ana@obra.com');
    expect(await total()).toBe(1);
  });

  test('painel e perfil recusam o e-mail de outra conta e gravam em minúsculas', async () => {
    const { agente: admin, usuario } = await entrarComo('administrador', { email: 'admin@obra.com' });
    const beto = await criarUsuario({ nome: 'Beto', email: 'beto@obra.com' });
    await criarUsuario({ email: 'ana@obra.com' });

    const criacao = await enviar(admin, '/usuarios', { nome: 'Outra', email: 'ANA@obra.com', perfil: 'trabalhador' });
    const edicao = await enviar(admin, `/usuarios/${beto.id}`, { nome: 'Beto', email: 'ANA@obra.com', perfil: 'trabalhador' });
    const perfil = await enviar(admin, '/perfil', { nome: 'Admin', email: 'ANA@obra.com' });
    expect([criacao.status, edicao.status]).toEqual([409, 409]);
    expect(decodeURIComponent(perfil.headers.location)).toContain('já está em uso');

    await enviar(admin, `/usuarios/${beto.id}`, { nome: 'Beto', email: 'Beto.Novo@obra.com', perfil: 'trabalhador' });
    await enviar(admin, '/perfil', { nome: 'Admin', email: 'Chefe@obra.com' });
    expect(await emailDe(beto.id)).toBe('beto.novo@obra.com');
    expect(await emailDe(usuario.id)).toBe('chefe@obra.com');
  });
});

describe('E-mail inválido no painel de Usuários', () => {
  test('é recusado na criação e na edição', async () => {
    const { agente: admin } = await entrarComo('administrador');
    const beto = await criarUsuario({ nome: 'Beto', email: 'beto@obra.com' });

    const criacao = await enviar(admin, '/usuarios', { nome: 'Caio', email: 'nao-e-email', perfil: 'trabalhador' });
    const edicao = await enviar(admin, `/usuarios/${beto.id}`, { nome: 'Beto', email: 'nao-e-email', perfil: 'trabalhador' });

    for (const resposta of [criacao, edicao]) {
      expect(resposta.status).toBe(400);
      expect(resposta.text).toContain('Informe um e-mail válido.');
    }
    expect(await total()).toBe(2);
    expect(await emailDe(beto.id)).toBe('beto@obra.com');
  });
});
