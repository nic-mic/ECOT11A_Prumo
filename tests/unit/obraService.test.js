const ObraService = require('../../src/services/obraService');

function criarObraRepositorioFalso(obrasIniciais = []) {
  const obras = obrasIniciais.map((o) => ({ ...o }));
  let proximoId = obras.length + 1;

  return {
    async listarTodas() {
      return obras.map((o) => ({ ...o }));
    },
    async buscarPorId(id) {
      return obras.find((o) => o.id === id) || null;
    },
    async criar({ nome, endereco, cidade, estado, anotacoes, status, dataInicio, dataFim }) {
      const criada = {
        id: proximoId,
        nome,
        endereco,
        cidade,
        estado,
        anotacoes,
        status,
        data_inicio: dataInicio,
        data_fim: dataFim,
      };
      proximoId += 1;
      obras.push(criada);
      return criada;
    },
    async atualizar(id, { nome, endereco, status, dataInicio, dataFim }) {
      const obra = obras.find((o) => o.id === id);
      if (!obra) return null;
      Object.assign(obra, { nome, endereco, status, data_inicio: dataInicio, data_fim: dataFim });
      return { id };
    },
    async excluir(id) {
      const indice = obras.findIndex((o) => o.id === id);
      if (indice !== -1) obras.splice(indice, 1);
    },
    estadoAtual: () => obras,
  };
}

function criarEtapaRepositorioFalso(etapasIniciais = []) {
  const etapas = etapasIniciais.map((e) => ({ ...e }));
  return {
    async listarPorObra(obraId) {
      return etapas.filter((e) => e.obra_id === obraId);
    },
  };
}

describe('ObraService.criar', () => {
  test('cria a obra já como "planejada"', async () => {
    const service = new ObraService(criarObraRepositorioFalso(), criarEtapaRepositorioFalso());

    const resultado = await service.criar({ nome: 'Residencial Aurora', endereco: 'Taubaté, SP' });

    expect(resultado.sucesso).toBe(true);
    expect(resultado.obra.status).toBe('planejada');
  });

  test('rejeita obra sem nome', async () => {
    const service = new ObraService(criarObraRepositorioFalso(), criarEtapaRepositorioFalso());

    const resultado = await service.criar({ nome: '' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('nome_obrigatorio');
  });

  test('rejeita prazo final antes do início', async () => {
    const service = new ObraService(criarObraRepositorioFalso(), criarEtapaRepositorioFalso());

    const resultado = await service.criar({ nome: 'Obra X', dataInicio: '2026-06-01', dataFim: '2026-05-01' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('prazo_invalido');
  });

  test('rejeita UF que não tem 2 letras', async () => {
    const service = new ObraService(criarObraRepositorioFalso(), criarEtapaRepositorioFalso());

    const resultado = await service.criar({ nome: 'Obra X', estado: 'São Paulo' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('estado_invalido');
  });

  test('salva a UF em maiúsculas', async () => {
    const service = new ObraService(criarObraRepositorioFalso(), criarEtapaRepositorioFalso());

    const resultado = await service.criar({ nome: 'Obra X', estado: 'sp' });

    expect(resultado.sucesso).toBe(true);
    expect(resultado.obra.estado).toBe('SP');
  });
});

describe('ObraService.atualizar', () => {
  test('bloqueia concluir obra com etapas pendentes', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, nome: 'Obra X', status: 'andamento' }]);
    const etapaRepositorio = criarEtapaRepositorioFalso([
      { id: 1, obra_id: 1, nome: 'Fundação', status: 'concluida' },
      { id: 2, obra_id: 1, nome: 'Estrutura', status: 'andamento' },
    ]);
    const service = new ObraService(obraRepositorio, etapaRepositorio);

    const resultado = await service.atualizar(1, { nome: 'Obra X', status: 'concluida' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('etapas_pendentes');
    expect(obraRepositorio.estadoAtual()[0].status).toBe('andamento');
  });

  test('permite concluir obra quando todas as etapas estão concluídas', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, nome: 'Obra X', status: 'andamento' }]);
    const etapaRepositorio = criarEtapaRepositorioFalso([{ id: 1, obra_id: 1, nome: 'Fundação', status: 'concluida' }]);
    const service = new ObraService(obraRepositorio, etapaRepositorio);

    const resultado = await service.atualizar(1, { nome: 'Obra X', status: 'concluida' });

    expect(resultado.sucesso).toBe(true);
    expect(obraRepositorio.estadoAtual()[0].status).toBe('concluida');
  });

  test('permite concluir obra sem etapa nenhuma cadastrada', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, nome: 'Obra X', status: 'andamento' }]);
    const service = new ObraService(obraRepositorio, criarEtapaRepositorioFalso());

    const resultado = await service.atualizar(1, { nome: 'Obra X', status: 'concluida' });

    expect(resultado.sucesso).toBe(true);
  });
});

describe('ObraService.excluir', () => {
  test('remove a obra cadastrada', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, nome: 'Obra X', status: 'planejada' }]);
    const service = new ObraService(obraRepositorio, criarEtapaRepositorioFalso());

    const resultado = await service.excluir(1);

    expect(resultado.sucesso).toBe(true);
    expect(obraRepositorio.estadoAtual()).toHaveLength(0);
  });

  test('rejeita excluir obra inexistente', async () => {
    const service = new ObraService(criarObraRepositorioFalso(), criarEtapaRepositorioFalso());

    const resultado = await service.excluir(999);

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('nao_encontrada');
  });

  test('bloqueia excluir obra com movimentações de estoque vinculadas', async () => {
    const obraRepositorio = criarObraRepositorioFalso([{ id: 1, nome: 'Obra X', status: 'andamento' }]);
    obraRepositorio.excluir = async () => {
      const erro = new Error('update or delete on table "obras" violates foreign key constraint');
      erro.code = '23503';
      throw erro;
    };
    const service = new ObraService(obraRepositorio, criarEtapaRepositorioFalso());

    const resultado = await service.excluir(1);

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('obra_possui_movimentacoes');
  });
});
