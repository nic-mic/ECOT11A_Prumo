const bcrypt = require('bcryptjs');

const MAX_TENTATIVAS = 5;
const BLOQUEIO_MINUTOS = 15;

class AuthService {
  constructor(usuarioRepository) {
    this.usuarioRepository = usuarioRepository;
  }

  async autenticar(email, senha) {
    const usuario = await this.usuarioRepository.buscarPorEmail(email);

    if (!usuario) {
      return { sucesso: false, motivo: 'credenciais_invalidas' };
    }

    if (usuario.bloqueado_until && new Date(usuario.bloqueado_until) > new Date()) {
      return { sucesso: false, motivo: 'bloqueado', bloqueadoUntil: usuario.bloqueado_until };
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha_hash);

    if (!senhaValida) {
      const tentativas = usuario.tentativas_falhas + 1;

      if (tentativas >= MAX_TENTATIVAS) {
        const bloqueadoUntil = new Date(Date.now() + BLOQUEIO_MINUTOS * 60 * 1000);
        await this.usuarioRepository.registrarTentativaFalha(usuario.id, tentativas, bloqueadoUntil);
        return { sucesso: false, motivo: 'bloqueado', bloqueadoUntil };
      }

      await this.usuarioRepository.registrarTentativaFalha(usuario.id, tentativas, null);
      return { sucesso: false, motivo: 'credenciais_invalidas' };
    }

    await this.usuarioRepository.resetarTentativas(usuario.id);

    return {
      sucesso: true,
      usuario: {
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil,
      },
    };
  }

  async hashSenha(senha) {
    return bcrypt.hash(senha, 10);
  }
}

module.exports = AuthService;
