// Upload da foto de perfil (multer): grava o arquivo, atualiza o usuário,
// apaga a foto anterior e recusa tipo/tamanho inválidos. Os arquivos criados
// aqui vão para a pasta temporária definida em setup/ambiente.js.
const fs = require('fs');
const { PASTA_AVATARES, caminhoDoAvatar } = require('../../src/utils/armazenamentoAvatares');
const { limparBanco, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);
const DOIS_MB_E_UM_POUCO = Buffer.alloc(2 * 1024 * 1024 + 10);

let agente;
let usuario;

async function fotoAtual() {
  const { foto_url: fotoUrl } = await buscarUm('SELECT foto_url FROM usuarios WHERE id = $1', [usuario.id]);
  return fotoUrl;
}

function enviarFoto(conteudo, nomeArquivo, tipo) {
  return agente.post('/perfil/foto').attach('foto', conteudo, { filename: nomeArquivo, contentType: tipo });
}

function mensagem(resposta, parametro) {
  return new URL(resposta.headers.location, 'http://localhost').searchParams.get(parametro);
}

beforeEach(async () => {
  await limparBanco();
  ({ agente, usuario } = await entrarComo('trabalhador'));
});

afterAll(async () => {
  fs.rmSync(PASTA_AVATARES, { recursive: true, force: true });
  await encerrarBanco();
});

describe('Foto de perfil', () => {
  test('envia PNG: grava o arquivo e associa ao usuário', async () => {
    const resposta = await enviarFoto(PNG_1X1, 'eu.png', 'image/png');

    expect(mensagem(resposta, 'sucesso')).toBe('Foto atualizada.');
    const fotoUrl = await fotoAtual();
    expect(fotoUrl).toMatch(new RegExp(`^/uploads/avatars/usuario-${usuario.id}-\\d+\\.png$`));
    expect(fs.existsSync(caminhoDoAvatar(fotoUrl))).toBe(true);

    const perfil = await agente.get('/perfil');
    expect(perfil.text).toContain(fotoUrl);
    const imagem = await agente.get(fotoUrl);
    expect(imagem.status).toBe(200);
    expect(imagem.headers['content-type']).toBe('image/png');
  });

  test('trocar a foto apaga o arquivo da foto anterior', async () => {
    await enviarFoto(PNG_1X1, 'primeira.png', 'image/png');
    const primeira = await fotoAtual();
    await new Promise((resolver) => setTimeout(resolver, 5)); // nome do arquivo leva o timestamp

    await enviarFoto(PNG_1X1, 'segunda.png', 'image/png');
    const segunda = await fotoAtual();

    expect(segunda).not.toBe(primeira);
    expect(fs.existsSync(caminhoDoAvatar(segunda))).toBe(true);
    await new Promise((resolver) => setTimeout(resolver, 50)); // a remoção é assíncrona (best-effort)
    expect(fs.existsSync(caminhoDoAvatar(primeira))).toBe(false);
  });

  test('recusa arquivo que não é imagem', async () => {
    const resposta = await enviarFoto(Buffer.from('não sou imagem'), 'virus.exe', 'application/octet-stream');

    expect(mensagem(resposta, 'erro')).toBe('Envie uma imagem JPG, PNG ou WEBP.');
    expect(await fotoAtual()).toBeNull();
  });

  // O tipo e o nome vêm de quem envia e podem mentir: vale o conteúdo.
  test.each([
    ['pagina.html', 'text/html'],
    ['pagina.html', 'image/png'],
    ['pagina.png', 'image/png'],
    ['pagina.svg', 'image/jpeg'],
  ])('recusa HTML enviado como %s (%s) e não grava nada em disco', async (nomeArquivo, tipo) => {
    const arquivosAntes = fs.readdirSync(PASTA_AVATARES);

    const resposta = await enviarFoto(Buffer.from('<script>alert(1)</script>'), nomeArquivo, tipo);

    expect(mensagem(resposta, 'erro')).toBe('Envie uma imagem JPG, PNG ou WEBP.');
    expect(await fotoAtual()).toBeNull();
    expect(fs.readdirSync(PASTA_AVATARES)).toEqual(arquivosAntes);
  });

  test('imagem verdadeira com nome .html é salva e servida como imagem', async () => {
    await enviarFoto(PNG_1X1, 'foto.html', 'image/png');

    const fotoUrl = await fotoAtual();
    expect(fotoUrl).toMatch(/\.png$/);
    const imagem = await agente.get(fotoUrl);
    expect(imagem.headers['content-type']).toBe('image/png');
    expect(imagem.headers['x-content-type-options']).toBe('nosniff');
  });

  test('recusa imagem acima de 2MB', async () => {
    const resposta = await enviarFoto(DOIS_MB_E_UM_POUCO, 'grande.jpg', 'image/jpeg');

    expect(mensagem(resposta, 'erro')).toBe('A imagem deve ter até 2MB.');
    expect(await fotoAtual()).toBeNull();
  });

  test('envio sem arquivo pede para selecionar uma imagem', async () => {
    const resposta = await agente.post('/perfil/foto').field('nada', '1');

    expect(mensagem(resposta, 'erro')).toBe('Selecione uma imagem.');
  });
});
