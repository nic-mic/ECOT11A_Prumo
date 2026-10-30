const STATUS_LABEL = {
  ok: { texto: 'Ok', classe: 'etiqueta-sucesso' },
  'estoque-baixo': { texto: 'Estoque baixo', classe: 'etiqueta-atencao' },
  'sem-estoque': { texto: 'Sem estoque', classe: 'etiqueta-erro' },
};

function statusMaterial(material) {
  if (material.quantidade <= 0) return 'sem-estoque';
  if (material.quantidade < material.quantidade_minima) return 'estoque-baixo';
  return 'ok';
}

module.exports = { STATUS_LABEL, statusMaterial };
