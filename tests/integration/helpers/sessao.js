// Cria um "navegador" do Supertest (agent guarda o cookie de sessão entre
// requisições) já autenticado pelo formulário real de login.
const request = require('supertest');
const app = require('../../../src/app');
const { criarUsuario, SENHA_PADRAO } = require('./banco');

async function entrarComo(perfil, dadosUsuario = {}) {
  const usuario = await criarUsuario({ perfil, ...dadosUsuario });
  const agente = request.agent(app);

  const resposta = await agente
    .post('/login')
    .type('form')
    .send({ email: usuario.email, senha: dadosUsuario.senha || SENHA_PADRAO });

  if (resposta.status !== 302 || resposta.headers.location !== '/') {
    throw new Error(`Login de teste falhou para o perfil "${perfil}" (status ${resposta.status}).`);
  }

  return { agente, usuario };
}

module.exports = { entrarComo };
