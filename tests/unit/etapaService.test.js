const EtapaService = require('../../src/services/etapaService');

function criarEtapaRepositorioFalso() {
  const etapas = [];
  let proximoId = 1;

  return {
    async listarPorObra(obraId) {
      return etapas.filter((e) => e.obra_id === obraId);
    },
    async criar({ obraId, nome, responsavelId, percentual }) {
      const criada = {
        id: proximoId,
        obra_id: obraId,
        nome,
        status: 'pendente',
        percentual: percentual || 0,
        responsavel_id: responsavelId || null,
      };
      proximoId += 1;
      etapas.push(criada);
      return criada;
    },
    async atualizarStatus(id, status) {
      const etapa = etapas.find((e) => e.id === id);
      if (etapa) etapa.status = status;
    },
    async atualizarResponsavel(id, responsavelId) {
      const etapa = etapas.find((e) => e.id === id);
      if (etapa) etapa.responsavel_id = responsavelId || null;
    },
    estadoAtual: () => etapas,
  };
}

function criarObraRepositorioFalso(obrasIniciais = []) {
  const obras = obrasIniciais.map((o) => ({ ...o }));
  return {
    async buscarPorId(id) {
      return obras.find((o) => o.id === id) || null;
    },
    async atualizarStatus(id, status) {
      const obra = obras.find((o) => o.id === id);
      if (obra) obra.status = status;
    },
    estadoAtual: () => obras,
  };
}

describe('EtapaService.criar', () => {
  test('cria etapa vinculada à obra, sempre começando "pendente"', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(criarEtapaRepositorioFalso(), obraRepositorio);

    const resultado = await service.criar({ obraId: 1, nome: 'Fundação' });

    expect(resultado.sucesso).toBe(true);
    expect(resultado.etapa.status).toBe('pendente');
  });

  test('rejeita etapa sem nome', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(criarEtapaRepositorioFalso(), obraRepositorio);

    const resultado = await service.criar({ obraId: 1, nome: '' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('nome_obrigatorio');
  });

  test('rejeita percentual fora de 0-100', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(criarEtapaRepositorioFalso(), obraRepositorio);

    const resultado = await service.criar({ obraId: 1, nome: 'Fundação', percentual: 150 });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('percentual_invalido');
  });

  test('rejeita percentual não inteiro', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(criarEtapaRepositorioFalso(), obraRepositorio);

    const resultado = await service.criar({ obraId: 1, nome: 'Fundação', percentual: 12.5 });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('percentual_invalido');
  });

  test('rejeita etapa quando a soma dos pesos passaria de 100', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    await service.criar({ obraId: 1, nome: 'Fundação', percentual: 70 });
    const resultado = await service.criar({ obraId: 1, nome: 'Estrutura', percentual: 40 });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('percentual_excede_total');
  });

  test('aceita etapa quando a soma dos pesos fecha exatamente em 100', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    await service.criar({ obraId: 1, nome: 'Fundação', percentual: 70 });
    const resultado = await service.criar({ obraId: 1, nome: 'Estrutura', percentual: 30 });

    expect(resultado.sucesso).toBe(true);
  });

  test('rejeita etapa pra obra inexistente', async () => {
    const service = new EtapaService(criarEtapaRepositorioFalso(), criarObraRepositorioFalso());

    const resultado = await service.criar({ obraId: 999, nome: 'Fundação' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('obra_nao_encontrada');
  });

  test('rejeita nova etapa quando a obra já está concluída', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'concluida' }]);
    const service = new EtapaService(criarEtapaRepositorioFalso(), obraRepositorio);

    const resultado = await service.criar({ obraId: 1, nome: 'Vistoria final' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('obra_concluida');
  });
});

describe('EtapaService.atualizarStatus', () => {
  test('atualiza o status da etapa', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação' });
    await service.atualizarStatus(etapa.id, 'concluida', 1);

    expect(etapaRepositorio.estadoAtual()[0].status).toBe('concluida');
  });
});

describe('EtapaService.atualizarResponsavel', () => {
  test('atribui um responsável à etapa', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação' });
    await service.atualizarResponsavel(etapa.id, 7);

    expect(etapaRepositorio.estadoAtual()[0].responsavel_id).toBe(7);
  });

  test('remove o responsável quando nenhum é escolhido', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação', responsavelId: 7 });
    await service.atualizarResponsavel(etapa.id, null);

    expect(etapaRepositorio.estadoAtual()[0].responsavel_id).toBeNull();
  });
});

describe('EtapaService.recalcularStatusObra', () => {
  test('obra fica "planejada" assim que criada, mesmo já com uma etapa pendente', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'planejada' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    await service.criar({ obraId: 1, nome: 'Fundação' });

    expect(obraRepositorio.estadoAtual()[0].status).toBe('planejada');
  });

  test('obra passa a "andamento" quando uma etapa entra em andamento', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'planejada' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação' });
    await service.atualizarStatus(etapa.id, 'andamento', 1);

    expect(obraRepositorio.estadoAtual()[0].status).toBe('andamento');
  });

  test('obra passa a "concluida" quando todas as etapas são concluídas', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'planejada' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    const { etapa: e1 } = await service.criar({ obraId: 1, nome: 'Fundação' });
    const { etapa: e2 } = await service.criar({ obraId: 1, nome: 'Estrutura' });
    await service.atualizarStatus(e1.id, 'concluida', 1);
    await service.atualizarStatus(e2.id, 'concluida', 1);

    expect(obraRepositorio.estadoAtual()[0].status).toBe('concluida');
  });

  test('status manual é sobrescrito assim que outra etapa muda de novo', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'atrasada' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação' });
    // Nesse ponto a obra teria sido marcada "atrasada" na mão; ao mudar a
    // etapa, a sugestão automática recalcula e passa por cima.
    await service.atualizarStatus(etapa.id, 'andamento', 1);

    expect(obraRepositorio.estadoAtual()[0].status).toBe('andamento');
  });
});
