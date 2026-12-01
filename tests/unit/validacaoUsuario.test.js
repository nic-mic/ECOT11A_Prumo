const { validarSenha, validarDadosDeConta, EMAIL_REGEX } = require('../../src/utils/validacaoUsuario');

const CONTA_VALIDA = { nome: 'Maria', email: 'maria@obra.com', senha: 'senha-forte', confirmarSenha: 'senha-forte' };

describe('validarSenha', () => {
  test('aceita senha com 8 caracteres ou mais e confirmação igual', () => {
    expect(validarSenha({ senha: '12345678', confirmarSenha: '12345678' })).toBeNull();
  });

  test.each([
    [{ senha: '', confirmarSenha: 'abcdefgh' }],
    [{ senha: 'abcdefgh', confirmarSenha: '' }],
    [{ senha: undefined, confirmarSenha: undefined }],
  ])('exige senha e confirmação preenchidas (%o)', (dados) => {
    expect(validarSenha(dados)).toBe('Preencha a senha e a confirmação.');
  });

  test('recusa confirmação diferente da senha', () => {
    expect(validarSenha({ senha: 'abcdefgh', confirmarSenha: 'abcdefgX' })).toBe('As senhas não coincidem.');
  });

  test('recusa senha com menos de 8 caracteres (limite: 7)', () => {
    expect(validarSenha({ senha: '1234567', confirmarSenha: '1234567' })).toBe('A senha deve ter pelo menos 8 caracteres.');
  });

  test('confere a diferença entre as senhas antes do tamanho', () => {
    expect(validarSenha({ senha: 'abc', confirmarSenha: 'xyz' })).toBe('As senhas não coincidem.');
  });
});

describe('validarDadosDeConta', () => {
  test('aceita uma conta completa e válida', () => {
    expect(validarDadosDeConta(CONTA_VALIDA)).toBeNull();
  });

  test.each(['nome', 'email'])('exige o campo %s', (campo) => {
    expect(validarDadosDeConta({ ...CONTA_VALIDA, [campo]: '' })).toBe('Preencha todos os campos.');
  });

  test('recusa e-mail mal formado', () => {
    expect(validarDadosDeConta({ ...CONTA_VALIDA, email: 'maria.obra.com' })).toBe('Informe um e-mail válido.');
  });

  test('repassa o erro da validação de senha', () => {
    expect(validarDadosDeConta({ ...CONTA_VALIDA, confirmarSenha: 'outra-senha' })).toBe('As senhas não coincidem.');
  });
});

describe('EMAIL_REGEX', () => {
  test.each(['a@b.co', 'joao.silva@empresa.com.br', 'ana+obra@prumo.local'])('aceita %s', (email) => {
    expect(EMAIL_REGEX.test(email)).toBe(true);
  });

  test.each(['sem-arroba.com', 'a@b', '@prumo.com', 'joao @obra.com', 'joao@obra .com'])('recusa %s', (email) => {
    expect(EMAIL_REGEX.test(email)).toBe(false);
  });
});
