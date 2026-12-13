const { STATUS_LABEL, calcularProgresso, statusSugerido } = require('../../src/utils/obraStatus');

describe('calcularProgresso', () => {
  test('obra sem etapas tem progresso zero', () => {
    expect(calcularProgresso([])).toBe(0);
  });

  test('etapa pendente não conta nada', () => {
    expect(calcularProgresso([{ status: 'pendente', percentual: 30 }])).toBe(0);
  });

  test('etapa em andamento conta metade do peso', () => {
    expect(calcularProgresso([{ status: 'andamento', percentual: 30 }])).toBe(15);
  });

  test('etapa concluída conta o peso todo', () => {
    expect(calcularProgresso([{ status: 'concluida', percentual: 30 }])).toBe(30);
  });

  test('soma o peso de várias etapas em estados diferentes', () => {
    const etapas = [
      { status: 'concluida', percentual: 5 }, // 5
      { status: 'concluida', percentual: 10 }, // 10
      { status: 'andamento', percentual: 20 }, // 10
      { status: 'pendente', percentual: 65 }, // 0
    ];
    expect(calcularProgresso(etapas)).toBe(25);
  });

  test('nunca passa de 100, mesmo se os pesos cadastrados somarem mais', () => {
    const etapas = [
      { status: 'concluida', percentual: 80 },
      { status: 'concluida', percentual: 80 },
    ];
    expect(calcularProgresso(etapas)).toBe(100);
  });
});

describe('statusSugerido', () => {
  test('planejada quando não tem etapa nenhuma', () => {
    expect(statusSugerido([])).toBe('planejada');
  });

  test('planejada quando nenhuma etapa saiu de pendente', () => {
    const etapas = [{ status: 'pendente' }, { status: 'pendente' }];
    expect(statusSugerido(etapas)).toBe('planejada');
  });

  test('andamento quando alguma etapa está em andamento', () => {
    const etapas = [{ status: 'pendente' }, { status: 'andamento' }];
    expect(statusSugerido(etapas)).toBe('andamento');
  });

  test('andamento quando alguma etapa já foi concluída mas não todas', () => {
    const etapas = [{ status: 'pendente' }, { status: 'concluida' }];
    expect(statusSugerido(etapas)).toBe('andamento');
  });

  test('concluida quando todas as etapas estão concluídas', () => {
    const etapas = [{ status: 'concluida' }, { status: 'concluida' }];
    expect(statusSugerido(etapas)).toBe('concluida');
  });
});

describe('statusSugerido de obra atrasada', () => {
  test('continua atrasada enquanto houver etapa por concluir', () => {
    expect(statusSugerido([], 'atrasada')).toBe('atrasada');
    expect(statusSugerido([{ status: 'pendente' }], 'atrasada')).toBe('atrasada');
    expect(statusSugerido([{ status: 'concluida' }, { status: 'andamento' }], 'atrasada')).toBe('atrasada');
  });

  test('passa a concluída quando todas as etapas terminam', () => {
    expect(statusSugerido([{ status: 'concluida' }], 'atrasada')).toBe('concluida');
  });
});

describe('STATUS_LABEL', () => {
  test('cada status de obra tem uma cor própria no gráfico (fatias distinguíveis)', () => {
    const cores = Object.values(STATUS_LABEL).map((status) => status.cor);

    expect(new Set(cores).size).toBe(cores.length);
  });
});
