// Filtra as linhas das listagens (Obras, Almoxarifado, Usuários) combinando a
// aba ativa com o texto da busca. Genérico — a view só declara os atributos:
//   [data-filtravel]           bloco que agrupa abas, busca e tabela
//   [data-filtro="valor"]      na aba; vazio = mostra todas as linhas
//   [data-busca]               no campo de busca
//   [data-grupo] [data-texto]  na linha: valor comparado com a aba e texto pesquisável
//   [data-sem-resultado]       aviso exibido quando nenhuma linha atende ao filtro
(function () {
  // Ignora maiúsculas e acentos: "fundacao" encontra "Fundação".
  function normalizar(texto) {
    return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  function iniciarFiltro(bloco) {
    var abas = bloco.querySelectorAll('[data-filtro]');
    var busca = bloco.querySelector('[data-busca]');
    var linhas = bloco.querySelectorAll('[data-grupo]');
    var aviso = bloco.querySelector('[data-sem-resultado]');
    var grupoAtivo = '';

    function aplicar() {
      var termo = normalizar(busca.value);
      var visiveis = 0;

      linhas.forEach(function (linha) {
        var noGrupo = !grupoAtivo || linha.getAttribute('data-grupo') === grupoAtivo;
        var visivel = noGrupo && normalizar(linha.getAttribute('data-texto')).includes(termo);
        linha.hidden = !visivel;
        if (visivel) visiveis += 1;
      });

      // Sem linha nenhuma a própria tela já avisa que a lista está vazia.
      if (aviso) aviso.hidden = linhas.length === 0 || visiveis > 0;
    }

    function ativarAba(aba) {
      grupoAtivo = aba.getAttribute('data-filtro');
      abas.forEach(function (outra) {
        var ativa = outra === aba;
        outra.classList.toggle('aba-ativa', ativa);
        outra.setAttribute('aria-selected', String(ativa));
      });
      aplicar();
    }

    abas.forEach(function (aba) {
      aba.addEventListener('click', function () {
        ativarAba(aba);
      });
    });
    busca.addEventListener('input', aplicar);

    // O navegador pode restaurar o texto da busca ao recarregar a página.
    aplicar();
  }

  document.querySelectorAll('[data-filtravel]').forEach(iniciarFiltro);
})();
