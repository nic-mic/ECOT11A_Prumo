const bcrypt = require('bcryptjs');
const { dadosDeSessao } = require('../utils/sessao');
const { normalizarEmail } = require('../utils/validacaoUsuario');

const MAX_TENTATIVAS = 5;
const BLOQUEIO_MINUTOS = 15;

class AuthService {
  constructor(usuarioRepository) {
    this.usuarioRepository = usuarioRepository;
  }

  async autenticar(email, senha) {
    // Grafia mantida de propósito: o repositório já ignora maiúsculas e usa a
    // forma digitada para desempatar contas antigas parecidas.
    const usuario = await this.usuarioRepository.buscarPorEmail(String(email ?? '').trim());

    if (!usuario) {
      return { sucesso: false, motivo: 'credenciais_invalidas' };
    }

    if (!usuario.ativo) {
      return { sucesso: false, motivo: 'inativo' };
    }

    // Conta criada pelo administrador: ele não define senha, quem define é
    // o próprio usuário pelo link de ativação — até lá não há o que comparar.
    if (!usuario.senha_hash) {
      return { sucesso: false, motivo: 'senha_nao_definida' };
    }

    if (usuario.bloqueado_until && new Date(usuario.bloqueado_until) > new Date()) {
      return { sucesso: false, motivo: 'bloqueado', bloqueadoUntil: usuario.bloqueado_until };
    }

    const senhaValida = await bcrypt.compare(String(senha ?? ''), usuario.senha_hash);

    if (!senhaValida) {
      // Chegar aqui com bloqueado_until preenchido é ter um bloqueio já
      // vencido: a contagem recomeça, senão um único erro bloquearia de novo.
      const falhasAnteriores = usuario.bloqueado_until ? 0 : usuario.tentativas_falhas;
      const tentativas = falhasAnteriores + 1;

      if (tentativas >= MAX_TENTATIVAS) {
        const bloqueadoUntil = new Date(Date.now() + BLOQUEIO_MINUTOS * 60 * 1000);
        await this.usuarioRepository.registrarTentativaFalha(usuario.id, tentativas, bloqueadoUntil);
        return { sucesso: false, motivo: 'bloqueado', bloqueadoUntil };
      }

      await this.usuarioRepository.registrarTentativaFalha(usuario.id, tentativas, null);
      return { sucesso: false, motivo: 'credenciais_invalidas' };
    }

    await this.usuarioRepository.registrarLoginBemSucedido(usuario.id);

    return {
      sucesso: true,
      usuario: dadosDeSessao(usuario),
    };
  }

  async hashSenha(senha) {
    return bcrypt.hash(senha, 10);
  }

  // Cadastro público: sempre entra como "trabalhador" (menor privilégio).
  // Administrador e almoxarife só são atribuídos depois, pelo painel de usuários.
  async registrar({ nome, email: emailInformado, senha }) {
    const email = normalizarEmail(emailInformado);
    const existente = await this.usuarioRepository.buscarPorEmail(email);

    if (existente) {
      return { sucesso: false, motivo: 'email_em_uso' };
    }

    const senhaHash = await this.hashSenha(senha);
    const perfil = 'trabalhador';
    const criado = await this.usuarioRepository.criar({ nome, email, senhaHash, perfil });

    if (!criado) {
      return { sucesso: false, motivo: 'email_em_uso' };
    }

    return {
      sucesso: true,
      usuario: { id: criado.id, nome, email, perfil },
    };
  }
}

// Expostos para as mensagens da tela de login citarem os mesmos valores.
AuthService.MAX_TENTATIVAS = MAX_TENTATIVAS;
AuthService.BLOQUEIO_MINUTOS = BLOQUEIO_MINUTOS;

module.exports = AuthService;
