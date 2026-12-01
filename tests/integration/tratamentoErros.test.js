// Falhas não podem derrubar o servidor nem expor detalhes técnicos: viram
// páginas de erro claras (404/403/500) e a aplicação continua respondendo.
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const { limparBanco, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

const FALHA_DO_BANCO = new Error('connection terminated unexpectedly');

function simularFalhaDoBanco() {
  jest.spyOn(pool, 'query').mockRejectedValueOnce(FALHA_DO_BANCO);
}

beforeEach(async () => {
  await limparBanco();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
afterAll(encerrarBanco);

describe('Página 404', () => {
  test('endereço inexistente mostra a página de erro, com link para o login', async () => {
    const resposta = await request(app).get('/pagina-que-nao-existe');

    expect(resposta.status).toBe(404);
    expect(resposta.text).toContain('Página não encontrada');
    expect(resposta.text).toContain('href="/login"');
  });

  test('obra inexistente mostra mensagem específica, com link para o painel', async () => {
    const { agente } = await entrarComo('administrador');

    const resposta = await agente.get('/obras/9999');

    expect(resposta.status).toBe(404);
    expect(resposta.text).toContain('Obra não encontrada.');
    expect(resposta.text).toContain('Voltar para o painel');
  });

  test('usuário inexistente mostra mensagem específica', async () => {
    const { agente } = await entrarComo('administrador');

    const resposta = await agente.get('/usuarios/9999/editar');

    expect(resposta.status).toBe(404);
    expect(resposta.text).toContain('Usuário não encontrado.');
  });
});

describe('Página 403', () => {
  test('perfil sem permissão vê a página de acesso não permitido', async () => {
    const { agente } = await entrarComo('trabalhador');

    const resposta = await agente.get('/usuarios');

    expect(resposta.status).toBe(403);
    expect(resposta.text).toContain('Acesso não permitido');
  });
});

describe('Falha do banco durante uma requisição (500)', () => {
  test('GET: responde com página amigável, sem expor a mensagem técnica', async () => {
    const { agente } = await entrarComo('administrador');
    simularFalhaDoBanco();

    const resposta = await agente.get('/obras');

    expect(resposta.status).toBe(500);
    expect(resposta.text).toContain('Algo deu errado');
    expect(resposta.text).not.toContain(FALHA_DO_BANCO.message);
    expect(console.error).toHaveBeenCalled();
  });

  test('POST: o erro do handler async é capturado (antes a requisição travava)', async () => {
    simularFalhaDoBanco();

    const resposta = await request(app).post('/login').type('form').send({ email: 'a@b.com', senha: 'x' });

    expect(resposta.status).toBe(500);
  });

  test('depois da falha, a aplicação continua atendendo normalmente', async () => {
    const { agente } = await entrarComo('administrador');
    simularFalhaDoBanco();
    await agente.get('/obras');

    const depois = await agente.get('/obras');

    expect(depois.status).toBe(200);
  });
});

describe('Conexão ociosa perdida', () => {
  test('erro emitido pelo pool é registrado em log, sem encerrar o processo', () => {
    expect(() => pool.emit('error', new Error('servidor do banco reiniciou'))).not.toThrow();
    expect(console.error).toHaveBeenCalled();
  });
});
