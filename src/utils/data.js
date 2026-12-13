// Fuso de exibição do sistema: as obras são no Brasil, mas o servidor (Docker,
// Render) roda em UTC — sem fixar o fuso, os horários sairiam 3h adiantados.
const FUSO_EXIBICAO = 'America/Sao_Paulo';

// Formata uma data 'YYYY-MM-DD' (como vem do Postgres, ver db/pool.js) pra
// 'DD/MM/AAAA' por manipulação de texto — de propósito sem usar Date, pra
// não reintroduzir dependência de fuso horário na exibição.
function formatarDataBR(dataISO) {
  if (!dataISO) return null;
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}

// Formata um instante (coluna TIMESTAMPTZ, que o pg devolve como Date) em
// 'DD/MM/AAAA, HH:MM' no horário de Brasília, independente do fuso do servidor.
function formatarDataHoraBR(instante) {
  if (!instante) return null;
  return new Date(instante).toLocaleString('pt-BR', {
    timeZone: FUSO_EXIBICAO,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// 'HH:MM' no horário de Brasília — ex.: até quando o login está bloqueado.
function formatarHoraBR(instante) {
  if (!instante) return null;
  return new Date(instante).toLocaleTimeString('pt-BR', {
    timeZone: FUSO_EXIBICAO,
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Confere se o texto é uma data real em 'YYYY-MM-DD' (formato do <input
// type="date">): 30 de fevereiro tem o formato certo, mas não existe.
function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(texto);
}

module.exports = { dataValida, formatarDataBR, formatarDataHoraBR, formatarHoraBR };
