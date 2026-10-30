// Abre/fecha <dialog> via atributos data-*, e copia texto de um campo pro
// clipboard. Genérico — qualquer tela pode usar sem JS novo.
(function () {
  document.querySelectorAll('[data-abre-modal]').forEach(function (botao) {
    botao.addEventListener('click', function () {
      var alvo = document.getElementById(botao.getAttribute('data-abre-modal'));
      if (alvo && typeof alvo.showModal === 'function') {
        alvo.showModal();
      }
    });
  });

  document.querySelectorAll('[data-fecha-modal]').forEach(function (botao) {
    botao.addEventListener('click', function () {
      var dialogo = botao.closest('dialog');
      if (dialogo) dialogo.close();
    });
  });

  document.querySelectorAll('[data-copiar]').forEach(function (botao) {
    botao.addEventListener('click', function () {
      var campo = document.getElementById(botao.getAttribute('data-copiar'));
      if (!campo) return;

      var textoOriginal = botao.textContent;
      var avisarCopiado = function () {
        botao.textContent = 'Copiado!';
        setTimeout(function () {
          botao.textContent = textoOriginal;
        }, 1500);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(campo.value).then(avisarCopiado).catch(function () {
          campo.select();
        });
      } else {
        campo.select();
        document.execCommand('copy');
        avisarCopiado();
      }
    });
  });
})();
