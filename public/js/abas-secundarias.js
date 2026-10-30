// Alterna a aba ativa visualmente nas telas internas (Obras, Almoxarifado,
// Usuários). Ainda não filtra as linhas da tabela — isso entra quando essas
// telas pararem de usar dados mocados.
(function () {
  document.querySelectorAll('.abas').forEach(function (grupo) {
    var botoes = grupo.querySelectorAll('.aba');

    botoes.forEach(function (botao) {
      botao.addEventListener('click', function () {
        botoes.forEach(function (outro) {
          var ativo = outro === botao;
          outro.classList.toggle('aba-ativa', ativo);
          outro.setAttribute('aria-selected', String(ativo));
        });
      });
    });
  });
})();
