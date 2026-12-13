// Descobre o formato pelos primeiros bytes do arquivo (assinatura). O nome e
// o tipo informados no envio não servem para isso: quem envia pode forjá-los.
const ASSINATURA_JPG = Buffer.from([0xff, 0xd8, 0xff]);
const ASSINATURA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function comecaCom(conteudo, assinatura) {
  return conteudo.subarray(0, assinatura.length).equals(assinatura);
}

// WEBP: "RIFF", 4 bytes de tamanho e "WEBP" (só "RIFF" também pode ser áudio/vídeo).
function ehWebp(conteudo) {
  return conteudo.toString('latin1', 0, 4) === 'RIFF' && conteudo.toString('latin1', 8, 12) === 'WEBP';
}

// Extensão correspondente ao formato real, ou null se não for imagem aceita.
function extensaoDaImagem(conteudo) {
  if (comecaCom(conteudo, ASSINATURA_JPG)) return '.jpg';
  if (comecaCom(conteudo, ASSINATURA_PNG)) return '.png';
  if (ehWebp(conteudo)) return '.webp';
  return null;
}

module.exports = { extensaoDaImagem };
