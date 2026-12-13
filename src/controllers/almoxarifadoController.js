const materialRepository = require('../repositories/materialRepository');
const movimentacaoRepository = require('../repositories/movimentacaoRepository');
const obraRepository = require('../repositories/obraRepository');
const MaterialService = require('../services/materialService');
const { MENSAGEM_TEXTO_LONGO } = require('../utils/limites');
const { STATUS_LABEL, statusMaterial } = require('../utils/materialStatus');

const materialService = new MaterialService(materialRepository, movimentacaoRepository, obraRepository);

const MENSAGEM_POR_MOTIVO = {
  campos_obrigatorios: 'Preencha código, nome e unidade.',
  texto_longo: MENSAGEM_TEXTO_LONGO,
  estoque_invalido: 'As quantidades de estoque devem ser números inteiros, a partir de zero.',
  codigo_em_uso: 'Já existe um material cadastrado com esse código.',
  nao_encontrado: 'Material não encontrado.',
  tipo_invalido: 'Tipo de movimentação inválido.',
  quantidade_invalida: 'Informe uma quantidade inteira maior que zero.',
  material_nao_encontrado: 'Material não encontrado.',
  obra_obrigatoria: 'Escolha a obra que está consumindo o material.',
  obra_nao_encontrada: 'Obra não encontrada.',
  estoque_insuficiente: 'Não há estoque suficiente desse material pra essa saída.',
};

function comStatus(material) {
  return { ...material, status: statusMaterial(material) };
}

async function renderLista(req, res, { status = 200, modalErro = null, modalDados = {} } = {}) {
  const materiais = await materialRepository.listarTodos();
  const obras = await obraRepository.listarTodas();
  const materiaisComStatus = materiais.map(comStatus);

  res.status(status).render('almoxarifado/index', {
    paginaAtiva: 'almoxarifado',
    materiais: materiaisComStatus,
    obras,
    statusLabel: STATUS_LABEL,
    totais: {
      cadastrados: materiaisComStatus.length,
      estoqueBaixo: materiaisComStatus.filter((m) => m.status === 'estoque-baixo').length,
      semEstoque: materiaisComStatus.filter((m) => m.status === 'sem-estoque').length,
    },
    erro: req.query.erro || null,
    modalAberto: req.query.modal || null,
    modalErro,
    modalDados,
  });
}

async function getAlmoxarifado(req, res) {
  return renderLista(req, res);
}

async function postCriar(req, res) {
  const { codigo, nome, categoria, unidade, quantidade, quantidadeMinima } = req.body;
  const dados = { codigo, nome, categoria, unidade, quantidade, quantidadeMinima };

  const resultado = await materialService.criar({
    codigo,
    nome,
    categoria,
    unidade,
    quantidade: quantidade ? Number(quantidade) : 0,
    quantidadeMinima: quantidadeMinima ? Number(quantidadeMinima) : 0,
  });

  if (!resultado.sucesso) {
    const erro = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível cadastrar o material.';
    return renderLista(req, res, { status: 400, modalErro: erro, modalDados: dados });
  }

  res.redirect('/almoxarifado');
}

async function postAtualizar(req, res) {
  const id = Number(req.params.id);
  const { codigo, nome, categoria, unidade, quantidadeMinima } = req.body;

  const resultado = await materialService.atualizar(id, {
    codigo,
    nome,
    categoria,
    unidade,
    quantidadeMinima: quantidadeMinima ? Number(quantidadeMinima) : 0,
  });

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível salvar as alterações.';
    return res.redirect(`/almoxarifado?erro=${encodeURIComponent(mensagem)}&modal=modal-editar-material-${id}`);
  }

  res.redirect('/almoxarifado');
}

async function postMovimentacao(req, res) {
  const materialId = Number(req.params.id);
  const { tipo, quantidade, obraId } = req.body;

  const resultado = await materialService.registrarMovimentacao({
    materialId,
    usuarioId: req.session.usuario.id,
    tipo,
    quantidade,
    obraId: obraId ? Number(obraId) : null,
  });

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível registrar a movimentação.';
    return res.redirect(`/almoxarifado?erro=${encodeURIComponent(mensagem)}&modal=modal-${tipo}-${materialId}`);
  }

  res.redirect('/almoxarifado');
}

async function postExcluir(req, res) {
  const id = Number(req.params.id);
  const resultado = await materialService.excluir(id);

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível excluir o material.';
    return res.redirect(`/almoxarifado?erro=${encodeURIComponent(mensagem)}`);
  }

  res.redirect('/almoxarifado');
}

module.exports = { getAlmoxarifado, postCriar, postAtualizar, postExcluir, postMovimentacao };
