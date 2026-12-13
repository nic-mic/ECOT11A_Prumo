const { LIMITES, MENSAGEM_TEXTO_LONGO, excedeLimite } = require('./limites');

// Regras de validação de nome/e-mail/senha compartilhadas entre o cadastro
// público (auth) e a definição de senha via link de ativação.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Só espaços conta como vazio: o `required` do HTML e um simples !valor não pegam.
function estaEmBranco(valor) {
  return String(valor ?? '').trim() === '';
}

// Forma única de gravar e comparar: Ana@Obra.com e ana@obra.com são a mesma conta.
function normalizarEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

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
  if (estaEmBranco(nome) || estaEmBranco(email)) {
    return 'Preencha todos os campos.';
  }

  if (!EMAIL_REGEX.test(email)) {
    return 'Informe um e-mail válido.';
  }

  if (excedeLimite({ nome, email }, LIMITES.usuario)) {
    return MENSAGEM_TEXTO_LONGO;
  }

  return validarSenha({ senha, confirmarSenha });
}

module.exports = { validarDadosDeConta, validarSenha, estaEmBranco, normalizarEmail, EMAIL_REGEX };
