(function () {
  var abas = document.querySelectorAll('.aba');
  var paineis = document.querySelectorAll('.painel-aba');

  abas.forEach(function (aba) {
    aba.addEventListener('click', function () {
      var alvo = aba.getAttribute('data-aba');

      abas.forEach(function (outraAba) {
        var ativa = outraAba === aba;
        outraAba.classList.toggle('aba-ativa', ativa);
        outraAba.setAttribute('aria-selected', String(ativa));
      });

      paineis.forEach(function (painel) {
        painel.hidden = painel.getAttribute('data-painel') !== alvo;
      });
    });
  });
})();
