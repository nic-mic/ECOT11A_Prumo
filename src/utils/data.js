// Formata uma data 'YYYY-MM-DD' (como vem do Postgres, ver db/pool.js) pra
// 'DD/MM/AAAA' por manipulação de texto — de propósito sem usar Date, pra
// não reintroduzir dependência de fuso horário na exibição.
function formatarDataBR(dataISO) {
  if (!dataISO) return null;
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}

module.exports = { formatarDataBR };
