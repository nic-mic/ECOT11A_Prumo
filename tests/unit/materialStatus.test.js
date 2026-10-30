const { statusMaterial } = require('../../src/utils/materialStatus');

describe('statusMaterial', () => {
  test('sem estoque quando quantidade é zero', () => {
    expect(statusMaterial({ quantidade: 0, quantidade_minima: 10 })).toBe('sem-estoque');
  });

  test('sem estoque quando quantidade é negativa', () => {
    expect(statusMaterial({ quantidade: -5, quantidade_minima: 10 })).toBe('sem-estoque');
  });

  test('estoque baixo quando quantidade está abaixo do mínimo', () => {
    expect(statusMaterial({ quantidade: 5, quantidade_minima: 10 })).toBe('estoque-baixo');
  });

  test('ok quando quantidade atinge o mínimo', () => {
    expect(statusMaterial({ quantidade: 10, quantidade_minima: 10 })).toBe('ok');
  });

  test('ok quando quantidade está acima do mínimo', () => {
    expect(statusMaterial({ quantidade: 50, quantidade_minima: 10 })).toBe('ok');
  });
});
