// Só espaços não conta como preenchimento. No nome do usuário isso chegava a
// quebrar o cálculo das iniciais (avatar): um cadastro público derrubava a
// tela de Usuários.
const request = require('supertest');
const app = require('../../src/app');
const { limparBanco, criarUsuario, criarObra, criarMaterial, buscarUm, encerrarBanco } = require('./helpers/banco');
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

describe('Etapa e material só com espaços', () => {
  test('nome da etapa é recusado na criação e na edição', async () => {
    const { agente } = await entrarComo('administrador');
    const obra = await criarObra();
    await agente.post(`/obras/${obra.id}/etapas`).type('form').send({ nome: 'Fundação' });
    const etapa = await buscarUm('SELECT id FROM etapas');

    for (const url of [`/obras/${obra.id}/etapas`, `/obras/${obra.id}/etapas/${etapa.id}`]) {
      const resposta = await agente.post(url).type('form').send({ nome: NOME_EM_BRANCO });
      expect(decodeURIComponent(resposta.headers.location)).toContain('Informe o nome da etapa.');
    }
    expect(await buscarUm("SELECT COUNT(*)::int AS total, MIN(nome) AS nome FROM etapas")).toEqual({ total: 1, nome: 'Fundação' });
  });

  test.each(['codigo', 'nome', 'unidade'])('%s do material é recusado na criação e na edição', async (campo) => {
    const { agente } = await entrarComo('almoxarife');
    const material = await criarMaterial({ codigo: 'M-1' });
    const dados = { codigo: 'M-2', nome: 'Areia', unidade: 'm3', [campo]: NOME_EM_BRANCO };

    const criacao = await agente.post('/almoxarifado').type('form').send(dados);
    const edicao = await agente.post(`/almoxarifado/${material.id}`).type('form').send(dados);

    expect(criacao.status).toBe(400);
    expect(criacao.text).toContain('Preencha código, nome e unidade.');
    expect(decodeURIComponent(edicao.headers.location)).toContain('Preencha código, nome e unidade.');
    expect(await buscarUm('SELECT COUNT(*)::int AS total, MIN(codigo) AS codigo FROM materiais')).toEqual({ total: 1, codigo: 'M-1' });
  });
});

describe('Senha só com espaços', () => {
  test('é recusada no cadastro, no link de ativação e na troca de senha', async () => {
    const senhas = { senha: ' '.repeat(10), confirmarSenha: ' '.repeat(10) };
    const { agente } = await entrarComo('administrador');
    await agente.post('/usuarios').type('form').send({ nome: 'Rui', email: 'rui@teste.local', perfil: 'trabalhador' });
    const rui = await buscarUm("SELECT token_definicao_senha AS token FROM usuarios WHERE email = 'rui@teste.local'");

    const cadastro = await request(app).post('/cadastro').type('form').send({ nome: 'Ana', email: 'ana@teste.local', ...senhas });
    const ativacao = await request(app).post(`/definir-senha/${rui.token}`).type('form').send(senhas);
    const troca = await agente
      .post('/perfil/senha')
      .type('form')
      .send({ senhaAtual: SENHA, novaSenha: senhas.senha, confirmarSenha: senhas.senha });

    const mensagem = 'Preencha a senha e a confirmação.';
    expect([cadastro.status, ativacao.status]).toEqual([400, 400]);
    expect(cadastro.text).toContain(mensagem);
    expect(ativacao.text).toContain(mensagem);
    expect(decodeURIComponent(troca.headers.location)).toContain(mensagem);
  });
});

describe('Campos opcionais só com espaços valem como vazios', () => {
  test('obra: endereço, cidade, estado e anotações', async () => {
    const { agente } = await entrarComo('administrador');
    const vazios = { endereco: '  ', cidade: '  ', estado: '  ', anotacoes: '  ' };
    const gravado = () => buscarUm('SELECT endereco, cidade, estado, anotacoes FROM obras');
    const NULOS = { endereco: null, cidade: null, estado: null, anotacoes: null };

    const criacao = await agente.post('/obras').type('form').send({ nome: 'Ponte', ...vazios });
    expect(criacao.status).toBe(302);
    expect(await gravado()).toEqual(NULOS);
    expect((await agente.get('/obras')).text).toContain('Sem localização cadastrada');

    await agente.post(criacao.headers.location).type('form').send({ nome: 'Ponte', status: 'planejada', ...vazios });
    expect(await gravado()).toEqual(NULOS);
  });

  test('material: categoria', async () => {
    const { agente } = await entrarComo('almoxarife');
    const dados = { codigo: 'M-1', nome: 'Areia', unidade: 'm3', categoria: '  ' };
    const gravada = () => buscarUm('SELECT id, categoria FROM materiais');

    await agente.post('/almoxarifado').type('form').send(dados);
    const { id, categoria } = await gravada();
    expect(categoria).toBeNull();

    await agente.post(`/almoxarifado/${id}`).type('form').send(dados);
    expect((await gravada()).categoria).toBeNull();
  });
});
