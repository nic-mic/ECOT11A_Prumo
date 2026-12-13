// As listagens são filtradas no navegador (public/js/filtro-tabela.js) a partir
// de atributos data-* da view. Aqui se garante esse contrato: cada aba tem um
// valor que as linhas realmente usam, e o texto pesquisável está na linha.
const pool = require('../../src/db/pool');
const { limparBanco, criarUsuario, criarObra, criarMaterial, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

function valoresDe(html, atributo) {
  return [...html.matchAll(new RegExp(`${atributo}="([^"]*)"`, 'g'))].map(([, valor]) => valor);
}

describe('Filtros das listagens', () => {
  let agente;

  beforeEach(async () => {
    await limparBanco();
    ({ agente } = await entrarComo('administrador', { nome: 'Ana Admin', email: 'ana@teste.local' }));
  });

  afterAll(encerrarBanco);

  test('obras: abas por status e busca por nome e endereço', async () => {
    await criarObra({ nome: 'Obra A', status: 'planejada' });
    await criarObra({ nome: 'Obra B', status: 'andamento' });
    await criarObra({ nome: 'Obra C', status: 'atrasada' });
    await criarObra({ nome: 'Obra D', status: 'concluida' });
    await criarObra({ nome: 'Obra E', status: 'concluida' });
    await pool.query("UPDATE obras SET endereco = 'Rua das Flores, 10', cidade = 'Campinas' WHERE nome = 'Obra A'");

    const { text } = await agente.get('/obras');

    expect(valoresDe(text, 'data-filtro')).toEqual(['', 'planejada', 'andamento', 'atrasada', 'concluida']);
    expect(valoresDe(text, 'data-grupo')).toEqual(['planejada', 'andamento', 'atrasada', 'concluida', 'concluida']);
    expect(text).toMatch(/Concluídas <span class="aba-contagem">2</);
    expect(valoresDe(text, 'data-texto')[0]).toBe('Obra A Rua das Flores, 10 Campinas');
    expect(text).toContain('/js/filtro-tabela.js');
  });

  test('almoxarifado: abas por situação do estoque e busca por código e nome', async () => {
    await criarMaterial({ codigo: 'M-1', nome: 'Areia', quantidade: 10, quantidadeMinima: 5 });
    await criarMaterial({ codigo: 'M-2', nome: 'Brita', quantidade: 2, quantidadeMinima: 5 });
    await criarMaterial({ codigo: 'M-3', nome: 'Cimento', quantidade: 0, quantidadeMinima: 5 });

    const { text } = await agente.get('/almoxarifado');

    expect(valoresDe(text, 'data-filtro')).toEqual(['', 'estoque-baixo', 'sem-estoque']);
    expect(valoresDe(text, 'data-grupo')).toEqual(['ok', 'estoque-baixo', 'sem-estoque']);
    expect(valoresDe(text, 'data-texto')).toEqual(['M-1 Areia', 'M-2 Brita', 'M-3 Cimento']);
    expect(text).toContain('/js/filtro-tabela.js');
  });

  test('usuários: abas por perfil e busca por nome e e-mail', async () => {
    await criarUsuario({ nome: 'Beto', email: 'beto@teste.local', perfil: 'almoxarife' });
    await criarUsuario({ nome: 'Caio', email: 'caio@teste.local', perfil: 'trabalhador' });

    const { text } = await agente.get('/usuarios');

    expect(valoresDe(text, 'data-filtro')).toEqual(['', 'administrador', 'almoxarife', 'trabalhador']);
    expect(valoresDe(text, 'data-grupo')).toEqual(['administrador', 'almoxarife', 'trabalhador']);
    expect(valoresDe(text, 'data-texto')[0]).toBe('Ana Admin ana@teste.local');
    expect(text).toContain('/js/filtro-tabela.js');
  });
});
