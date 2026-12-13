const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { estaEmBranco } = require('../utils/texto');
const { validarSenha, normalizarEmail, EMAIL_REGEX } = require('../utils/validacaoUsuario');
const { LIMITES, excedeLimite } = require('../utils/limites');
const { PERFIS } = require('../utils/perfil');
const { dataValida } = require('../utils/data');

const HORAS_VALIDADE_TOKEN = 48;

function gerarTokenDeAtivacao() {
  return {
    token: crypto.randomBytes(32).toString('hex'),
    tokenExpira: new Date(Date.now() + HORAS_VALIDADE_TOKEN * 60 * 60 * 1000),
  };
}

class UsuarioService {
  constructor(usuarioRepository) {
    this.usuarioRepository = usuarioRepository;
  }

  async listarTodos() {
    return this.usuarioRepository.listarTodos();
  }

  async buscarPorId(id) {
    return this.usuarioRepository.buscarPorId(id);
  }

  // O administrador escolhe nome/e-mail/perfil, mas NÃO a senha — o usuário
  // define a própria senha pelo link de ativação retornado aqui.
  async criar({ nome, email: emailInformado, perfil }) {
    const email = normalizarEmail(emailInformado);
    const erro = this.validarDados({ nome, email, perfil });
    if (erro) {
      return { sucesso: false, motivo: erro };
    }

    const existente = await this.usuarioRepository.buscarPorEmail(email);

    if (existente) {
      return { sucesso: false, motivo: 'email_em_uso' };
    }

    const { token, tokenExpira } = gerarTokenDeAtivacao();
    const criado = await this.usuarioRepository.criarPendente({ nome, email, perfil, token, tokenExpira });

    if (!criado) {
      return { sucesso: false, motivo: 'email_em_uso' };
    }

    return { sucesso: true, usuario: { id: criado.id, nome, email, perfil }, token };
  }

  // Para quando o primeiro link se perdeu ou expirou. Substitui o token antigo,
  // então só o link mais recente vale. Conta que já tem senha não recebe link:
  // ele permitiria trocar a senha de outra pessoa.
  async gerarNovoLink(id) {
    const usuario = await this.usuarioRepository.buscarPorId(id);
    if (!usuario) {
      return { sucesso: false, motivo: 'nao_encontrado' };
    }

    const { token, tokenExpira } = gerarTokenDeAtivacao();
    const renovado = await this.usuarioRepository.renovarTokenDefinicaoSenha(id, { token, tokenExpira });
    if (!renovado) {
      return { sucesso: false, motivo: 'senha_ja_definida' };
    }

    return { sucesso: true, usuario, token };
  }

  // O link só serve para conta ativa e dentro do prazo — usado tanto para
  // exibir o formulário quanto para gravar a senha.
  async verificarToken(token) {
    const usuario = await this.usuarioRepository.buscarPorTokenDefinicaoSenha(token);

    if (!usuario) {
      return { sucesso: false, motivo: 'token_invalido' };
    }

    if (!usuario.ativo) {
      return { sucesso: false, motivo: 'inativo' };
    }

    if (usuario.token_definicao_senha_expira && new Date(usuario.token_definicao_senha_expira) < new Date()) {
      return { sucesso: false, motivo: 'token_expirado' };
    }

    return { sucesso: true, usuario };
  }

  // Passo em que o usuário convidado define a própria senha pelo link.
  async definirSenha(token, senha) {
    const verificacao = await this.verificarToken(token);
    if (!verificacao.sucesso) {
      return verificacao;
    }

    const { usuario } = verificacao;
    const senhaHash = await bcrypt.hash(senha, 10);
    await this.usuarioRepository.definirSenha(usuario.id, senhaHash);

    return {
      sucesso: true,
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil },
    };
  }

  // usuarioLogadoId: quem está fazendo a alteração — usado pra impedir que
  // o administrador rebaixe o próprio perfil e fique sem acesso ao painel.
  async atualizar(id, { nome, email: emailInformado, perfil }, { usuarioLogadoId }) {
    const email = normalizarEmail(emailInformado);
    const erro = this.validarDados({ nome, email, perfil });
    if (erro) {
      return { sucesso: false, motivo: erro };
    }

    if (id === usuarioLogadoId && perfil !== 'administrador') {
      return { sucesso: false, motivo: 'nao_pode_alterar_proprio_perfil' };
    }

    const usuarioComEmail = await this.usuarioRepository.buscarPorEmail(email);
    if (usuarioComEmail && usuarioComEmail.id !== id) {
      return { sucesso: false, motivo: 'email_em_uso' };
    }

    const atualizado = await this.usuarioRepository.atualizar(id, { nome, email, perfil });

    if (!atualizado) {
      return { sucesso: false, motivo: 'nao_encontrado' };
    }

    return { sucesso: true };
  }

  async alternarSituacao(id, ativo, { usuarioLogadoId }) {
    if (id === usuarioLogadoId && !ativo) {
      return { sucesso: false, motivo: 'nao_pode_desativar_a_si_mesmo' };
    }

    await this.usuarioRepository.atualizarSituacao(id, ativo);
    return { sucesso: true };
  }

  // Autoatualização pela tela de Perfil — sem campo perfil (papel), que só
  // um administrador muda.
  async atualizarDadosProprios(id, { nome, email: emailInformado, dataAdmissao }) {
    if (estaEmBranco(nome) || estaEmBranco(emailInformado)) {
      return { sucesso: false, motivo: 'campos_obrigatorios' };
    }

    const email = normalizarEmail(emailInformado);
    if (!EMAIL_REGEX.test(email)) {
      return { sucesso: false, motivo: 'email_invalido' };
    }

    if (excedeLimite({ nome, email }, LIMITES.usuario)) {
      return { sucesso: false, motivo: 'texto_longo' };
    }

    if (dataAdmissao && !dataValida(dataAdmissao)) {
      return { sucesso: false, motivo: 'data_invalida' };
    }

    const usuarioComEmail = await this.usuarioRepository.buscarPorEmail(email);
    if (usuarioComEmail && usuarioComEmail.id !== id) {
      return { sucesso: false, motivo: 'email_em_uso' };
    }

    await this.usuarioRepository.atualizarDadosProprios(id, { nome, email, dataAdmissao });
    return { sucesso: true };
  }

  async trocarSenha(id, { senhaAtual, novaSenha, confirmarSenha }) {
    const usuario = await this.usuarioRepository.buscarPorId(id);
    if (!usuario || !usuario.senha_hash) {
      return { sucesso: false, motivo: 'nao_encontrado' };
    }

    const senhaAtualCorreta = await bcrypt.compare(String(senhaAtual ?? ''), usuario.senha_hash);
    if (!senhaAtualCorreta) {
      return { sucesso: false, motivo: 'senha_atual_incorreta' };
    }

    const erroSenha = validarSenha({ senha: novaSenha, confirmarSenha });
    if (erroSenha) {
      return { sucesso: false, motivo: 'senha_invalida', mensagem: erroSenha };
    }

    const novaSenhaHash = await bcrypt.hash(novaSenha, 10);
    await this.usuarioRepository.definirSenha(id, novaSenhaHash);
    return { sucesso: true };
  }

  async atualizarFoto(id, fotoUrl) {
    await this.usuarioRepository.atualizarFoto(id, fotoUrl);
    return { sucesso: true };
  }

  // Dados que o administrador preenche, na criação e na edição.
  validarDados({ nome, email, perfil }) {
    if (!EMAIL_REGEX.test(email)) return 'email_invalido';
    if (excedeLimite({ nome, email }, LIMITES.usuario)) return 'texto_longo';
    if (!PERFIS.some(({ valor }) => valor === perfil)) return 'perfil_invalido';
    return null;
  }
}

module.exports = UsuarioService;
