const obraRepository = require('../repositories/obraRepository');
const etapaRepository = require('../repositories/etapaRepository');
const usuarioRepository = require('../repositories/usuarioRepository');
const ObraService = require('../services/obraService');
const EtapaService = require('../services/etapaService');
const { STATUS_LABEL, STATUS_ETAPA_LABEL, calcularProgresso } = require('../utils/obraStatus');
const { MENSAGEM_TEXTO_LONGO } = require('../utils/limites');
const { renderizarErro } = require('../middlewares/tratarErros');

const obraService = new ObraService(obraRepository, etapaRepository);
const etapaService = new EtapaService(etapaRepository, obraRepository);

const MENSAGEM_POR_MOTIVO = {
  nome_obrigatorio: 'Informe o nome da obra.',
  texto_longo: MENSAGEM_TEXTO_LONGO,
  data_invalida: 'Informe datas válidas.',
  status_invalido: 'Escolha um status válido.',
  responsavel_invalido: 'O responsável escolhido não existe mais.',
  estado_invalido: 'Estado deve ser a sigla com 2 letras (ex: SP).',
  prazo_invalido: 'O prazo final não pode ser antes do início.',
  percentual_invalido: 'O percentual da etapa deve ser um número inteiro entre 0 e 100.',
  percentual_excede_total: 'A soma dos pesos das etapas dessa obra não pode passar de 100%.',
  etapas_pendentes: 'Essa obra ainda tem etapas pendentes — não dá pra concluir.',
  obra_nao_encontrada: 'Obra não encontrada.',
  obra_concluida: 'Essa obra já foi concluída — não recebe novas etapas.',
  nao_encontrada: 'Obra não encontrada.',
  obra_possui_movimentacoes: 'Essa obra tem movimentações de estoque vinculadas — não é possível excluir.',
  etapa_nao_encontrada: 'Etapa não encontrada nessa obra.',
};

// Mesmos motivos, mas a falta de nome aqui é da etapa, não da obra.
const MENSAGEM_ETAPA_POR_MOTIVO = { ...MENSAGEM_POR_MOTIVO, nome_obrigatorio: 'Informe o nome da etapa.' };

function redirecionarComErroEtapa(res, obraId, motivo, padrao) {
  const mensagem = MENSAGEM_ETAPA_POR_MOTIVO[motivo] || padrao;
  return res.redirect(`/obras/${obraId}?erroEtapa=${encodeURIComponent(mensagem)}`);
}

function lerPercentual(valor) {
  return valor === '' || valor === undefined ? 0 : Number(valor);
}

function calcularTotais(obras) {
  return {
    todas: obras.length,
    andamento: obras.filter((o) => o.status === 'andamento').length,
    planejadas: obras.filter((o) => o.status === 'planejada').length,
    atrasadas: obras.filter((o) => o.status === 'atrasada').length,
    concluidas: obras.filter((o) => o.status === 'concluida').length,
  };
}

async function renderLista(req, res, { status = 200, modalErro = null, modalDados = {} } = {}) {
  const obras = await obraService.listarTodas();

  res.status(status).render('obras/index', {
    paginaAtiva: 'obras',
    obras,
    statusLabel: STATUS_LABEL,
    totais: calcularTotais(obras),
    modalErro,
    modalDados,
  });
}

async function getObras(req, res) {
  return renderLista(req, res);
}

async function postCriar(req, res) {
  const { nome, endereco, cidade, estado, anotacoes, dataInicio, dataFim } = req.body;
  const dados = { nome, endereco, cidade, estado, anotacoes, dataInicio, dataFim };

  const resultado = await obraService.criar({ nome, endereco, cidade, estado, anotacoes, dataInicio, dataFim });

  if (!resultado.sucesso) {
    const erro = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível criar a obra.';
    return renderLista(req, res, { status: 400, modalErro: erro, modalDados: dados });
  }

  res.redirect(`/obras/${resultado.obra.id}`);
}

async function getDetalhe(req, res) {
  const id = Number(req.params.id);
  const obra = await obraService.buscarPorId(id);

  if (!obra) {
    return renderizarErro(res, 404, 'Obra não encontrada.');
  }

  const etapas = await etapaService.listarPorObra(id);
  const usuarios = await usuarioRepository.listarTodos();

  res.render('obras/detalhe', {
    paginaAtiva: 'obras',
    obra,
    progresso: calcularProgresso(etapas),
    etapas,
    responsaveisDisponiveis: usuarios.filter((u) => u.ativo),
    statusLabel: STATUS_LABEL,
    statusEtapaLabel: STATUS_ETAPA_LABEL,
    erro: req.query.erro || null,
    erroEtapa: req.query.erroEtapa || null,
  });
}

async function postAtualizar(req, res) {
  const id = Number(req.params.id);
  const { nome, endereco, cidade, estado, anotacoes, status, dataInicio, dataFim } = req.body;

  const resultado = await obraService.atualizar(id, { nome, endereco, cidade, estado, anotacoes, status, dataInicio, dataFim });

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível salvar as alterações.';
    return res.redirect(`/obras/${id}?erro=${encodeURIComponent(mensagem)}`);
  }

  res.redirect(`/obras/${id}`);
}

async function postCriarEtapa(req, res) {
  const obraId = Number(req.params.id);
  const { nome, responsavelId, percentual } = req.body;

  const resultado = await etapaService.criar({
    obraId,
    nome,
    responsavelId: responsavelId ? Number(responsavelId) : null,
    percentual: lerPercentual(percentual),
  });

  if (!resultado.sucesso) {
    return redirecionarComErroEtapa(res, obraId, resultado.motivo, 'Não foi possível adicionar a etapa.');
  }

  res.redirect(`/obras/${obraId}`);
}

async function postEditarEtapa(req, res) {
  const obraId = Number(req.params.id);
  const { nome, percentual } = req.body;

  const resultado = await etapaService.editar({
    id: Number(req.params.etapaId),
    obraId,
    nome,
    percentual: lerPercentual(percentual),
  });

  if (!resultado.sucesso) {
    return redirecionarComErroEtapa(res, obraId, resultado.motivo, 'Não foi possível salvar a etapa.');
  }

  res.redirect(`/obras/${obraId}`);
}

async function postExcluirEtapa(req, res) {
  const obraId = Number(req.params.id);

  const resultado = await etapaService.excluir({ id: Number(req.params.etapaId), obraId });

  if (!resultado.sucesso) {
    return redirecionarComErroEtapa(res, obraId, resultado.motivo, 'Não foi possível excluir a etapa.');
  }

  res.redirect(`/obras/${obraId}`);
}

async function postAtualizarEtapaStatus(req, res) {
  const obraId = Number(req.params.id);
  const { status } = req.body;

  const resultado = await etapaService.atualizarStatus(Number(req.params.etapaId), status, obraId);

  if (!resultado.sucesso) {
    return redirecionarComErroEtapa(res, obraId, resultado.motivo, 'Não foi possível atualizar a etapa.');
  }

  res.redirect(`/obras/${obraId}`);
}

async function postAtualizarEtapaResponsavel(req, res) {
  const obraId = Number(req.params.id);
  const { responsavelId } = req.body;

  const resultado = await etapaService.atualizarResponsavel(
    Number(req.params.etapaId),
    responsavelId ? Number(responsavelId) : null,
    obraId
  );

  if (!resultado.sucesso) {
    return redirecionarComErroEtapa(res, obraId, resultado.motivo, 'Não foi possível atualizar o responsável.');
  }

  res.redirect(`/obras/${obraId}`);
}

async function postExcluir(req, res) {
  const id = Number(req.params.id);
  const resultado = await obraService.excluir(id);

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível excluir a obra.';
    return res.redirect(`/obras/${id}?erro=${encodeURIComponent(mensagem)}`);
  }

  res.redirect('/obras');
}

module.exports = {
  getObras,
  postCriar,
  getDetalhe,
  postAtualizar,
  postExcluir,
  postCriarEtapa,
  postEditarEtapa,
  postExcluirEtapa,
  postAtualizarEtapaStatus,
  postAtualizarEtapaResponsavel,
};
