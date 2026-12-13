const { limparBanco, criarObra, criarMaterial, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

let agente;
let usuario;

function mensagemDeErro(resposta) {
  return new URL(resposta.headers.location, 'http://localhost').searchParams.get('erro');
}

function quantidadeEmEstoque(materialId) {
  return buscarUm('SELECT quantidade FROM materiais WHERE id = $1', [materialId]).then((m) => m.quantidade);
}

beforeEach(async () => {
  await limparBanco();
  ({ agente, usuario } = await entrarComo('almoxarife'));
});
afterAll(encerrarBanco);

describe('Cadastro de material', () => {
  test('cadastra o material com estoque inicial e mínimo', async () => {
    const resposta = await agente.post('/almoxarifado').type('form').send({
      codigo: 'CIM-01',
      nome: 'Cimento CP-II',
      categoria: 'Básicos',
      unidade: 'saco',
      quantidade: '40',
      quantidadeMinima: '10',
    });

    expect(resposta.headers.location).toBe('/almoxarifado');
    const material = await buscarUm('SELECT * FROM materiais WHERE codigo = $1', ['CIM-01']);
    expect(material).toMatchObject({ nome: 'Cimento CP-II', unidade: 'saco', quantidade: 40, quantidade_minima: 10 });

    const lista = await agente.get('/almoxarifado');
    expect(lista.text).toContain('Cimento CP-II');
  });

  test.each(['CIM-01', 'cim-01', '  CIM-01 '])('recusa código repetido com 400 (digitado como "%s")', async (codigo) => {
    await criarMaterial({ codigo: 'CIM-01' });

    const resposta = await agente.post('/almoxarifado').type('form').send({ codigo, nome: 'Outro', unidade: 'kg' });

    expect(resposta.status).toBe(400);
    expect(resposta.text).toContain('Já existe um material cadastrado com esse código.');
    expect((await buscarUm('SELECT COUNT(*)::int AS n FROM materiais')).n).toBe(1);
  });

  test('cadastros antigos que só diferem em maiúsculas continuam editáveis', async () => {
    await criarMaterial({ codigo: 'CIM-01' });
    const minusculo = await criarMaterial({ codigo: 'cim-01' });

    await agente
      .post(`/almoxarifado/${minusculo.id}`)
      .type('form')
      .send({ codigo: 'cim-01', nome: 'Renomeado', unidade: 'kg', quantidadeMinima: '0' });

    expect((await buscarUm('SELECT nome FROM materiais WHERE id = $1', [minusculo.id])).nome).toBe('Renomeado');
  });

  test('recusa material sem campos obrigatórios com 400', async () => {
    const resposta = await agente.post('/almoxarifado').type('form').send({ codigo: 'X', nome: '' });

    expect(resposta.status).toBe(400);
    expect(resposta.text).toContain('Preencha código, nome e unidade.');
  });
});

describe('Quantidades inválidas', () => {
  const MENSAGEM = 'As quantidades de estoque devem ser números inteiros, a partir de zero.';

  test.each([
    ['mínimo negativo', { quantidadeMinima: '-5' }],
    ['mínimo decimal', { quantidadeMinima: '1.5' }],
    ['mínimo que não é número', { quantidadeMinima: 'abc' }],
    ['estoque inicial negativo', { quantidade: '-5' }],
    ['estoque inicial decimal', { quantidade: '1.5' }],
  ])('cadastro com %s é recusado com 400', async (_, quantidades) => {
    const resposta = await agente
      .post('/almoxarifado')
      .type('form')
      .send({ codigo: 'ARE-01', nome: 'Areia', unidade: 'm3', ...quantidades });

    expect(resposta.status).toBe(400);
    expect(resposta.text).toContain(MENSAGEM);
    expect(await buscarUm("SELECT id FROM materiais WHERE codigo = 'ARE-01'")).toBeNull();
  });

  test('edição com mínimo negativo é recusada e mantém o valor anterior', async () => {
    const material = await criarMaterial({ quantidadeMinima: 10 });

    const resposta = await agente
      .post(`/almoxarifado/${material.id}`)
      .type('form')
      .send({ codigo: material.codigo, nome: material.nome, unidade: material.unidade, quantidadeMinima: '-1' });

    expect(mensagemDeErro(resposta)).toBe(MENSAGEM);
    const salvo = await buscarUm('SELECT quantidade_minima FROM materiais WHERE id = $1', [material.id]);
    expect(salvo.quantidade_minima).toBe(10);
  });

  test('zero e campo vazio continuam valendo', async () => {
    const resposta = await agente
      .post('/almoxarifado')
      .type('form')
      .send({ codigo: 'ARE-01', nome: 'Areia', unidade: 'm3', quantidade: '0', quantidadeMinima: '' });

    expect(resposta.headers.location).toBe('/almoxarifado');
    const salvo = await buscarUm("SELECT quantidade, quantidade_minima FROM materiais WHERE codigo = 'ARE-01'");
    expect(salvo).toEqual({ quantidade: 0, quantidade_minima: 0 });
  });
});

describe('Edição e exclusão de material', () => {
  test('edita os dados do material', async () => {
    const material = await criarMaterial({ codigo: 'ARE-01', nome: 'Areia' });

    await agente
      .post(`/almoxarifado/${material.id}`)
      .type('form')
      .send({ codigo: 'ARE-01', nome: 'Areia média', unidade: 'm3', quantidadeMinima: '5' });

    const salvo = await buscarUm('SELECT nome, unidade, quantidade_minima FROM materiais WHERE id = $1', [material.id]);
    expect(salvo).toEqual({ nome: 'Areia média', unidade: 'm3', quantidade_minima: 5 });
  });

  test('exclui o material', async () => {
    const material = await criarMaterial();

    await agente.post(`/almoxarifado/${material.id}/excluir`);

    expect(await buscarUm('SELECT id FROM materiais WHERE id = $1', [material.id])).toBeNull();
  });
});

describe('Movimentações de estoque', () => {
  test('entrada soma no estoque e registra quem fez a movimentação', async () => {
    const material = await criarMaterial({ quantidade: 5 });

    await agente.post(`/almoxarifado/${material.id}/movimentacoes`).type('form').send({ tipo: 'entrada', quantidade: '10' });

    expect(await quantidadeEmEstoque(material.id)).toBe(15);
    const movimentacao = await buscarUm('SELECT * FROM movimentacoes_estoque WHERE material_id = $1', [material.id]);
    expect(movimentacao).toMatchObject({ tipo: 'entrada', quantidade: 10, usuario_id: usuario.id, obra_id: null });
  });

  test('saída desconta do estoque e fica vinculada à obra', async () => {
    const material = await criarMaterial({ quantidade: 20 });
    const obra = await criarObra();

    await agente
      .post(`/almoxarifado/${material.id}/movimentacoes`)
      .type('form')
      .send({ tipo: 'saida', quantidade: '8', obraId: String(obra.id) });

    expect(await quantidadeEmEstoque(material.id)).toBe(12);
    const movimentacao = await buscarUm('SELECT * FROM movimentacoes_estoque WHERE material_id = $1', [material.id]);
    expect(movimentacao).toMatchObject({ tipo: 'saida', quantidade: 8, obra_id: obra.id });
  });

  test('RN: saída maior que o estoque é recusada e o estoque não muda', async () => {
    const material = await criarMaterial({ quantidade: 3 });
    const obra = await criarObra();

    const resposta = await agente
      .post(`/almoxarifado/${material.id}/movimentacoes`)
      .type('form')
      .send({ tipo: 'saida', quantidade: '4', obraId: String(obra.id) });

    expect(mensagemDeErro(resposta)).toBe('Não há estoque suficiente desse material pra essa saída.');
    expect(await quantidadeEmEstoque(material.id)).toBe(3);
  });

  test('RN: saída sem obra de destino é recusada', async () => {
    const material = await criarMaterial({ quantidade: 10 });

    const resposta = await agente
      .post(`/almoxarifado/${material.id}/movimentacoes`)
      .type('form')
      .send({ tipo: 'saida', quantidade: '1' });

    expect(mensagemDeErro(resposta)).toBe('Escolha a obra que está consumindo o material.');
    expect(await quantidadeEmEstoque(material.id)).toBe(10);
  });

  test.each(['0', '-5', '2.5', 'abc'])('quantidade inválida (%s) é recusada', async (quantidade) => {
    const material = await criarMaterial({ quantidade: 10 });

    const resposta = await agente
      .post(`/almoxarifado/${material.id}/movimentacoes`)
      .type('form')
      .send({ tipo: 'entrada', quantidade });

    expect(mensagemDeErro(resposta)).toBe('Informe uma quantidade inteira maior que zero.');
    expect(await quantidadeEmEstoque(material.id)).toBe(10);
  });
});
