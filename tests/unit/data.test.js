const { dataValida, formatarDataBR, formatarDataHoraBR, formatarHoraBR } = require('../../src/utils/data');

describe('formatarDataBR', () => {
  test('converte YYYY-MM-DD para DD/MM/AAAA', () => {
    expect(formatarDataBR('2026-03-09')).toBe('09/03/2026');
  });

  test('retorna null para valor vazio', () => {
    expect(formatarDataBR(null)).toBeNull();
  });
});

describe('dataValida', () => {
  test.each(['2026-03-09', '2028-02-29'])('aceita %s', (data) => {
    expect(dataValida(data)).toBe(true);
  });

  test.each(['2026-02-30', '2027-02-29', '2026-13-01', '09/03/2026', '20266-01-01', 'amanhã'])('recusa %s', (data) => {
    expect(dataValida(data)).toBe(false);
  });
});

describe('formatarDataHoraBR', () => {
  test('exibe no horário de Brasília, independente do fuso do servidor', () => {
    // 15:30 em UTC = 12:30 em Brasília (UTC-3, sem horário de verão)
    expect(formatarDataHoraBR(new Date('2026-11-30T15:30:00Z'))).toBe('30/11/2026, 12:30');
  });

  test('vira o dia corretamente perto da meia-noite UTC', () => {
    expect(formatarDataHoraBR(new Date('2026-12-01T01:15:00Z'))).toBe('30/11/2026, 22:15');
  });

  test('retorna null para valor vazio', () => {
    expect(formatarDataHoraBR(null)).toBeNull();
  });
});

describe('formatarHoraBR', () => {
  test('exibe só a hora, no horário de Brasília', () => {
    expect(formatarHoraBR(new Date('2026-11-30T15:30:00Z'))).toBe('12:30');
  });

  test('retorna null para valor vazio', () => {
    expect(formatarHoraBR(null)).toBeNull();
  });
});
