const STATUS_LABEL = {
  planejada: { texto: 'Planejada', classe: 'etiqueta-neutra', cor: 'var(--primary)' },
  andamento: { texto: 'Em andamento', classe: 'etiqueta-sucesso', cor: 'var(--success)' },
  atrasada: { texto: 'Atrasada', classe: 'etiqueta-erro', cor: 'var(--danger)' },
  // Neutro de propósito: obra concluída não pede atenção, e o verde fica só
  // para "em andamento" — antes as duas fatias do gráfico tinham a mesma cor.
  concluida: { texto: 'Concluída', classe: 'etiqueta-finalizada', cor: 'var(--text-muted)' },
};

const STATUS_ETAPA_LABEL = {
  pendente: 'Pendente',
  andamento: 'Em andamento',
  concluida: 'Concluída',
};

const FATOR_POR_STATUS_ETAPA = {
  concluida: 1,
  andamento: 0.5,
  pendente: 0,
};

// Progresso da obra = soma do peso (percentual) de cada etapa, contando só a
// fração correspondente ao andamento dela (concluída conta tudo, em
// andamento conta metade, pendente não conta nada). Arredonda e nunca passa
// de 100 — se a soma dos percentuais cadastrados passar de 100, quem
// cadastrou errou o peso, não é motivo pra barra vazar da tela.
function calcularProgresso(etapas) {
  const soma = etapas.reduce((total, etapa) => {
    const fator = FATOR_POR_STATUS_ETAPA[etapa.status] ?? 0;
    return total + Number(etapa.percentual || 0) * fator;
  }, 0);

  return Math.min(100, Math.round(soma));
}

// Status sugerido a partir da linha de etapas (sem olhar data nenhuma):
//   - planejada: nenhuma etapa cadastrada, ou nenhuma saiu do lugar ainda
//   - andamento: pelo menos uma etapa em andamento ou concluída, mas não todas
//   - concluida: todas as etapas estão concluídas
// "Atrasada" não dá pra derivar da lista de etapas: só é marcada à mão pelo
// administrador (ver obraService). Por isso, uma vez marcada, é preservada —
// avançar uma etapa não tira o atraso da obra. Ela só sai quando todas as
// etapas são concluídas ou quando o administrador troca o status.
function statusSugerido(etapas, statusAtual) {
  if (etapas.length > 0 && etapas.every((etapa) => etapa.status === 'concluida')) {
    return 'concluida';
  }

  if (statusAtual === 'atrasada') {
    return 'atrasada';
  }

  const algumaEmProgresso = etapas.some((etapa) => ['andamento', 'concluida'].includes(etapa.status));
  return algumaEmProgresso ? 'andamento' : 'planejada';
}

module.exports = { STATUS_LABEL, STATUS_ETAPA_LABEL, calcularProgresso, statusSugerido };
