const { statusSugerido, STATUS_ETAPA_LABEL } = require('../utils/obraStatus');
const { estaEmBranco } = require('../utils/texto');
const { LIMITES, excedeLimite } = require('../utils/limites');

// 23503 = violação de chave estrangeira: o responsável não existe (a obra já
// foi conferida antes de gravar).
async function gravarComResponsavel(gravar) {
  try {
    return { sucesso: true, etapa: await gravar() };
  } catch (erro) {
    if (erro.code === '23503') {
      return { sucesso: false, motivo: 'responsavel_invalido' };
    }
    throw erro;
  }
}

class EtapaService {
  constructor(etapaRepository, obraRepository) {
    this.etapaRepository = etapaRepository;
    this.obraRepository = obraRepository;
  }

  async listarPorObra(obraId) {
    return this.etapaRepository.listarPorObra(obraId);
  }

  async criar({ obraId, nome, responsavelId, percentual }) {
    if (estaEmBranco(nome)) {
      return { sucesso: false, motivo: 'nome_obrigatorio' };
    }

    if (excedeLimite({ nome }, LIMITES.etapa)) {
      return { sucesso: false, motivo: 'texto_longo' };
    }

    if (!this.percentualValido(percentual)) {
      return { sucesso: false, motivo: 'percentual_invalido' };
    }

    const obra = await this.obraRepository.buscarPorId(obraId);
    if (!obra) {
      return { sucesso: false, motivo: 'obra_nao_encontrada' };
    }

    // RN: obra concluída não recebe etapa nova (reabrir é mudar o status antes).
    if (obra.status === 'concluida') {
      return { sucesso: false, motivo: 'obra_concluida' };
    }

    const etapasExistentes = await this.etapaRepository.listarPorObra(obraId);
    if (this.excedePesoTotal(etapasExistentes, percentual)) {
      return { sucesso: false, motivo: 'percentual_excede_total' };
    }

    const resultado = await gravarComResponsavel(() =>
      this.etapaRepository.criar({ obraId, nome, responsavelId, percentual: percentual || 0 })
    );
    if (resultado.sucesso) {
      await this.recalcularStatusObra(obraId);
    }
    return resultado;
  }

  // Muda nome e peso. O status da obra não é recalculado, porque ele depende
  // só do status das etapas, que a edição não altera.
  async editar({ id, obraId, nome, percentual }) {
    if (estaEmBranco(nome)) {
      return { sucesso: false, motivo: 'nome_obrigatorio' };
    }

    if (excedeLimite({ nome }, LIMITES.etapa)) {
      return { sucesso: false, motivo: 'texto_longo' };
    }

    if (!this.percentualValido(percentual)) {
      return { sucesso: false, motivo: 'percentual_invalido' };
    }

    const etapas = await this.etapaRepository.listarPorObra(obraId);
    if (!etapas.some((etapa) => etapa.id === id)) {
      return { sucesso: false, motivo: 'etapa_nao_encontrada' };
    }

    // O peso antigo da própria etapa sai da conta, senão reduzir o peso de
    // uma etapa numa obra já em 100% seria recusado.
    const outrasEtapas = etapas.filter((etapa) => etapa.id !== id);
    if (this.excedePesoTotal(outrasEtapas, percentual)) {
      return { sucesso: false, motivo: 'percentual_excede_total' };
    }

    await this.etapaRepository.atualizar(id, obraId, { nome, percentual: percentual || 0 });
    return { sucesso: true };
  }

  // Remover uma etapa muda a lista da qual o status da obra é derivado (RN03):
  // por exemplo, excluir a única etapa pendente deixa a obra concluída.
  async excluir({ id, obraId }) {
    if (!(await this.etapaPertenceAObra(id, obraId))) {
      return { sucesso: false, motivo: 'etapa_nao_encontrada' };
    }

    await this.etapaRepository.excluir(id, obraId);
    await this.recalcularStatusObra(obraId);
    return { sucesso: true };
  }

  async atualizarStatus(id, status, obraId) {
    if (!Object.keys(STATUS_ETAPA_LABEL).includes(status)) {
      return { sucesso: false, motivo: 'status_invalido' };
    }

    if (!(await this.etapaPertenceAObra(id, obraId))) {
      return { sucesso: false, motivo: 'etapa_nao_encontrada' };
    }

    await this.etapaRepository.atualizarStatus(id, status);
    await this.recalcularStatusObra(obraId);
    return { sucesso: true };
  }

  async atualizarResponsavel(id, responsavelId, obraId) {
    if (!(await this.etapaPertenceAObra(id, obraId))) {
      return { sucesso: false, motivo: 'etapa_nao_encontrada' };
    }

    return gravarComResponsavel(() => this.etapaRepository.atualizarResponsavel(id, responsavelId));
  }

  // Uma etapa só é alterada pela obra a que pertence: senão o status
  // recalculado seria o da obra errada.
  async etapaPertenceAObra(id, obraId) {
    const etapas = await this.etapaRepository.listarPorObra(obraId);
    return etapas.some((etapa) => etapa.id === id);
  }

  // Status da obra sugerido pela linha de etapas (ver utils/obraStatus.js) —
  // roda sozinho a cada etapa criada, excluída ou com status trocado. O
  // administrador pode sobrescrever na tela da obra: "atrasada" é preservada;
  // os outros status valem até a próxima etapa mudar de novo.
  async recalcularStatusObra(obraId) {
    const obra = await this.obraRepository.buscarPorId(obraId);
    const etapas = await this.etapaRepository.listarPorObra(obraId);
    await this.obraRepository.atualizarStatus(obraId, statusSugerido(etapas, obra.status));
  }

  // RN07: a soma dos pesos das etapas de uma obra nunca passa de 100 — senão
  // o progresso (ver utils/obraStatus.js) perde o sentido.
  excedePesoTotal(etapas, percentual) {
    const pesoAtual = etapas.reduce((total, etapa) => total + Number(etapa.percentual || 0), 0);
    return pesoAtual + Number(percentual || 0) > 100;
  }

  percentualValido(percentual) {
    if (percentual === undefined || percentual === null || percentual === '') {
      return true;
    }
    const numero = Number(percentual);
    return Number.isInteger(numero) && numero >= 0 && numero <= 100;
  }
}

module.exports = EtapaService;
