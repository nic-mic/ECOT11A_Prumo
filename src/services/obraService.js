const { LIMITES, excedeLimite } = require('../utils/limites');
const { dataValida } = require('../utils/data');
const { estaEmBranco, textoOpcional } = require('../utils/texto');
const { STATUS_LABEL } = require('../utils/obraStatus');

const ESTADO_REGEX = /^[A-Za-z]{2}$/;

class ObraService {
  constructor(obraRepository, etapaRepository) {
    this.obraRepository = obraRepository;
    this.etapaRepository = etapaRepository;
  }

  async listarTodas() {
    return this.obraRepository.listarTodas();
  }

  async buscarPorId(id) {
    return this.obraRepository.buscarPorId(id);
  }

  async criar({ nome, endereco, cidade, estado, anotacoes, dataInicio, dataFim }) {
    const erro = this.validarDados({ nome, endereco, cidade, estado, dataInicio, dataFim });
    if (erro) {
      return { sucesso: false, motivo: erro };
    }

    // Toda obra nasce "planejada" — status muda depois, pela tela de detalhe.
    const criada = await this.obraRepository.criar({
      nome,
      endereco: textoOpcional(endereco),
      cidade: textoOpcional(cidade),
      estado: estaEmBranco(estado) ? null : estado.toUpperCase(),
      anotacoes: textoOpcional(anotacoes),
      status: 'planejada',
      dataInicio,
      dataFim,
    });
    return { sucesso: true, obra: criada };
  }

  async atualizar(id, { nome, endereco, cidade, estado, anotacoes, status, dataInicio, dataFim }) {
    const erro = this.validarDados({ nome, endereco, cidade, estado, dataInicio, dataFim });
    if (erro) {
      return { sucesso: false, motivo: erro };
    }

    if (!Object.keys(STATUS_LABEL).includes(status)) {
      return { sucesso: false, motivo: 'status_invalido' };
    }

    // RN: uma obra só pode ser concluída se não houver etapas pendentes
    // (nem "a fazer" nem "em andamento").
    if (status === 'concluida') {
      const etapas = await this.etapaRepository.listarPorObra(id);
      const temPendente = etapas.some((etapa) => etapa.status !== 'concluida');

      if (temPendente) {
        return { sucesso: false, motivo: 'etapas_pendentes' };
      }
    }

    const atualizada = await this.obraRepository.atualizar(id, {
      nome,
      endereco: textoOpcional(endereco),
      cidade: textoOpcional(cidade),
      estado: estaEmBranco(estado) ? null : estado.toUpperCase(),
      anotacoes: textoOpcional(anotacoes),
      status,
      dataInicio,
      dataFim,
    });
    if (!atualizada) {
      return { sucesso: false, motivo: 'nao_encontrada' };
    }

    return { sucesso: true };
  }

  async excluir(id) {
    const obra = await this.obraRepository.buscarPorId(id);
    if (!obra) {
      return { sucesso: false, motivo: 'nao_encontrada' };
    }

    try {
      await this.obraRepository.excluir(id);
    } catch (erro) {
      // 23503 = violação de chave estrangeira (ex: obra com saída de
      // material registrada no almoxarifado) — não dá pra excluir.
      if (erro.code === '23503') {
        return { sucesso: false, motivo: 'obra_possui_movimentacoes' };
      }
      throw erro;
    }

    return { sucesso: true };
  }

  validarDados({ nome, endereco, cidade, estado, dataInicio, dataFim }) {
    if (estaEmBranco(nome)) {
      return 'nome_obrigatorio';
    }

    if (excedeLimite({ nome, endereco, cidade }, LIMITES.obra)) {
      return 'texto_longo';
    }

    if (!estaEmBranco(estado) && !ESTADO_REGEX.test(estado)) {
      return 'estado_invalido';
    }

    if ([dataInicio, dataFim].some((data) => data && !dataValida(data))) {
      return 'data_invalida';
    }

    if (dataInicio && dataFim && new Date(dataFim) < new Date(dataInicio)) {
      return 'prazo_invalido';
    }

    return null;
  }
}

module.exports = ObraService;
