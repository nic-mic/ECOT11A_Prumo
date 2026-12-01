const { construirFatiasPizza } = require('../../src/utils/graficoPizza');

function somaDosPercentuais(fatias) {
  return fatias.reduce((soma, fatia) => soma + fatia.percentual, 0);
}

describe('construirFatiasPizza', () => {
  test('sem nenhum item com quantidade, não desenha fatia', () => {
    expect(construirFatiasPizza([])).toEqual([]);
    expect(construirFatiasPizza([{ status: 'planejada', quantidade: 0 }])).toEqual([]);
  });

  test('descarta itens zerados e calcula o percentual de cada fatia', () => {
    const fatias = construirFatiasPizza([
      { status: 'planejada', quantidade: 1 },
      { status: 'andamento', quantidade: 3 },
      { status: 'atrasada', quantidade: 0 },
    ]);

    expect(fatias.map((f) => f.status)).toEqual(['planejada', 'andamento']);
    expect(fatias.map((f) => f.percentual)).toEqual([25, 75]);
  });

  test('preserva os dados originais do item (rótulo, cor) em cada fatia', () => {
    const [fatia] = construirFatiasPizza([{ status: 'concluida', rotulo: 'Concluída', cor: 'var(--success)', quantidade: 2 }]);

    expect(fatia).toMatchObject({ status: 'concluida', rotulo: 'Concluída', cor: 'var(--success)' });
  });

  test('primeira fatia começa no topo do círculo (12h)', () => {
    const [fatia] = construirFatiasPizza([
      { status: 'a', quantidade: 1 },
      { status: 'b', quantidade: 1 },
    ]);

    expect(fatia.path.startsWith('M 60 60 L 60.00 0.00')).toBe(true);
  });

  test('fatia maior que meio círculo usa a flag de arco grande', () => {
    const [maior, menor] = construirFatiasPizza([
      { status: 'a', quantidade: 3 },
      { status: 'b', quantidade: 1 },
    ]);

    expect(maior.path).toContain(' 0 1 1 ');
    expect(menor.path).toContain(' 0 0 1 ');
  });

  test('fatia única vira um círculo quase completo (o arco SVG não desaparece)', () => {
    const [fatia] = construirFatiasPizza([{ status: 'a', quantidade: 5 }]);

    expect(fatia.percentual).toBe(100);
    expect(fatia.path).toContain(' 0 1 1 ');
    expect(fatia.path).not.toMatch(/L 60\.00 0\.00 A 60 60 0 \d 1 60\.00 0\.00/);
  });

  test('respeita centro e raio informados', () => {
    const [fatia] = construirFatiasPizza([{ status: 'a', quantidade: 1 }, { status: 'b', quantidade: 1 }], { cx: 100, cy: 100, raio: 50 });

    expect(fatia.path.startsWith('M 100 100 L 100.00 50.00 A 50 50')).toBe(true);
  });

  test('percentuais arredondados de 3 fatias iguais somam perto de 100', () => {
    const fatias = construirFatiasPizza([{ quantidade: 1 }, { quantidade: 1 }, { quantidade: 1 }]);

    expect(somaDosPercentuais(fatias)).toBeGreaterThanOrEqual(99);
    expect(somaDosPercentuais(fatias)).toBeLessThanOrEqual(100);
  });
});
