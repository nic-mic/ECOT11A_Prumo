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
    async atualizar(id, obraId, { nome, percentual }) {
      const etapa = etapas.find((e) => e.id === id && e.obra_id === obraId);
      if (etapa) Object.assign(etapa, { nome, percentual });
    },
    async excluir(id, obraId) {
      const indice = etapas.findIndex((e) => e.id === id && e.obra_id === obraId);
      if (indice >= 0) etapas.splice(indice, 1);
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
    await service.atualizarResponsavel(etapa.id, 7, 1);

    expect(etapaRepositorio.estadoAtual()[0].responsavel_id).toBe(7);
  });

  test('remove o responsável quando nenhum é escolhido', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);

    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação', responsavelId: 7 });
    await service.atualizarResponsavel(etapa.id, null, 1);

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

  test('obra marcada "atrasada" continua atrasada quando uma etapa avança', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'atrasada' }]);
    const service = new EtapaService(criarEtapaRepositorioFalso(), obraRepositorio);

    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação' });
    await service.criar({ obraId: 1, nome: 'Cobertura' });
    await service.atualizarStatus(etapa.id, 'concluida', 1);

    expect(obraRepositorio.estadoAtual()[0].status).toBe('atrasada');
  });

  test('os demais status manuais são sobrescritos assim que uma etapa muda', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'andamento' }]);
    const service = new EtapaService(criarEtapaRepositorioFalso(), obraRepositorio);

    await service.criar({ obraId: 1, nome: 'Fundação' });

    expect(obraRepositorio.estadoAtual()[0].status).toBe('planejada');
  });
});

describe('EtapaService.editar', () => {
  async function prepararObraComEtapas(pesos) {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'planejada' }, { id: 2, status: 'planejada' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);
    const etapas = [];
    for (const percentual of pesos) {
      etapas.push((await service.criar({ obraId: 1, nome: `Etapa ${percentual}`, percentual })).etapa);
    }
    return { service, etapaRepositorio, obraRepositorio, etapas };
  }

  test('altera nome e peso da etapa', async () => {
    const { service, etapaRepositorio, etapas } = await prepararObraComEtapas([30]);

    const resultado = await service.editar({ id: etapas[0].id, obraId: 1, nome: 'Fundação', percentual: 40 });

    expect(resultado.sucesso).toBe(true);
    expect(etapaRepositorio.estadoAtual()[0]).toMatchObject({ nome: 'Fundação', percentual: 40 });
  });

  test('desconta o peso antigo da própria etapa ao validar a soma de 100%', async () => {
    const { service, etapas } = await prepararObraComEtapas([60, 40]);

    const resultado = await service.editar({ id: etapas[1].id, obraId: 1, nome: 'Telhado', percentual: 40 });

    expect(resultado.sucesso).toBe(true);
  });

  test('rejeita peso que faria a soma passar de 100%', async () => {
    const { service, etapaRepositorio, etapas } = await prepararObraComEtapas([60, 30]);

    const resultado = await service.editar({ id: etapas[1].id, obraId: 1, nome: 'Telhado', percentual: 50 });

    expect(resultado).toEqual({ sucesso: false, motivo: 'percentual_excede_total' });
    expect(etapaRepositorio.estadoAtual()[1].percentual).toBe(30);
  });

  test('rejeita nome vazio e percentual inválido', async () => {
    const { service, etapas } = await prepararObraComEtapas([30]);

    expect((await service.editar({ id: etapas[0].id, obraId: 1, nome: '', percentual: 30 })).motivo).toBe('nome_obrigatorio');
    expect((await service.editar({ id: etapas[0].id, obraId: 1, nome: 'X', percentual: 101 })).motivo).toBe('percentual_invalido');
  });

  test('rejeita etapa que não pertence à obra informada', async () => {
    const { service, etapaRepositorio, etapas } = await prepararObraComEtapas([30]);

    const resultado = await service.editar({ id: etapas[0].id, obraId: 2, nome: 'Invasão', percentual: 10 });

    expect(resultado).toEqual({ sucesso: false, motivo: 'etapa_nao_encontrada' });
    expect(etapaRepositorio.estadoAtual()[0].nome).toBe('Etapa 30');
  });
});

describe('EtapaService.excluir', () => {
  test('remove a etapa da obra', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const service = new EtapaService(etapaRepositorio, criarObraRepositorioFalso([{ id: 1, status: 'planejada' }]));
    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação' });

    const resultado = await service.excluir({ id: etapa.id, obraId: 1 });

    expect(resultado.sucesso).toBe(true);
    expect(etapaRepositorio.estadoAtual()).toHaveLength(0);
  });

  test('recalcula o status da obra: sem a etapa pendente, a obra fica concluída', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, status: 'planejada' }]);
    const service = new EtapaService(etapaRepositorio, obraRepositorio);
    const { etapa: feita } = await service.criar({ obraId: 1, nome: 'Fundação' });
    const { etapa: pendente } = await service.criar({ obraId: 1, nome: 'Pintura' });
    await service.atualizarStatus(feita.id, 'concluida', 1);
    expect(obraRepositorio.estadoAtual()[0].status).toBe('andamento');

    await service.excluir({ id: pendente.id, obraId: 1 });

    expect(obraRepositorio.estadoAtual()[0].status).toBe('concluida');
  });

  test('rejeita etapa que não pertence à obra informada', async () => {
    const etapaRepositorio = criarEtapaRepositorioFalso();
    const service = new EtapaService(etapaRepositorio, criarObraRepositorioFalso([{ id: 1, status: 'planejada' }]));
    const { etapa } = await service.criar({ obraId: 1, nome: 'Fundação' });

    const resultado = await service.excluir({ id: etapa.id, obraId: 2 });

    expect(resultado).toEqual({ sucesso: false, motivo: 'etapa_nao_encontrada' });
    expect(etapaRepositorio.estadoAtual()).toHaveLength(1);
  });
});
