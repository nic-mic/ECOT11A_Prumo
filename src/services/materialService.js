const { estaEmBranco, textoOpcional } = require('../utils/texto');
const { LIMITES, excedeLimite } = require('../utils/limites');

// Espaço sobrando nas pontas não diferencia um código de outro.
function normalizarCodigo(codigo) {
  return String(codigo ?? '').trim();
}

class MaterialService {
  constructor(materialRepository, movimentacaoRepository, obraRepository) {
    this.materialRepository = materialRepository;
    this.movimentacaoRepository = movimentacaoRepository;
    this.obraRepository = obraRepository;
  }

  async listarTodos() {
    return this.materialRepository.listarTodos();
  }

  async buscarPorId(id) {
    return this.materialRepository.buscarPorId(id);
  }

  async criar({ codigo: codigoInformado, nome, categoria, unidade, quantidade, quantidadeMinima }) {
    const codigo = normalizarCodigo(codigoInformado);
    const erro = this.validarDados({ codigo, nome, categoria, unidade, quantidade, quantidadeMinima });
    if (erro) {
      return { sucesso: false, motivo: erro };
    }

    const existente = await this.materialRepository.buscarPorCodigo(codigo);
    if (existente) {
      return { sucesso: false, motivo: 'codigo_em_uso' };
    }

    const criado = await this.materialRepository.criar({
      codigo,
      nome,
      categoria: textoOpcional(categoria),
      unidade,
      quantidade: quantidade || 0,
      quantidadeMinima: quantidadeMinima || 0,
    });
    return { sucesso: true, material: criado };
  }

  async atualizar(id, { codigo: codigoInformado, nome, categoria, unidade, quantidadeMinima }) {
    const codigo = normalizarCodigo(codigoInformado);
    const erro = this.validarDados({ codigo, nome, categoria, unidade, quantidadeMinima });
    if (erro) {
      return { sucesso: false, motivo: erro };
    }

    const existente = await this.materialRepository.buscarPorCodigo(codigo);
    if (existente && existente.id !== id) {
      return { sucesso: false, motivo: 'codigo_em_uso' };
    }

    const atualizado = await this.materialRepository.atualizar(id, {
      codigo,
      nome,
      categoria: textoOpcional(categoria),
      unidade,
      quantidadeMinima,
    });
    if (!atualizado) {
      return { sucesso: false, motivo: 'nao_encontrado' };
    }

    return { sucesso: true };
  }

  // RN: entrada é genérica (chegou no almoxarifado); saída sempre consome de
  // uma obra específica e nunca pode deixar o estoque negativo.
  async registrarMovimentacao({ materialId, usuarioId, tipo, quantidade, obraId }) {
    if (!['entrada', 'saida'].includes(tipo)) {
      return { sucesso: false, motivo: 'tipo_invalido' };
    }

    const quantidadeNumero = Number(quantidade);
    if (!Number.isInteger(quantidadeNumero) || quantidadeNumero <= 0) {
      return { sucesso: false, motivo: 'quantidade_invalida' };
    }

    const material = await this.materialRepository.buscarPorId(materialId);
    if (!material) {
      return { sucesso: false, motivo: 'material_nao_encontrado' };
    }

    if (tipo === 'saida') {
      if (!obraId) {
        return { sucesso: false, motivo: 'obra_obrigatoria' };
      }

      const obra = await this.obraRepository.buscarPorId(obraId);
      if (!obra) {
        return { sucesso: false, motivo: 'obra_nao_encontrada' };
      }

      if (quantidadeNumero > material.quantidade) {
        return { sucesso: false, motivo: 'estoque_insuficiente' };
      }
    }

    const registrada = await this.movimentacaoRepository.registrarComAjusteDeEstoque({
      materialId,
      usuarioId,
      tipo,
      quantidade: quantidadeNumero,
      obraId: tipo === 'saida' ? obraId : null,
    });

    // null = outra saída consumiu o estoque entre a checagem acima e a gravação.
    if (!registrada) {
      return { sucesso: false, motivo: 'estoque_insuficiente' };
    }

    return { sucesso: true };
  }

  async excluir(id) {
    const material = await this.materialRepository.buscarPorId(id);
    if (!material) {
      return { sucesso: false, motivo: 'nao_encontrado' };
    }

    // Movimentações do material saem junto (ON DELETE CASCADE no schema).
    await this.materialRepository.excluir(id);
    return { sucesso: true };
  }

  // Quantidade não informada vale zero; informada, precisa ser inteira e >= 0.
  validarDados({ codigo, nome, categoria, unidade, quantidade = 0, quantidadeMinima = 0 }) {
    if ([codigo, nome, unidade].some(estaEmBranco)) {
      return 'campos_obrigatorios';
    }

    if (excedeLimite({ codigo, nome, categoria, unidade }, LIMITES.material)) {
      return 'texto_longo';
    }

    const quantidadesValidas = [quantidade, quantidadeMinima].every((valor) => Number.isInteger(valor) && valor >= 0);
    return quantidadesValidas ? null : 'estoque_invalido';
  }
}

module.exports = MaterialService;
