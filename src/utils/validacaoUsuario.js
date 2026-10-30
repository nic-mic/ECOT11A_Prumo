// Regras de validação de nome/e-mail/senha compartilhadas entre o cadastro
// público (auth) e a definição de senha via link de ativação.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarSenha({ senha, confirmarSenha }) {
  if (!senha || !confirmarSenha) {
    return 'Preencha a senha e a confirmação.';
  }

  if (senha !== confirmarSenha) {
    return 'As senhas não coincidem.';
  }

  if (senha.length < 8) {
    return 'A senha deve ter pelo menos 8 caracteres.';
  }

  return null;
}

function validarDadosDeConta({ nome, email, senha, confirmarSenha }) {
  if (!nome || !email) {
    return 'Preencha todos os campos.';
  }

  if (!EMAIL_REGEX.test(email)) {
    return 'Informe um e-mail válido.';
  }

  return validarSenha({ senha, confirmarSenha });
}

module.exports = { validarDadosDeConta, validarSenha, EMAIL_REGEX };
