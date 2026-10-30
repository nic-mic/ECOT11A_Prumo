const fs = require('fs');
const path = require('path');
const multer = require('multer');

const DIR_AVATARES = path.join(__dirname, '..', '..', 'public', 'uploads', 'avatars');
fs.mkdirSync(DIR_AVATARES, { recursive: true });

const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp'];

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, DIR_AVATARES),
  filename: (req, file, callback) => {
    const extensao = path.extname(file.originalname).toLowerCase();
    callback(null, `usuario-${req.session.usuario.id}-${Date.now()}${extensao}`);
  },
});

const uploadAvatar = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!TIPOS_ACEITOS.includes(file.mimetype)) {
      return callback(new Error('Envie uma imagem JPG, PNG ou WEBP.'));
    }
    callback(null, true);
  },
});

// Envolve o multer.single pra transformar qualquer erro (tipo errado,
// arquivo grande demais) numa mensagem amigável via redirect, em vez de
// deixar o erro subir pro handler padrão do Express.
function uploadFoto(req, res, next) {
  uploadAvatar.single('foto')(req, res, (erro) => {
    if (erro) {
      const mensagem = erro.code === 'LIMIT_FILE_SIZE' ? 'A imagem deve ter até 2MB.' : erro.message;
      return res.redirect(`/perfil?erro=${encodeURIComponent(mensagem)}`);
    }
    next();
  });
}

module.exports = uploadFoto;
