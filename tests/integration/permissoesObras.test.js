// RF03/RF04/RN01: só o Administrador cria, edita, exclui e conclui obras e
// gerencia etapas; o Trabalhador de Campo só atualiza o status da etapa;
// todos os perfis consultam. Verifica a regra nas rotas (bloqueio real) e
// nas telas (o que cada perfil enxerga).
const { limparBanco, criarObra, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');
const pool = require('../../src/db/pool');

async function criarEtapa(obraId, { nome = 'Fundação', percentual = 30, status = 'pendente' } = {}) {
  const { rows } = await pool.query(
    'INSERT INTO etapas (obra_id, nome, percentual, status) VALUES ($1, $2, $3, $4) RETURNING *',
    [obraId, nome, percentual, status]
  );
  return rows[0];
}

const contar = (tabela) => buscarUm(`SELECT COUNT(*)::int AS n FROM ${tabela}`).then((r) => r.n);

beforeEach(limparBanco);
afterAll(encerrarBanco);

describe.each(['almoxarife', 'trabalhador'])('Perfil %s (não administrador)', (perfil) => {
  let agente;
  let obra;
  let etapa;

  beforeEach(async () => {
    ({ agente } = await entrarComo(perfil));
    obra = await criarObra({ nome: 'Obra protegida' });
    etapa = await criarEtapa(obra.id);
  });

  test('consulta a lista e o detalhe das obras', async () => {
    expect((await agente.get('/obras')).status).toBe(200);
    const detalhe = await agente.get(`/obras/${obra.id}`);
    expect(detalhe.status).toBe(200);
    expect(detalhe.text).toContain('Obra protegida');
  });

  test('não cria obra', async () => {
    const resposta = await agente.post('/obras').type('form').send({ nome: 'Obra nova' });

    expect(resposta.status).toBe(403);
    expect(await contar('obras')).toBe(1);
  });

  test('não edita nem conclui obra', async () => {
    const resposta = await agente.post(`/obras/${obra.id}`).type('form').send({ nome: 'Renomeada', status: 'concluida' });

    expect(resposta.status).toBe(403);
    expect(await buscarUm('SELECT nome, status FROM obras WHERE id = $1', [obra.id])).toEqual({
      nome: 'Obra protegida',
      status: 'planejada',
    });
  });

  test('não exclui obra', async () => {
    const resposta = await agente.post(`/obras/${obra.id}/excluir`);

    expect(resposta.status).toBe(403);
    expect(await contar('obras')).toBe(1);
  });

  test('não adiciona etapa nem troca o responsável', async () => {
    const novaEtapa = await agente.post(`/obras/${obra.id}/etapas`).type('form').send({ nome: 'Telhado', percentual: '10' });
    const responsavel = await agente
      .post(`/obras/${obra.id}/etapas/${etapa.id}/responsavel`)
      .type('form')
      .send({ responsavelId: '1' });

    expect(novaEtapa.status).toBe(403);
    expect(responsavel.status).toBe(403);
    expect(await contar('etapas')).toBe(1);
  });

  test('não edita nem exclui etapa', async () => {
    const edicao = await agente.post(`/obras/${obra.id}/etapas/${etapa.id}`).type('form').send({ nome: 'Trocada', percentual: '10' });
    const exclusao = await agente.post(`/obras/${obra.id}/etapas/${etapa.id}/excluir`);

    expect(edicao.status).toBe(403);
    expect(exclusao.status).toBe(403);
    expect(await buscarUm('SELECT nome FROM etapas WHERE id = $1', [etapa.id])).toEqual({ nome: 'Fundação' });
  });

  test('a tela de detalhe não mostra formulários de edição', async () => {
    const { text } = await agente.get(`/obras/${obra.id}`);

    expect(text).not.toContain('Salvar alterações');
    expect(text).not.toContain('Excluir obra');
    expect(text).not.toContain('Adicionar etapa');
    expect(text).not.toContain(`/etapas/${etapa.id}/responsavel`);
    expect(text).not.toContain(`modal-editar-etapa-${etapa.id}`);
    expect(text).not.toContain(`/etapas/${etapa.id}/excluir`);
  });

  test('a lista de obras não oferece "+ Nova obra"', async () => {
    const { text } = await agente.get('/obras');

    expect(text).not.toContain('+ Nova obra');
    expect(text).not.toContain('modal-nova-obra');
  });
});

describe('Atualização do status da etapa', () => {
  test('Trabalhador de Campo atualiza o status (e a tela oferece o seletor)', async () => {
    const { agente } = await entrarComo('trabalhador');
    const obra = await criarObra();
    const etapa = await criarEtapa(obra.id);

    const tela = await agente.get(`/obras/${obra.id}`);
    expect(tela.text).toContain(`/etapas/${etapa.id}/status`);

    await agente.post(`/obras/${obra.id}/etapas/${etapa.id}/status`).type('form').send({ status: 'andamento' });

    expect((await buscarUm('SELECT status FROM etapas WHERE id = $1', [etapa.id])).status).toBe('andamento');
  });

  test('Almoxarife não atualiza o status (e vê o status só como texto)', async () => {
    const { agente } = await entrarComo('almoxarife');
    const obra = await criarObra();
    const etapa = await criarEtapa(obra.id);

    const tela = await agente.get(`/obras/${obra.id}`);
    expect(tela.text).not.toContain(`/etapas/${etapa.id}/status`);
    expect(tela.text).toContain('Pendente');

    const resposta = await agente.post(`/obras/${obra.id}/etapas/${etapa.id}/status`).type('form').send({ status: 'concluida' });

    expect(resposta.status).toBe(403);
    expect((await buscarUm('SELECT status FROM etapas WHERE id = $1', [etapa.id])).status).toBe('pendente');
  });
});

describe('Administrador', () => {
  test('vê todos os controles de gestão da obra', async () => {
    const { agente } = await entrarComo('administrador');
    const obra = await criarObra();
    const etapa = await criarEtapa(obra.id);

    const lista = await agente.get('/obras');
    const detalhe = await agente.get(`/obras/${obra.id}`);

    expect(lista.text).toContain('+ Nova obra');
    expect(detalhe.text).toContain('Salvar alterações');
    expect(detalhe.text).toContain('Excluir obra');
    expect(detalhe.text).toContain('Adicionar etapa');
    expect(detalhe.text).toContain(`/etapas/${etapa.id}/responsavel`);
    expect(detalhe.text).toContain(`/etapas/${etapa.id}/status`);
  });
});
