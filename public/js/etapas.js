// Troca de status de uma etapa já salva direto ao escolher no <select>,
// sem precisar de um botão "salvar" separado.
(function () {
  document.querySelectorAll('[data-auto-submit]').forEach(function (campo) {
    campo.addEventListener('change', function () {
      campo.form.submit();
    });
  });
})();
