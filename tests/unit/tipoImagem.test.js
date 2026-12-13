const { extensaoDaImagem } = require('../../src/utils/tipoImagem');

describe('extensaoDaImagem', () => {
  test.each([
    ['JPG', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]), '.jpg'],
    ['PNG', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]), '.png'],
    ['WEBP', Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1'), '.webp'],
  ])('reconhece %s pelo conteúdo', (_, conteudo, extensao) => {
    expect(extensaoDaImagem(conteudo)).toBe(extensao);
  });

  test.each([
    ['HTML', Buffer.from('<!DOCTYPE html><script></script>')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['RIFF que não é WEBP (áudio WAV)', Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'latin1')],
    ['arquivo vazio', Buffer.alloc(0)],
  ])('recusa %s', (_, conteudo) => {
    expect(extensaoDaImagem(conteudo)).toBeNull();
  });
});
