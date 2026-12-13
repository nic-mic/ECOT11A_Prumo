// Um id que não é número (ou não cabe na coluna do banco) é endereço que não
// existe: 404, e não erro interno do servidor.
const { limparBanco, criarObra, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

const IDS_INVALIDOS = ['abc', '1.5', '-1', '0', '1e3', '99999999999'];
let agente;

beforeEach(async () => {
  await limparBanco();
  ({ agente } = await entrarComo('administrador'));
});
afterAll(encerrarBanco);

describe.each(IDS_INVALIDOS)('Endereço com id "%s"', (id) => {
  test('responde 404 ao abrir e ao enviar', async () => {
    const obra = await criarObra();
    const consultas = [`/obras/${id}`, `/usuarios/${id}/editar`];
    const envios = [
      `/obras/${id}`,
      `/obras/${id}/excluir`,
      `/obras/${id}/etapas`,
      `/obras/${obra.id}/etapas/${id}`,
      `/obras/${obra.id}/etapas/${id}/status`,
      `/almoxarifado/${id}`,
      `/almoxarifado/${id}/movimentacoes`,
      `/usuarios/${id}`,
      `/usuarios/${id}/situacao`,
    ];

    const obtidos = {};
    for (const url of consultas) obtidos[`GET ${url}`] = (await agente.get(url)).status;
    for (const url of envios) obtidos[`POST ${url}`] = (await agente.post(url).type('form').send({ nome: 'X' })).status;

    expect(obtidos).toEqual(Object.fromEntries(Object.keys(obtidos).map((chave) => [chave, 404])));
  });
});

test('id inválido não revela a página a quem não tem acesso', async () => {
  const { agente: trabalhador } = await entrarComo('trabalhador');

  expect((await trabalhador.get('/usuarios/abc/editar')).status).toBe(403);
});
