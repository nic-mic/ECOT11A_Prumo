const fs = require('fs');
const path = require('path');

const usuarioRepository = require('../repositories/usuarioRepository');
const UsuarioService = require('../services/usuarioService');

const usuarioService = new UsuarioService(usuarioRepository);

const MENSAGEM_POR_MOTIVO = {
  campos_obrigatorios: 'Preencha nome e e-mail.',
  email_invalido: 'Informe um e-mail válido.',
  email_em_uso: 'Esse e-mail já está em uso por outra conta.',
  senha_atual_incorreta: 'Senha atual incorreta.',
  nao_encontrado: 'Usuário não encontrado.',
};

async function getPerfil(req, res) {
  const usuario = await usuarioRepository.buscarPorId(req.session.usuario.id);

  res.render('perfil/index', {
    paginaAtiva: 'perfil',
    usuario,
    erro: req.query.erro || null,
    erroSenha: req.query.erroSenha || null,
    sucesso: req.query.sucesso || null,
  });
}

async function postAtualizarDados(req, res) {
  const { nome, email, dataAdmissao } = req.body;

  const resultado = await usuarioService.atualizarDadosProprios(req.session.usuario.id, { nome, email, dataAdmissao });

  if (!resultado.sucesso) {
    const mensagem = MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível salvar as alterações.';
    return res.redirect(`/perfil?erro=${encodeURIComponent(mensagem)}`);
  }

  // Mantém a sessão coerente com o que a sidebar mostra, sem precisar de novo login.
  req.session.usuario.nome = nome;
  req.session.usuario.email = email;
  res.redirect(`/perfil?sucesso=${encodeURIComponent('Dados atualizados.')}`);
}

async function postTrocarSenha(req, res) {
  const { senhaAtual, novaSenha, confirmarSenha } = req.body;

  const resultado = await usuarioService.trocarSenha(req.session.usuario.id, { senhaAtual, novaSenha, confirmarSenha });

  if (!resultado.sucesso) {
    const mensagem = resultado.mensagem || MENSAGEM_POR_MOTIVO[resultado.motivo] || 'Não foi possível trocar a senha.';
    return res.redirect(`/perfil?erroSenha=${encodeURIComponent(mensagem)}`);
  }

  res.redirect(`/perfil?sucesso=${encodeURIComponent('Senha atualizada.')}`);
}

async function postFoto(req, res) {
  if (!req.file) {
    return res.redirect(`/perfil?erro=${encodeURIComponent('Selecione uma imagem.')}`);
  }

  const usuarioAtual = await usuarioRepository.buscarPorId(req.session.usuario.id);
  const fotoUrl = `/uploads/avatars/${req.file.filename}`;

  await usuarioService.atualizarFoto(req.session.usuario.id, fotoUrl);
  req.session.usuario.fotoUrl = fotoUrl;

  // Remove a foto antiga pra não acumular arquivo órfão — best-effort, uma
  // falha aqui não deve impedir a troca (ex: arquivo já não existe mais).
  if (usuarioAtual.foto_url) {
    const caminhoAntigo = path.join(__dirname, '..', '..', 'public', usuarioAtual.foto_url);
    fs.unlink(caminhoAntigo, () => {});
  }

  res.redirect(`/perfil?sucesso=${encodeURIComponent('Foto atualizada.')}`);
}

module.exports = { getPerfil, postAtualizarDados, postTrocarSenha, postFoto };
