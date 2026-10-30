const { statusSugerido } = require('../utils/obraStatus');

class EtapaService {
  constructor(etapaRepository, obraRepository) {
    this.etapaRepository = etapaRepository;
    this.obraRepository = obraRepository;
  }

  async listarPorObra(obraId) {
    return this.etapaRepository.listarPorObra(obraId);
  }

  async criar({ obraId, nome, responsavelId, percentual }) {
    if (!nome) {
      return { sucesso: false, motivo: 'nome_obrigatorio' };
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

    // RN: a soma dos pesos das etapas de uma obra nunca passa de 100 — senão
    // o progresso (ver utils/obraStatus.js) perde o sentido.
    const etapasExistentes = await this.etapaRepository.listarPorObra(obraId);
    const pesoAtual = etapasExistentes.reduce((total, etapa) => total + Number(etapa.percentual || 0), 0);
    if (pesoAtual + Number(percentual || 0) > 100) {
      return { sucesso: false, motivo: 'percentual_excede_total' };
    }

    const criada = await this.etapaRepository.criar({ obraId, nome, responsavelId, percentual: percentual || 0 });
    await this.recalcularStatusObra(obraId);
    return { sucesso: true, etapa: criada };
  }

  async atualizarStatus(id, status, obraId) {
    await this.etapaRepository.atualizarStatus(id, status);
    await this.recalcularStatusObra(obraId);
    return { sucesso: true };
  }

  async atualizarResponsavel(id, responsavelId) {
    await this.etapaRepository.atualizarResponsavel(id, responsavelId);
    return { sucesso: true };
  }

  // Status da obra sugerido só pela linha de etapas (ver utils/obraStatus.js)
  // — roda sozinho a cada etapa criada ou com status trocado. É só uma
  // sugestão: quem usa o sistema pode sobrescrever na tela da obra, só que
  // essa escolha manual vale até a próxima etapa mudar de novo.
  async recalcularStatusObra(obraId) {
    const etapas = await this.etapaRepository.listarPorObra(obraId);
    await this.obraRepository.atualizarStatus(obraId, statusSugerido(etapas));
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
