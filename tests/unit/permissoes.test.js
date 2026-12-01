const { pode } = require('../../src/utils/permissoes');

describe('pode', () => {
  test.each([
    ['administrador', 'gerenciarObras', true],
    ['almoxarife', 'gerenciarObras', false],
    ['trabalhador', 'gerenciarObras', false],
    ['administrador', 'atualizarStatusEtapa', true],
    ['trabalhador', 'atualizarStatusEtapa', true],
    ['almoxarife', 'atualizarStatusEtapa', false],
  ])('%s → %s: %s', (perfil, acao, esperado) => {
    expect(pode({ perfil }, acao)).toBe(esperado);
  });

  test('sem usuário logado, não pode nada', () => {
    expect(pode(null, 'gerenciarObras')).toBe(false);
  });
});
