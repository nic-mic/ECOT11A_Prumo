const request = require('supertest');
const app = require('../../src/app');
const { limparBanco, criarUsuario, buscarUm, encerrarBanco, SENHA_PADRAO } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

let agente;
let usuario;

function parametroDoRedirect(resposta, nome) {
  return new URL(resposta.headers.location, 'http://localhost').searchParams.get(nome);
}

beforeEach(async () => {
  await limparBanco();
  ({ agente, usuario } = await entrarComo('trabalhador', { nome: 'Carlos', email: 'carlos@obra.com' }));
});
afterAll(encerrarBanco);

describe('Dados do próprio perfil', () => {
  test('mostra os dados do usuário logado', async () => {
    const resposta = await agente.get('/perfil');

    expect(resposta.status).toBe(200);
    expect(resposta.text).toContain('carlos@obra.com');
  });

  test('atualiza nome, e-mail e data de admissão', async () => {
    const resposta = await agente
      .post('/perfil')
      .type('form')
      .send({ nome: 'Carlos Silva', email: 'carlos.silva@obra.com', dataAdmissao: '2025-03-01' });

    expect(parametroDoRedirect(resposta, 'sucesso')).toBe('Dados atualizados.');
    const salvo = await buscarUm('SELECT nome, email, data_admissao FROM usuarios WHERE id = $1', [usuario.id]);
    expect(salvo).toEqual({ nome: 'Carlos Silva', email: 'carlos.silva@obra.com', data_admissao: '2025-03-01' });
  });

  test('recusa e-mail já usado por outra conta', async () => {
    await criarUsuario({ email: 'ocupado@obra.com' });

    const resposta = await agente.post('/perfil').type('form').send({ nome: 'Carlos', email: 'ocupado@obra.com' });

    expect(parametroDoRedirect(resposta, 'erro')).toBe('Esse e-mail já está em uso por outra conta.');
    const salvo = await buscarUm('SELECT email FROM usuarios WHERE id = $1', [usuario.id]);
    expect(salvo.email).toBe('carlos@obra.com');
  });
});

describe('Troca de senha', () => {
  test('com a senha atual correta, a nova senha passa a valer no login', async () => {
    const resposta = await agente
      .post('/perfil/senha')
      .type('form')
      .send({ senhaAtual: SENHA_PADRAO, novaSenha: 'nova-senha-123', confirmarSenha: 'nova-senha-123' });

    expect(parametroDoRedirect(resposta, 'sucesso')).toBe('Senha atualizada.');

    const login = await request(app).post('/login').type('form').send({ email: 'carlos@obra.com', senha: 'nova-senha-123' });
    expect(login.headers.location).toBe('/');
  });

  test('recusa quando a senha atual está errada', async () => {
    const resposta = await agente
      .post('/perfil/senha')
      .type('form')
      .send({ senhaAtual: 'errada', novaSenha: 'nova-senha-123', confirmarSenha: 'nova-senha-123' });

    expect(parametroDoRedirect(resposta, 'erroSenha')).toBe('Senha atual incorreta.');
  });
});
