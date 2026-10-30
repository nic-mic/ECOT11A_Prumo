// Monta os dados (path SVG, percentual) de um gráfico de pizza a partir de
// uma lista de itens com `quantidade`. Fica fora da view de propósito —
// EJS não deveria carregar trigonometria.
function construirFatiasPizza(itens, { cx = 60, cy = 60, raio = 60 } = {}) {
  const total = itens.reduce((soma, item) => soma + item.quantidade, 0);
  if (total === 0) return [];

  let anguloAtual = -Math.PI / 2; // começa no topo (12h), sentido horário

  return itens
    .filter((item) => item.quantidade > 0)
    .map((item) => {
      const fracao = item.quantidade / total;
      const inicio = anguloAtual;
      let fim = inicio + fracao * Math.PI * 2;

      // Fatia única = círculo inteiro: evita o ponto inicial == ponto final
      // (que faz o arco SVG desaparecer).
      const anguloParaArco = fracao >= 0.9995 ? inicio + Math.PI * 2 - 0.001 : fim;
      anguloAtual = fim;

      const x1 = cx + raio * Math.cos(inicio);
      const y1 = cy + raio * Math.sin(inicio);
      const x2 = cx + raio * Math.cos(anguloParaArco);
      const y2 = cy + raio * Math.sin(anguloParaArco);
      const arcoGrande = anguloParaArco - inicio > Math.PI ? 1 : 0;

      return {
        ...item,
        percentual: Math.round(fracao * 100),
        path: `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${raio} ${raio} 0 ${arcoGrande} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`,
      };
    });
}

module.exports = { construirFatiasPizza };
