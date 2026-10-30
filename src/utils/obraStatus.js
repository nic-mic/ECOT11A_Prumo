const STATUS_LABEL = {
  planejada: { texto: 'Planejada', classe: 'etiqueta-neutra', cor: 'var(--primary)' },
  andamento: { texto: 'Em dia', classe: 'etiqueta-sucesso', cor: 'var(--success)' },
  atencao: { texto: 'Atenção', classe: 'etiqueta-atencao', cor: 'var(--warning)' },
  atrasada: { texto: 'Atrasada', classe: 'etiqueta-erro', cor: 'var(--danger)' },
};

module.exports = { STATUS_LABEL };
