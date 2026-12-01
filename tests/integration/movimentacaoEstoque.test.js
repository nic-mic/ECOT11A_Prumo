// Garantias de consistência do estoque que só aparecem com o banco real:
// transação (estoque nunca muda sem histórico) e a condição no UPDATE que
// impede estoque negativo mesmo quando a checagem da service ficou
// desatualizada (caso de duas saídas simultâneas).
const pool = require('../../src/db/pool');
const movimentacaoRepository = require('../../src/repositories/movimentacaoRepository');
const { limparBanco, criarUsuario, criarObra, criarMaterial, buscarUm, encerrarBanco } = require('./helpers/banco');

const USUARIO_INEXISTENTE = 999999;

function quantidadeEmEstoque(materialId) {
  return buscarUm('SELECT quantidade FROM materiais WHERE id = $1', [materialId]).then((m) => m.quantidade);
}

function totalDeMovimentacoes() {
  return buscarUm('SELECT COUNT(*)::int AS n FROM movimentacoes_estoque').then((r) => r.n);
}

beforeEach(limparBanco);
afterAll(encerrarBanco);

describe('Transação da movimentação', () => {
  test('se o registro da movimentação falhar, o ajuste do estoque é desfeito', async () => {
    const material = await criarMaterial({ quantidade: 10 });

    // usuario_id inexistente viola a chave estrangeira no INSERT, que roda
    // depois do UPDATE do estoque dentro da mesma transação.
    await expect(
      movimentacaoRepository.registrarComAjusteDeEstoque({
        materialId: material.id,
        usuarioId: USUARIO_INEXISTENTE,
        tipo: 'entrada',
        quantidade: 5,
      })
    ).rejects.toMatchObject({ code: '23503' });

    expect(await quantidadeEmEstoque(material.id)).toBe(10);
    expect(await totalDeMovimentacoes()).toBe(0);
  });

  test('saída com checagem desatualizada (estoque já consumido) não é aplicada e devolve null', async () => {
    const usuario = await criarUsuario();
    const obra = await criarObra();
    const material = await criarMaterial({ quantidade: 3 });

    const resultado = await movimentacaoRepository.registrarComAjusteDeEstoque({
      materialId: material.id,
      usuarioId: usuario.id,
      tipo: 'saida',
      quantidade: 4,
      obraId: obra.id,
    });

    expect(resultado).toBeNull();
    expect(await quantidadeEmEstoque(material.id)).toBe(3);
    expect(await totalDeMovimentacoes()).toBe(0);
  });

  test('a conexão volta para o pool mesmo depois de erro (sem vazamento)', async () => {
    const material = await criarMaterial({ quantidade: 10 });
    const tentativa = () =>
      movimentacaoRepository
        .registrarComAjusteDeEstoque({ materialId: material.id, usuarioId: USUARIO_INEXISTENTE, tipo: 'entrada', quantidade: 1 })
        .catch(() => null);

    for (let i = 0; i < 15; i++) {
      await tentativa();
    }

    expect(pool.idleCount + pool.waitingCount).toBe(pool.totalCount);
    expect(pool.waitingCount).toBe(0);
  });
});

describe('Trava no banco', () => {
  test('o schema recusa estoque negativo mesmo em SQL manual', async () => {
    const material = await criarMaterial({ quantidade: 1 });

    await expect(pool.query('UPDATE materiais SET quantidade = -1 WHERE id = $1', [material.id])).rejects.toMatchObject({
      code: '23514',
    });
  });
});
