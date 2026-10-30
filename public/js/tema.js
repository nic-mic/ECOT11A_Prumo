// Troca o tema (claro/escuro) e lembra a escolha no navegador. O head.ejs já
// aplica essa mesma chave antes da página desenhar (evita flash, e cai no
// tema do sistema só na primeiríssima visita, antes de qualquer escolha);
// aqui só reage ao clique e troca na hora, sem precisar recarregar.
(function () {
  var CHAVE = 'prumo-theme';

  function aplicar(tema) {
    try {
      localStorage.setItem(CHAVE, tema);
    } catch (erro) {
      // localStorage indisponível (ex: navegação privada) — tema só não persiste.
    }
    document.documentElement.setAttribute('data-theme', tema);
  }

  var botoes = document.querySelectorAll('[data-tema-opcao]');
  var ativo = document.documentElement.getAttribute('data-theme');

  botoes.forEach(function (botao) {
    botao.classList.toggle('opcao-tema-ativa', botao.getAttribute('data-tema-opcao') === ativo);

    botao.addEventListener('click', function () {
      var tema = botao.getAttribute('data-tema-opcao');
      aplicar(tema);
      botoes.forEach(function (outro) {
        outro.classList.toggle('opcao-tema-ativa', outro === botao);
      });
    });
  });
})();
