// Tamanho máximo de cada texto, igual ao das colunas em db/schema.sql (um
// teste de integração compara os dois). Usado na validação e no maxlength
// dos formulários.
const LIMITES = {
  usuario: { nome: 120, email: 160 },
  obra: { nome: 160, endereco: 255, cidade: 100 },
  etapa: { nome: 160 },
  material: { codigo: 30, nome: 160, categoria: 60, unidade: 20 },
};

const MENSAGEM_TEXTO_LONGO = 'Um dos campos passou do tamanho permitido.';

function excedeLimite(dados, limites) {
  return Object.keys(limites).some((campo) => String(dados[campo] ?? '').length > limites[campo]);
}

module.exports = { LIMITES, MENSAGEM_TEXTO_LONGO, excedeLimite };
