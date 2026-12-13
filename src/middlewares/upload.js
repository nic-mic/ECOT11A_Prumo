const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { PASTA_AVATARES } = require('../utils/armazenamentoAvatares');
const { extensaoDaImagem } = require('../utils/tipoImagem');

const MENSAGEM_TIPO_INVALIDO = 'Envie uma imagem JPG, PNG ou WEBP.';

// Em memória (no máximo 2MB) para conferir o conteúdo antes de gravar: nada
// que não seja imagem chega à pasta pública.
const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

function voltarComErro(res, mensagem) {
  return res.redirect(`/perfil?erro=${encodeURIComponent(mensagem)}`);
}

// A extensão vem do conteúdo, nunca do nome enviado — é ela que define como o
// navegador vai tratar o arquivo (um .html seria aberto como página do site).
async function gravarAvatar(arquivo, usuarioId) {
  const extensao = extensaoDaImagem(arquivo.buffer);
  if (!extensao) return null;

  const nomeArquivo = `usuario-${usuarioId}-${Date.now()}${extensao}`;
  await fs.promises.writeFile(path.join(PASTA_AVATARES, nomeArquivo), arquivo.buffer);
  return nomeArquivo;
}

// Envolve o multer.single pra transformar qualquer erro (tipo errado,
// arquivo grande demais) numa mensagem amigável via redirect, em vez de
// deixar o erro subir pro handler padrão do Express.
function uploadFoto(req, res, next) {
  uploadAvatar.single('foto')(req, res, async (erro) => {
    if (erro) {
      return voltarComErro(res, erro.code === 'LIMIT_FILE_SIZE' ? 'A imagem deve ter até 2MB.' : erro.message);
    }
    if (!req.file) return next();

    try {
      const nomeArquivo = await gravarAvatar(req.file, req.session.usuario.id);
      if (!nomeArquivo) return voltarComErro(res, MENSAGEM_TIPO_INVALIDO);

      req.file.filename = nomeArquivo;
      next();
    } catch (falhaAoGravar) {
      next(falhaAoGravar);
    }
  });
}

module.exports = uploadFoto;
