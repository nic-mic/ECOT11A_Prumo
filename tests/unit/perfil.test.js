const { perfilLabel, iniciais, PERFIS } = require('../../src/utils/perfil');

describe('perfilLabel', () => {
  test.each([
    ['administrador', 'Administrador'],
    ['almoxarife', 'Almoxarife'],
    ['trabalhador', 'Trabalhador de Campo'],
  ])('%s → %s', (perfil, rotulo) => {
    expect(perfilLabel(perfil)).toBe(rotulo);
  });

  test('perfil desconhecido é exibido como veio', () => {
    expect(perfilLabel('visitante')).toBe('visitante');
  });
});

describe('iniciais', () => {
  test.each([
    ['Maria Silva', 'MS'],
    ['ana', 'A'],
    ['João Batista dos Santos', 'JB'],
    ['  carla   mendes  ', 'CM'],
    ['   ', ''],
  ])('"%s" → %s', (nome, esperado) => {
    expect(iniciais(nome)).toBe(esperado);
  });
});

describe('PERFIS', () => {
  test('lista os 3 perfis do sistema, na ordem do formulário', () => {
    expect(PERFIS.map((p) => p.valor)).toEqual(['administrador', 'almoxarife', 'trabalhador']);
  });
});
