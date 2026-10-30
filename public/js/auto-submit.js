// Envia o form sozinho ao mudar o campo (select de status/responsável numa
// linha de tabela, input de arquivo de foto), sem precisar de um botão
// "salvar" separado.
(function () {
  document.querySelectorAll('[data-auto-submit]').forEach(function (campo) {
    campo.addEventListener('change', function () {
      campo.form.submit();
    });
  });
})();
