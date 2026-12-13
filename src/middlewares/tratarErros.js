// Tratamento central de erros: toda falha vira uma página clara, em
// português, em vez de derrubar o servidor ou expor detalhes técnicos.

const PAGINA_POR_STATUS = {
  400: { titulo: 'Dados inválidos', mensagem: 'Algum dado enviado não é aceito pelo sistema. Volte, confira os campos e tente novamente.' },
  403: { titulo: 'Acesso não permitido', mensagem: 'Seu perfil não tem permissão para acessar esta página.' },
  404: { titulo: 'Página não encontrada', mensagem: 'O endereço acessado não existe ou foi removido.' },
  500: {
    titulo: 'Algo deu errado',
    mensagem: 'Não foi possível concluir a operação agora. Tente novamente em alguns instantes.',
  },
};

function renderizarErro(res, status, mensagem) {
  const pagina = PAGINA_POR_STATUS[status] || PAGINA_POR_STATUS[500];

  res.status(status).render('erro', {
    status,
    titulo: pagina.titulo,
    mensagem: mensagem || pagina.mensagem,
    // Explícito: o erro pode acontecer antes do middleware que preenche res.locals.
    usuarioAtual: res.locals.usuarioAtual || null,
  });
}

// Express 4 não captura rejeições de handlers async: sem este embrulho, um
// erro do banco viraria unhandledRejection e o Node encerraria o processo.
function capturarErrosAsync(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function rotaNaoEncontrada(req, res) {
  renderizarErro(res, 404);
}

// Classes de erro do Postgres causadas pelo dado enviado: 22 (valor inválido
// ou grande demais) e 23 (restrição violada). Última barreira — o esperado é
// a service recusar antes, com uma mensagem específica.
function ehDadoInvalido(erro) {
  return /^2[23]/.test(erro.code || '');
}

function tratarErros(erro, req, res, next) {
  console.error(`[erro] ${req.method} ${req.originalUrl}:`, erro);

  if (res.headersSent) {
    return next(erro);
  }

  renderizarErro(res, ehDadoInvalido(erro) ? 400 : 500);
}

module.exports = { renderizarErro, capturarErrosAsync, rotaNaoEncontrada, tratarErros };
