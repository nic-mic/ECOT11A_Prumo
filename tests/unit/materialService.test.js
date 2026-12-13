const MaterialService = require('../../src/services/materialService');

function criarMaterialRepositorioFalso(materiaisIniciais = []) {
  const materiais = materiaisIniciais.map((m) => ({ ...m }));
  let proximoId = materiais.length + 1;

  return {
    async listarTodos() {
      return materiais.map((m) => ({ ...m }));
    },
    async buscarPorId(id) {
      return materiais.find((m) => m.id === id) || null;
    },
    async buscarPorCodigo(codigo) {
      return materiais.find((m) => m.codigo.toLowerCase() === codigo.toLowerCase()) || null;
    },
    async criar({ codigo, nome, categoria, unidade, quantidade, quantidadeMinima }) {
      const criado = {
        id: proximoId,
        codigo,
        nome,
        categoria: categoria || null,
        unidade,
        quantidade: quantidade || 0,
        quantidade_minima: quantidadeMinima || 0,
      };
      proximoId += 1;
      materiais.push(criado);
      return criado;
    },
    async atualizar(id, { codigo, nome, categoria, unidade, quantidadeMinima }) {
      const material = materiais.find((m) => m.id === id);
      if (!material) return null;
      Object.assign(material, { codigo, nome, categoria: categoria || null, unidade, quantidade_minima: quantidadeMinima || 0 });
      return material;
    },
    async excluir(id) {
      const indice = materiais.findIndex((m) => m.id === id);
      if (indice !== -1) materiais.splice(indice, 1);
    },
    estadoAtual: () => materiais,
  };
}

// Imita a transação real: ajusta o estoque do repositório de materiais e
// registra a movimentação juntos; devolve null se o estoque ficaria negativo.
function criarMovimentacaoRepositorioFalso(materialRepositorio = criarMaterialRepositorioFalso()) {
  const movimentacoes = [];
  return {
    async registrarComAjusteDeEstoque(dados) {
      const material = materialRepositorio.estadoAtual().find((m) => m.id === dados.materialId);
      const delta = dados.tipo === 'entrada' ? dados.quantidade : -dados.quantidade;
      if (!material || material.quantidade + delta < 0) return null;

      material.quantidade += delta;
      const registrada = { id: movimentacoes.length + 1, ...dados };
      movimentacoes.push(registrada);
      return registrada;
    },
    estadoAtual: () => movimentacoes,
  };
}

function criarObraRepositorioFalso(obrasIniciais = []) {
  const obras = obrasIniciais.map((o) => ({ ...o }));
  return {
    async buscarPorId(id) {
      return obras.find((o) => o.id === id) || null;
    },
  };
}

describe('MaterialService.criar', () => {
  test('cadastra material com estoque inicial e mínimo', async () => {
    const service = new MaterialService(criarMaterialRepositorioFalso(), criarMovimentacaoRepositorioFalso(), criarObraRepositorioFalso());

    const resultado = await service.criar({ codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 50, quantidadeMinima: 20 });

    expect(resultado.sucesso).toBe(true);
    expect(resultado.material.quantidade).toBe(50);
  });

  test('rejeita material sem código, nome ou unidade', async () => {
    const service = new MaterialService(criarMaterialRepositorioFalso(), criarMovimentacaoRepositorioFalso(), criarObraRepositorioFalso());

    const resultado = await service.criar({ codigo: '', nome: 'Cimento', unidade: 'sacos' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('campos_obrigatorios');
  });

  test('rejeita código já cadastrado em outro material', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const resultado = await service.criar({ codigo: 'MAT-0001', nome: 'Outro cimento', unidade: 'sacos' });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('codigo_em_uso');
  });

  test('ignora espaços nas pontas do código ao comparar e ao gravar', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso();
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    await service.criar({ codigo: ' MAT-0001 ', nome: 'Cimento', unidade: 'sacos' });
    const repetido = await service.criar({ codigo: 'mat-0001', nome: 'Outro', unidade: 'sacos' });

    expect(materialRepositorio.estadoAtual()[0].codigo).toBe('MAT-0001');
    expect(repetido.motivo).toBe('codigo_em_uso');
  });
});

describe('MaterialService.atualizar', () => {
  test('salva as alterações', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const resultado = await service.atualizar(1, { codigo: 'MAT-0001', nome: 'Cimento CP-II', categoria: 'Cimento', unidade: 'sacos', quantidadeMinima: 15 });

    expect(resultado.sucesso).toBe(true);
    expect(materialRepositorio.estadoAtual()[0].nome).toBe('Cimento CP-II');
    expect(materialRepositorio.estadoAtual()[0].quantidade_minima).toBe(15);
  });

  test('permite manter o próprio código ao editar', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const resultado = await service.atualizar(1, { codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidadeMinima: 5 });

    expect(resultado.sucesso).toBe(true);
  });

  test('rejeita trocar pra um código que já é de outro material', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([
      { id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 },
      { id: 2, codigo: 'MAT-0002', nome: 'Brita', unidade: 'm³', quantidade: 10, quantidade_minima: 5 },
    ]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const resultado = await service.atualizar(1, { codigo: 'MAT-0002', nome: 'Cimento', unidade: 'sacos', quantidadeMinima: 5 });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('codigo_em_uso');
  });
});

describe('MaterialService.registrarMovimentacao', () => {
  test('entrada soma na quantidade, sem precisar de obra', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const resultado = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'entrada', quantidade: 20 });

    expect(resultado.sucesso).toBe(true);
    expect(materialRepositorio.estadoAtual()[0].quantidade).toBe(30);
  });

  test('saída exige obra', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso([{ id: 1, nome: 'Obra X' }]));

    const resultado = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'saida', quantidade: 5 });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('obra_obrigatoria');
  });

  test('saída rejeita obra inexistente', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const resultado = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'saida', quantidade: 5, obraId: 999 });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('obra_nao_encontrada');
  });

  test('saída desconta a quantidade e registra a obra', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const movimentacaoRepositorio = criarMovimentacaoRepositorioFalso(materialRepositorio);
    const service = new MaterialService(materialRepositorio, movimentacaoRepositorio, criarObraRepositorioFalso([{ id: 1, nome: 'Obra X' }]));

    const resultado = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'saida', quantidade: 4, obraId: 1 });

    expect(resultado.sucesso).toBe(true);
    expect(materialRepositorio.estadoAtual()[0].quantidade).toBe(6);
    expect(movimentacaoRepositorio.estadoAtual()[0]).toMatchObject({ tipo: 'saida', quantidade: 4, obraId: 1 });
  });

  test('bloqueia saída maior que o estoque disponível', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso([{ id: 1, nome: 'Obra X' }]));

    const resultado = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'saida', quantidade: 11, obraId: 1 });

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('estoque_insuficiente');
    expect(materialRepositorio.estadoAtual()[0].quantidade).toBe(10);
  });

  test('se outra saída consumir o estoque antes da gravação, recusa como estoque insuficiente', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const movimentacaoRepositorio = { registrarComAjusteDeEstoque: async () => null };
    const service = new MaterialService(materialRepositorio, movimentacaoRepositorio, criarObraRepositorioFalso([{ id: 1, nome: 'Obra X' }]));

    const resultado = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'saida', quantidade: 6, obraId: 1 });

    expect(resultado).toEqual({ sucesso: false, motivo: 'estoque_insuficiente' });
  });

  test('permite saída que zera o estoque exatamente', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso([{ id: 1, nome: 'Obra X' }]));

    const resultado = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'saida', quantidade: 10, obraId: 1 });

    expect(resultado.sucesso).toBe(true);
    expect(materialRepositorio.estadoAtual()[0].quantidade).toBe(0);
  });

  test('rejeita quantidade inválida (zero, negativa ou não inteira)', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const zero = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'entrada', quantidade: 0 });
    const negativa = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'entrada', quantidade: -3 });
    const fracionada = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'entrada', quantidade: 2.5 });

    expect(zero.motivo).toBe('quantidade_invalida');
    expect(negativa.motivo).toBe('quantidade_invalida');
    expect(fracionada.motivo).toBe('quantidade_invalida');
  });

  test('rejeita tipo inválido', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const resultado = await service.registrarMovimentacao({ materialId: 1, usuarioId: 9, tipo: 'transferencia', quantidade: 5 });

    expect(resultado.motivo).toBe('tipo_invalido');
  });

  test('rejeita movimentação pra material inexistente', async () => {
    const service = new MaterialService(criarMaterialRepositorioFalso(), criarMovimentacaoRepositorioFalso(), criarObraRepositorioFalso());

    const resultado = await service.registrarMovimentacao({ materialId: 999, usuarioId: 9, tipo: 'entrada', quantidade: 5 });

    expect(resultado.motivo).toBe('material_nao_encontrado');
  });
});

describe('MaterialService.excluir', () => {
  test('remove o material cadastrado', async () => {
    const materialRepositorio = criarMaterialRepositorioFalso([{ id: 1, codigo: 'MAT-0001', nome: 'Cimento', unidade: 'sacos', quantidade: 10, quantidade_minima: 5 }]);
    const service = new MaterialService(materialRepositorio, criarMovimentacaoRepositorioFalso(materialRepositorio), criarObraRepositorioFalso());

    const resultado = await service.excluir(1);

    expect(resultado.sucesso).toBe(true);
    expect(materialRepositorio.estadoAtual()).toHaveLength(0);
  });

  test('rejeita excluir material inexistente', async () => {
    const service = new MaterialService(criarMaterialRepositorioFalso(), criarMovimentacaoRepositorioFalso(), criarObraRepositorioFalso());

    const resultado = await service.excluir(999);

    expect(resultado.sucesso).toBe(false);
    expect(resultado.motivo).toBe('nao_encontrado');
  });
});
