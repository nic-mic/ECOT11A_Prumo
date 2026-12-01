// Onde ficam as fotos de perfil enviadas pelos usuários. A pasta é
// configurável (PASTA_AVATARES) porque o disco da aplicação pode ser
// efêmero (ex: Render apaga a cada deploy — lá aponta-se para um disco
// persistente) e porque os testes usam uma pasta temporária própria.
// O endereço público (/uploads/avatars/...) é o mesmo em qualquer caso.
const fs = require('fs');
const path = require('path');

const PASTA_AVATARES = process.env.PASTA_AVATARES || path.join(__dirname, '..', '..', 'public', 'uploads', 'avatars');
const URL_AVATARES = '/uploads/avatars';

fs.mkdirSync(PASTA_AVATARES, { recursive: true });

function urlDoAvatar(nomeArquivo) {
  return `${URL_AVATARES}/${nomeArquivo}`;
}

// Converte a URL gravada no banco no caminho do arquivo em disco. Usa só o
// nome do arquivo (basename), então uma URL adulterada não sai da pasta.
function caminhoDoAvatar(fotoUrl) {
  return path.join(PASTA_AVATARES, path.basename(fotoUrl));
}

module.exports = { PASTA_AVATARES, URL_AVATARES, urlDoAvatar, caminhoDoAvatar };
