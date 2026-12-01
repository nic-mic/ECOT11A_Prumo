// Matriz de permissões (RBAC): quem pode abrir cada tela. Cobre os
// middlewares requireAuth/requireRole funcionando de ponta a ponta, montados
// nas rotas reais do app.
const request = require('supertest');
const app = require('../../src/app');
const { limparBanco, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

const PAGINAS_INTERNAS = ['/', '/obras', '/almoxarifado', '/usuarios', '/perfil'];

const MATRIZ_DE_ACESSO = {
  administrador: { '/': 200, '/obras': 200, '/almoxarifado': 200, '/usuarios': 200, '/perfil': 200 },
  almoxarife: { '/': 200, '/obras': 200, '/almoxarifado': 200, '/usuarios': 403, '/perfil': 200 },
  trabalhador: { '/': 200, '/obras': 200, '/almoxarifado': 403, '/usuarios': 403, '/perfil': 200 },
};

beforeEach(limparBanco);
afterAll(encerrarBanco);

describe('Visitante sem login', () => {
  test.each(PAGINAS_INTERNAS)('GET %s redireciona para /login', async (pagina) => {
    const resposta = await request(app).get(pagina);

    expect(resposta.status).toBe(302);
    expect(resposta.headers.location).toBe('/login');
  });

  test('não consegue criar obra por POST direto', async () => {
    const resposta = await request(app).post('/obras').type('form').send({ nome: 'Obra invasora' });

    expect(resposta.status).toBe(302);
    const total = await buscarUm('SELECT COUNT(*)::int AS n FROM obras');
    expect(total.n).toBe(0);
  });
});

describe.each(Object.keys(MATRIZ_DE_ACESSO))('Perfil %s', (perfil) => {
  test.each(PAGINAS_INTERNAS)(`GET %s responde com o status esperado`, async (pagina) => {
    const { agente } = await entrarComo(perfil);

    const resposta = await agente.get(pagina);

    expect(resposta.status).toBe(MATRIZ_DE_ACESSO[perfil][pagina]);
  });
});

describe('Ações bloqueadas por perfil (não só a tela, a operação também)', () => {
  test('trabalhador não consegue cadastrar material via POST', async () => {
    const { agente } = await entrarComo('trabalhador');

    const resposta = await agente
      .post('/almoxarifado')
      .type('form')
      .send({ codigo: 'X-1', nome: 'Areia', unidade: 'm3' });

    expect(resposta.status).toBe(403);
    const total = await buscarUm('SELECT COUNT(*)::int AS n FROM materiais');
    expect(total.n).toBe(0);
  });

  test('almoxarife não consegue criar usuário via POST', async () => {
    const { agente } = await entrarComo('almoxarife');

    const resposta = await agente
      .post('/usuarios')
      .type('form')
      .send({ nome: 'Intruso', email: 'intruso@obra.com', perfil: 'administrador' });

    expect(resposta.status).toBe(403);
    const intruso = await buscarUm('SELECT id FROM usuarios WHERE email = $1', ['intruso@obra.com']);
    expect(intruso).toBeNull();
  });
});
