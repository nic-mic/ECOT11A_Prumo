// Dado inválido é erro de quem envia: a resposta é uma mensagem clara (400 ou
// volta ao formulário), nunca "Algo deu errado" (500), e nada é gravado.
const request = require('supertest');
const app = require('../../src/app');
const pool = require('../../src/db/pool');
const { limparBanco, criarObra, criarMaterial, criarUsuario, buscarUm, encerrarBanco, SENHA_PADRAO } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

const LONGO = 'x'.repeat(300);
const TEXTO_LONGO = 'Um dos campos passou do tamanho permitido.';
let agente;

const enviar = (url, dados) => agente.post(url).type('form').send(dados);
const contar = (tabela) => buscarUm(`SELECT COUNT(*)::int AS n FROM ${tabela}`).then((r) => r.n);
const aviso = (resposta) => {
  const parametros = new URL(resposta.headers.location, 'http://localhost').searchParams;
  return parametros.get('erro') || parametros.get('erroEtapa');
};

beforeEach(async () => {
  await limparBanco();
  ({ agente } = await entrarComo('administrador'));
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());
afterAll(encerrarBanco);

describe('Login', () => {
  test.each([
    ['sem senha', { email: 'ana@obra.com' }],
    ['sem nenhum campo', {}],
    ['com a senha em formato de lista', { email: 'ana@obra.com', 'senha[]': 'x' }],
  ])('%s responde 401 com a mensagem de sempre', async (_, dados) => {
    await criarUsuario({ email: 'ana@obra.com' });

    const resposta = await request(app).post('/login').type('form').send(dados);

    expect(resposta.status).toBe(401);
    expect(resposta.text).toContain('Usuário ou senha inválidos.');
  });
});

describe('Obras', () => {
  test.each([
    ['nome longo', { nome: LONGO }, TEXTO_LONGO],
    ['cidade longa', { cidade: LONGO }, TEXTO_LONGO],
    ['endereço longo', { endereco: LONGO }, TEXTO_LONGO],
    ['data que não existe', { dataInicio: '2026-02-30' }, 'Informe datas válidas.'],
    ['prazo que não é data', { dataFim: 'amanhã' }, 'Informe datas válidas.'],
  ])('criação com %s é recusada', async (_, campo, mensagem) => {
    const resposta = await enviar('/obras', { nome: 'Obra', ...campo });

    expect(resposta.status).toBe(400);
    expect(resposta.text).toContain(mensagem);
    expect(await contar('obras')).toBe(0);
  });

  test.each([['zzz'], ['constructor'], [undefined]])('edição com status "%s" é recusada', async (status) => {
    const obra = await criarObra({ nome: 'Original' });

    const resposta = await enviar(`/obras/${obra.id}`, { nome: 'Alterada', status });

    expect(aviso(resposta)).toBe('Escolha um status válido.');
    expect((await buscarUm('SELECT nome FROM obras')).nome).toBe('Original');
  });
});

describe('Etapas', () => {
  let url;
  const etapaSalva = () => buscarUm('SELECT nome, status, responsavel_id FROM etapas');

  beforeEach(async () => {
    const obra = await criarObra();
    const { rows } = await pool.query("INSERT INTO etapas (obra_id, nome) VALUES ($1, 'Fundação') RETURNING id", [obra.id]);
    url = `/obras/${obra.id}/etapas`;
    url = { lista: url, etapa: `${url}/${rows[0].id}` };
  });

  test('nome longo é recusado na criação e na edição', async () => {
    expect(aviso(await enviar(url.lista, { nome: LONGO }))).toBe(TEXTO_LONGO);
    expect(aviso(await enviar(url.etapa, { nome: LONGO }))).toBe(TEXTO_LONGO);
    expect(await contar('etapas')).toBe(1);
  });

  test('status desconhecido é recusado', async () => {
    expect(aviso(await enviar(`${url.etapa}/status`, { status: 'zzz' }))).toBe('Escolha um status válido.');
    expect((await etapaSalva()).status).toBe('pendente');
  });

  test('responsável inexistente é recusado na criação e na troca', async () => {
    const mensagem = 'O responsável escolhido não existe mais.';

    expect(aviso(await enviar(url.lista, { nome: 'Nova', responsavelId: '9999' }))).toBe(mensagem);
    expect(aviso(await enviar(`${url.etapa}/responsavel`, { responsavelId: '9999' }))).toBe(mensagem);
    expect(await contar('etapas')).toBe(1);
    expect((await etapaSalva()).responsavel_id).toBeNull();
  });
});

describe('Almoxarifado', () => {
  const MATERIAL = { codigo: 'M-9', nome: 'Areia', unidade: 'm3' };

  test.each(['codigo', 'nome', 'categoria', 'unidade'])('%s longo é recusado na criação e na edição', async (campo) => {
    const material = await criarMaterial();

    const criacao = await enviar('/almoxarifado', { ...MATERIAL, [campo]: LONGO });
    const edicao = await enviar(`/almoxarifado/${material.id}`, { ...MATERIAL, [campo]: LONGO });

    expect(criacao.status).toBe(400);
    expect(criacao.text).toContain(TEXTO_LONGO);
    expect(aviso(edicao)).toBe(TEXTO_LONGO);
    expect(await contar('materiais')).toBe(1);
  });

  test('entrada que estoura o limite do banco é recusada sem alterar o estoque', async () => {
    const material = await criarMaterial({ quantidade: 10 });

    const resposta = await enviar(`/almoxarifado/${material.id}/movimentacoes`, { tipo: 'entrada', quantidade: '2147483647' });

    expect(resposta.status).toBe(400);
    expect(resposta.text).toContain('Dados inválidos');
    expect((await buscarUm('SELECT quantidade FROM materiais')).quantidade).toBe(10);
    expect(await contar('movimentacoes_estoque')).toBe(0);
  });
});

describe('Usuários e perfil', () => {
  test.each([
    ['nome longo', { nome: LONGO }, TEXTO_LONGO],
    ['e-mail longo', { email: `${LONGO}@obra.com` }, TEXTO_LONGO],
    ['perfil desconhecido', { perfil: 'zzz' }, 'Escolha um perfil válido.'],
  ])('painel recusa %s na criação e na edição', async (_, campo, mensagem) => {
    const beto = await criarUsuario({ nome: 'Beto', email: 'beto@obra.com' });
    const dados = { nome: 'Caio', email: 'caio@obra.com', perfil: 'trabalhador', ...campo };

    for (const url of ['/usuarios', `/usuarios/${beto.id}`]) {
      const resposta = await enviar(url, dados);
      expect(resposta.status).toBe(400);
      expect(resposta.text).toContain(mensagem);
    }
    expect(await contar('usuarios')).toBe(2);
  });

  test('cadastro público recusa nome e e-mail longos', async () => {
    for (const campo of [{ nome: LONGO }, { email: `${LONGO}@obra.com` }]) {
      const resposta = await request(app)
        .post('/cadastro')
        .type('form')
        .send({ nome: 'Ana', email: 'ana@obra.com', senha: SENHA_PADRAO, confirmarSenha: SENHA_PADRAO, ...campo });
      expect(resposta.status).toBe(400);
      expect(resposta.text).toContain(TEXTO_LONGO);
    }
  });

  test('troca de senha com a senha atual em formato de lista é recusada com mensagem', async () => {
    const resposta = await enviar('/perfil/senha', { 'senhaAtual[]': 'x', novaSenha: SENHA_PADRAO, confirmarSenha: SENHA_PADRAO });

    expect(decodeURIComponent(resposta.headers.location)).toContain('Senha atual incorreta.');
  });

  test('tela de Perfil recusa nome longo e data de admissão inválida', async () => {
    const dados = { nome: 'Ana', email: 'ana@obra.com' };

    expect(aviso(await enviar('/perfil', { ...dados, nome: LONGO }))).toBe(TEXTO_LONGO);
    expect(aviso(await enviar('/perfil', { ...dados, dataAdmissao: '2026-13-01' }))).toBe('Informe uma data de admissão válida.');
  });
});

describe('Limite já na digitação (maxlength)', () => {
  test('os campos levam o mesmo limite do banco', async () => {
    await criarMaterial();
    const { text: almoxarifado } = await agente.get('/almoxarifado');
    const { text: obras } = await agente.get('/obras');

    expect(almoxarifado.match(/name="codigo"[^>]*maxlength="30"/g)).toHaveLength(2);
    expect(obras).toMatch(/name="nome"[^>]*maxlength="160"/);
  });

  // Os limites do código precisam acompanhar o schema: aqui se compara com o banco de verdade.
  test('os limites do código são iguais aos das colunas', async () => {
    const LIMITES = require('../../src/utils/limites').LIMITES;
    const tabelas = { usuario: 'usuarios', obra: 'obras', etapa: 'etapas', material: 'materiais' };

    for (const [chave, tabela] of Object.entries(tabelas)) {
      for (const [coluna, limite] of Object.entries(LIMITES[chave])) {
        const { n } = await buscarUm(
          'SELECT character_maximum_length AS n FROM information_schema.columns WHERE table_name = $1 AND column_name = $2',
          [tabela, coluna]
        );
        expect(`${tabela}.${coluna}=${limite}`).toBe(`${tabela}.${coluna}=${n}`);
      }
    }
  });
});
