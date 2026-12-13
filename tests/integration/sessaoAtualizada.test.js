// A sessão guarda uma cópia do usuário feita no login. Desativar a conta ou
// mudar o perfil precisa valer já na próxima requisição, não só no próximo login.
const { limparBanco, criarUsuario, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

beforeEach(limparBanco);
afterAll(encerrarBanco);

describe('Sessão aberta de um usuário alterado pelo administrador', () => {
  test('desativado perde o acesso na hora, em todas as telas', async () => {
    const { agente: admin } = await entrarComo('administrador');
    const { agente: outro, usuario } = await entrarComo('administrador');
    expect((await outro.get('/usuarios')).status).toBe(200);

    await admin.post(`/usuarios/${usuario.id}/situacao`).type('form').send({ ativo: 'false' });

    for (const pagina of ['/', '/obras', '/almoxarifado', '/usuarios', '/perfil']) {
      const resposta = await outro.get(pagina);
      expect(resposta.status).toBe(302);
      expect(resposta.headers.location).toBe('/login');
    }
    expect((await outro.get('/login')).status).toBe(200); // sem laço de redirecionamento
  });

  test('desativado não consegue gravar nada', async () => {
    const { agente: admin } = await entrarComo('administrador');
    const { agente: outro, usuario } = await entrarComo('administrador');
    await admin.post(`/usuarios/${usuario.id}/situacao`).type('form').send({ ativo: 'false' });

    const resposta = await outro.post('/obras').type('form').send({ nome: 'Obra indevida' });

    expect(resposta.headers.location).toBe('/login');
    expect((await buscarUm('SELECT COUNT(*)::int AS n FROM obras')).n).toBe(0);
  });

  test('reativado precisa entrar de novo: a sessão antiga não volta a valer', async () => {
    const { agente: admin } = await entrarComo('administrador');
    const { agente: outro, usuario } = await entrarComo('trabalhador');
    await admin.post(`/usuarios/${usuario.id}/situacao`).type('form').send({ ativo: 'false' });
    await outro.get('/');
    await admin.post(`/usuarios/${usuario.id}/situacao`).type('form').send({ ativo: 'true' });

    expect((await outro.get('/')).headers.location).toBe('/login');
  });

  test('perfil rebaixado perde as telas e o menu do perfil antigo', async () => {
    const { agente: admin } = await entrarComo('administrador');
    const { agente: outro, usuario } = await entrarComo('administrador');

    await admin
      .post(`/usuarios/${usuario.id}`)
      .type('form')
      .send({ nome: usuario.nome, email: usuario.email, perfil: 'trabalhador' });

    expect((await outro.get('/usuarios')).status).toBe(403);
    const painel = await outro.get('/');
    expect(painel.status).toBe(200);
    expect(painel.text).not.toContain('href="/usuarios"');
  });

  test('os demais usuários continuam conectados', async () => {
    const { agente: admin } = await entrarComo('administrador');
    const { agente: colega } = await entrarComo('trabalhador');
    const alvo = await criarUsuario();

    await admin.post(`/usuarios/${alvo.id}/situacao`).type('form').send({ ativo: 'false' });

    expect((await admin.get('/usuarios')).status).toBe(200);
    expect((await colega.get('/obras')).status).toBe(200);
  });
});
