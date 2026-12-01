// Painel com dados de verdade: KPIs, gráfico de obras por status e alertas
// de estoque calculados a partir do banco.
const { limparBanco, criarUsuario, criarObra, criarMaterial, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

function valoresDosKpis(html) {
  return [...html.matchAll(/class="kpi-valor">\s*(\d+)\s*</g)].map((m) => Number(m[1]));
}

beforeEach(limparBanco);
afterAll(encerrarBanco);

describe('Painel', () => {
  test('sem dados: KPIs zerados e nenhuma fatia no gráfico', async () => {
    const { agente } = await entrarComo('administrador');

    const resposta = await agente.get('/');

    expect(resposta.status).toBe(200);
    // funcionários ativos = 1 (o próprio administrador logado)
    expect(valoresDosKpis(resposta.text)).toEqual([0, 0, 1]);
    expect(resposta.text).not.toMatch(/<path d="M 60 60/);
  });

  test('com dados: conta obras em execução, materiais com alerta e funcionários ativos', async () => {
    const { agente } = await entrarComo('administrador');
    await criarUsuario({ perfil: 'trabalhador' });
    await criarUsuario({ perfil: 'trabalhador', ativo: false });
    await criarObra({ nome: 'Obra em andamento', status: 'andamento' });
    await criarObra({ nome: 'Obra atrasada', status: 'atrasada' });
    await criarObra({ nome: 'Obra planejada', status: 'planejada' });
    await criarObra({ nome: 'Obra concluída', status: 'concluida' });
    await criarMaterial({ codigo: 'OK-1', nome: 'Material ok', quantidade: 50, quantidadeMinima: 10 });
    await criarMaterial({ codigo: 'BX-1', nome: 'Material acabando', quantidade: 2, quantidadeMinima: 10 });
    await criarMaterial({ codigo: 'ZR-1', nome: 'Material zerado', quantidade: 0, quantidadeMinima: 5 });

    const resposta = await agente.get('/');

    // em execução = andamento + atrasada; alertas = baixo + zerado; ativos = admin + 1
    expect(valoresDosKpis(resposta.text)).toEqual([2, 2, 2]);
    expect(resposta.text).toContain('Obra em andamento');
    expect(resposta.text).toContain('Obra atrasada');
    expect(resposta.text).toContain('Material zerado');
    expect(resposta.text).toContain('Material acabando');
    expect(resposta.text).not.toContain('Material ok');
    expect(resposta.text.match(/<path d="M 60 60/g)).toHaveLength(4);
  });

  test('Trabalhador de Campo não vê alertas de estoque nem a equipe (RN02)', async () => {
    const { agente } = await entrarComo('trabalhador');
    await criarMaterial({ codigo: 'Z-1', nome: 'Zinco zerado', quantidade: 0, quantidadeMinima: 10 });

    const { text } = await agente.get('/');

    expect(text).toContain('Obras por status');
    expect(text).not.toContain('Estoque crítico');
    expect(text).not.toContain('Zinco zerado');
    expect(valoresDosKpis(text)).toHaveLength(1);
  });

  test('alerta de estoque lista "sem estoque" antes de "estoque baixo"', async () => {
    const { agente } = await entrarComo('almoxarife');
    await criarMaterial({ codigo: 'A-1', nome: 'Areia acabando', quantidade: 1, quantidadeMinima: 10 });
    await criarMaterial({ codigo: 'Z-1', nome: 'Zinco zerado', quantidade: 0, quantidadeMinima: 10 });

    const resposta = await agente.get('/');

    expect(resposta.text.indexOf('Zinco zerado')).toBeLessThan(resposta.text.indexOf('Areia acabando'));
  });
});
