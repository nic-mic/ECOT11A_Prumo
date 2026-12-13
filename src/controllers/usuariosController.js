const usuarioRepository = require('../repositories/usuarioRepository');
const UsuarioService = require('../services/usuarioService');
const { PERFIS } = require('../utils/perfil');
const { estaEmBranco } = require('../utils/texto');
const { MENSAGEM_TEXTO_LONGO } = require('../utils/limites');
const { renderizarErro } = require('../middlewares/tratarErros');

const usuarioService = new UsuarioService(usuarioRepository);

const SITUACAO_LABEL = {
  ativo: { texto: 'Ativo', classe: 'etiqueta-sucesso' },
  inativo: { texto: 'Inativo', classe: 'etiqueta-erro' },
};

const MENSAGEM_POR_MOTIVO = {
  email_invalido: 'Informe um e-mail válido.',
  texto_longo: MENSAGEM_TEXTO_LONGO,
  perfil_invalido: 'Escolha um perfil válido.',
  email_em_uso: 'Esse e-mail já está em uso por outro usuário.',
  nao_pode_alterar_proprio_perfil: 'Você não pode alterar o seu próprio perfil.',
  nao_pode_desativar_a_si_mesmo: 'Você não pode desativar a própria conta.',
  nao_encontrado: 'Usuário não encontrado.',
  senha_ja_definida: 'Esse usuário já definiu a senha, então não precisa de um novo link.',
};

// Dado mal preenchido é 400; conflito com outra conta ou regra é 409.
const MOTIVOS_DE_PREENCHIMENTO = ['email_invalido', 'texto_longo', 'perfil_invalido'];

function statusDaFalha(motivo) {
  return MOTIVOS_DE_PREENCHIMENTO.includes(motivo) ? 400 : 409;
}

function linkDeAtivacao(req, token) {
  return `${req.protocol}://${req.get('host')}/definir-senha/${token}`;
}

function calcularTotais(usuarios) {
  return {
    todos: usuarios.length,
    administradores: usuarios.filter((u) => u.perfil === 'administrador').length,
    almoxarifes: usuarios.filter((u) => u.perfil === 'almoxarife').length,
    trabalhadores: usuarios.filter((u) => u.perfil === 'trabalhador').length,
  };
}

async function renderLista(req, res, { status = 200, erro = null, sucesso = null, modalErro = null, modalDados = {} } = {}) {
  const usuarios = await usuarioService.listarTodos();

  res.status(status).render('usuarios/index', {
    paginaAtiva: 'usuarios',
    usuarios,
    situacaoLabel: SITUACAO_LABEL,
    perfis: PERFIS,
    erro,
    sucesso,
    modalErro,
    modalDados,
    totais: calcularTotais(usuarios),
  });
}

async function getUsuarios(req, res) {
  // Flash simples via sessão: sobrevive só ao próximo render e depois some.
  const sucesso = req.session.flashLinkAtivacao || null;
  delete req.session.flashLinkAtivacao;

  return renderLista(req, res, { erro: req.query.erro || null, sucesso });
}

async function postCriar(req, res) {
  const { nome, email, perfil } = req.body;
  const dados = { nome, email, perfil };

  if (estaEmBranco(nome) || estaEmBranco(email)) {
    return renderLista(req, res, { status: 400, modalErro: 'Preencha nome e e-mail.', modalDados: dados });
  }

  const resultado = await usuarioService.criar({ nome, email, perfil });

  if (!resultado.sucesso) {
    const erro = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível criar o usuário.';
    return renderLista(req, res, { status: statusDaFalha(resultado.motivo), modalErro: erro, modalDados: dados });
  }

  req.session.flashLinkAtivacao = {
    titulo: `Usuário "${resultado.usuario.nome}" criado.`,
    link: linkDeAtivacao(req, resultado.token),
  };
  res.redirect('/usuarios');
}

async function postNovoLink(req, res) {
  const resultado = await usuarioService.gerarNovoLink(Number(req.params.id));

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível gerar o link.';
    return res.redirect(`/usuarios?erro=${encodeURIComponent(mensagem)}`);
  }

  req.session.flashLinkAtivacao = {
    titulo: `Novo link de ativação de "${resultado.usuario.nome}". O anterior deixou de valer.`,
    link: linkDeAtivacao(req, resultado.token),
  };
  res.redirect('/usuarios');
}

async function getEditar(req, res) {
  const id = Number(req.params.id);
  const usuario = await usuarioService.buscarPorId(id);

  if (!usuario) {
    return renderizarErro(res, 404, 'Usuário não encontrado.');
  }

  res.render('usuarios/editar', { paginaAtiva: 'usuarios', perfis: PERFIS, erro: null, usuario });
}

async function postAtualizar(req, res) {
  const id = Number(req.params.id);
  const { nome, email, perfil } = req.body;

  if (estaEmBranco(nome) || estaEmBranco(email)) {
    return res.status(400).render('usuarios/editar', {
      paginaAtiva: 'usuarios',
      perfis: PERFIS,
      erro: 'Preencha nome e e-mail.',
      usuario: { id, nome, email, perfil },
    });
  }

  const resultado = await usuarioService.atualizar(id, { nome, email, perfil }, { usuarioLogadoId: req.session.usuario.id });

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível atualizar o usuário.';
    return res.status(statusDaFalha(resultado.motivo)).render('usuarios/editar', {
      paginaAtiva: 'usuarios',
      perfis: PERFIS,
      erro: mensagem,
      usuario: { id, nome, email, perfil },
    });
  }

  res.redirect('/usuarios');
}

async function postAlternarSituacao(req, res) {
  const id = Number(req.params.id);
  const ativo = req.body.ativo === 'true';

  const resultado = await usuarioService.alternarSituacao(id, ativo, { usuarioLogadoId: req.session.usuario.id });

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível atualizar a situação.';
    return res.redirect(`/usuarios?erro=${encodeURIComponent(mensagem)}`);
  }

  res.redirect('/usuarios');
}

module.exports = { getUsuarios, postCriar, getEditar, postAtualizar, postAlternarSituacao, postNovoLink };
