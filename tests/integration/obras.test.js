const { limparBanco, criarObra, criarMaterial, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');
const pool = require('../../src/db/pool');

let agente;
let usuario;

function mensagemDoRedirect(resposta, parametro) {
  const url = new URL(resposta.headers.location, 'http://localhost');
  return url.searchParams.get(parametro);
}

beforeEach(async () => {
  await limparBanco();
  ({ agente, usuario } = await entrarComo('administrador'));
});
afterAll(encerrarBanco);

describe('Cadastro de obra', () => {
  test('cria a obra como "planejada", com UF em maiúsculas, e redireciona para o detalhe', async () => {
    const resposta = await agente.post('/obras').type('form').send({
      nome: 'Residencial Ipê',
      cidade: 'Itajubá',
      estado: 'mg',
      dataInicio: '2026-01-10',
      dataFim: '2026-12-20',
    });

    const obra = await buscarUm('SELECT * FROM obras WHERE nome = $1', ['Residencial Ipê']);
    expect(resposta.status).toBe(302);
    expect(resposta.headers.location).toBe(`/obras/${obra.id}`);
    expect(obra.status).toBe('planejada');
    expect(obra.estado).toBe('MG');
    expect(obra.data_inicio).toBe('2026-01-10');

    const detalhe = await agente.get(`/obras/${obra.id}`);
    expect(detalhe.status).toBe(200);
    expect(detalhe.text).toContain('Residencial Ipê');
  });

  test.each([
    ['sem nome', { nome: '' }, 'Informe o nome da obra.'],
    ['UF inválida', { nome: 'Obra', estado: 'Minas' }, 'Estado deve ser a sigla com 2 letras'],
    ['prazo antes do início', { nome: 'Obra', dataInicio: '2026-05-01', dataFim: '2026-04-01' }, 'O prazo final não pode ser antes do início.'],
  ])('recusa obra %s com 400', async (_caso, dados, mensagem) => {
    const resposta = await agente.post('/obras').type('form').send(dados);

    expect(resposta.status).toBe(400);
    expect(resposta.text).toContain(mensagem);
    const total = await buscarUm('SELECT COUNT(*)::int AS n FROM obras');
    expect(total.n).toBe(0);
  });

  test('obra inexistente responde 404', async () => {
    const resposta = await agente.get('/obras/9999');

    expect(resposta.status).toBe(404);
  });

  test('lista as obras cadastradas', async () => {
    await criarObra({ nome: 'Galpão Norte' });
    await criarObra({ nome: 'Edifício Sul' });

    const resposta = await agente.get('/obras');

    expect(resposta.status).toBe(200);
    expect(resposta.text).toContain('Galpão Norte');
    expect(resposta.text).toContain('Edifício Sul');
  });
});

describe('Edição de obra', () => {
  test('salva as alterações', async () => {
    const obra = await criarObra({ nome: 'Nome antigo' });

    await agente.post(`/obras/${obra.id}`).type('form').send({ nome: 'Nome novo', status: 'andamento' });

    const salva = await buscarUm('SELECT nome, status FROM obras WHERE id = $1', [obra.id]);
    expect(salva).toEqual({ nome: 'Nome novo', status: 'andamento' });
  });

  test('RN: não deixa concluir obra com etapa pendente', async () => {
    const obra = await criarObra({ nome: 'Obra X' });
    await agente.post(`/obras/${obra.id}/etapas`).type('form').send({ nome: 'Fundação', percentual: '40' });

    const resposta = await agente.post(`/obras/${obra.id}`).type('form').send({ nome: 'Obra X', status: 'concluida' });

    expect(mensagemDoRedirect(resposta, 'erro')).toContain('etapas pendentes');
    const salva = await buscarUm('SELECT status FROM obras WHERE id = $1', [obra.id]);
    expect(salva.status).not.toBe('concluida');
  });
});

describe('Etapas da obra', () => {
  test('adiciona etapa com responsável e peso', async () => {
    const obra = await criarObra();

    await agente
      .post(`/obras/${obra.id}/etapas`)
      .type('form')
      .send({ nome: 'Alvenaria', percentual: '30', responsavelId: String(usuario.id) });

    const etapa = await buscarUm('SELECT * FROM etapas WHERE obra_id = $1', [obra.id]);
    expect(etapa).toMatchObject({ nome: 'Alvenaria', percentual: 30, responsavel_id: usuario.id, status: 'pendente' });
  });

  test('RN: a soma dos pesos das etapas não pode passar de 100%', async () => {
    const obra = await criarObra();
    await agente.post(`/obras/${obra.id}/etapas`).type('form').send({ nome: 'Fundação', percentual: '60' });

    const resposta = await agente.post(`/obras/${obra.id}/etapas`).type('form').send({ nome: 'Telhado', percentual: '50' });

    expect(mensagemDoRedirect(resposta, 'erroEtapa')).toBe('A soma dos pesos das etapas dessa obra não pode passar de 100%.');
    const total = await buscarUm('SELECT COUNT(*)::int AS n FROM etapas WHERE obra_id = $1', [obra.id]);
    expect(total.n).toBe(1);
  });

  test('RN: obra concluída não recebe nova etapa', async () => {
    const obra = await criarObra({ status: 'concluida' });

    const resposta = await agente.post(`/obras/${obra.id}/etapas`).type('form').send({ nome: 'Extra', percentual: '10' });

    expect(mensagemDoRedirect(resposta, 'erroEtapa')).toContain('já foi concluída');
  });

  test('concluir todas as etapas permite concluir a obra', async () => {
    const obra = await criarObra({ nome: 'Obra Y' });
    await agente.post(`/obras/${obra.id}/etapas`).type('form').send({ nome: 'Única', percentual: '100' });
    const etapa = await buscarUm('SELECT id FROM etapas WHERE obra_id = $1', [obra.id]);

    await agente.post(`/obras/${obra.id}/etapas/${etapa.id}/status`).type('form').send({ status: 'concluida' });
    const resposta = await agente.post(`/obras/${obra.id}`).type('form').send({ nome: 'Obra Y', status: 'concluida' });

    expect(resposta.headers.location).toBe(`/obras/${obra.id}`);
    const salva = await buscarUm('SELECT status FROM obras WHERE id = $1', [obra.id]);
    expect(salva.status).toBe('concluida');
  });
});

describe('Exclusão de obra', () => {
  test('exclui a obra e as etapas dela', async () => {
    const obra = await criarObra();
    await agente.post(`/obras/${obra.id}/etapas`).type('form').send({ nome: 'Fundação', percentual: '20' });

    const resposta = await agente.post(`/obras/${obra.id}/excluir`);

    expect(resposta.headers.location).toBe('/obras');
    expect(await buscarUm('SELECT id FROM obras WHERE id = $1', [obra.id])).toBeNull();
    expect(await buscarUm('SELECT id FROM etapas WHERE obra_id = $1', [obra.id])).toBeNull();
  });

  test('RN: não exclui obra que já consumiu material do estoque', async () => {
    const obra = await criarObra();
    const material = await criarMaterial({ quantidade: 10 });
    await pool.query(
      `INSERT INTO movimentacoes_estoque (material_id, usuario_id, obra_id, tipo, quantidade)
       VALUES ($1, $2, $3, 'saida', 2)`,
      [material.id, usuario.id, obra.id]
    );

    const resposta = await agente.post(`/obras/${obra.id}/excluir`);

    expect(mensagemDoRedirect(resposta, 'erro')).toContain('movimentações de estoque vinculadas');
    expect(await buscarUm('SELECT id FROM obras WHERE id = $1', [obra.id])).not.toBeNull();
  });
});
