// A etapa só pode ser alterada pela URL da obra a que pertence. Trocar o
// status pela URL de outra obra recalculava a obra errada e deixava a
// verdadeira com o status desatualizado.
const { limparBanco, criarObra, buscarUm, encerrarBanco } = require('./helpers/banco');
const { entrarComo } = require('./helpers/sessao');
const pool = require('../../src/db/pool');

let agente;
let usuario;
let obraCerta;
let outraObra;
let etapa;

const etapaSalva = () => buscarUm('SELECT status, responsavel_id FROM etapas WHERE id = $1', [etapa.id]);
const statusDaObra = (id) => buscarUm('SELECT status FROM obras WHERE id = $1', [id]).then((obra) => obra.status);
const enviar = (obraId, acao, dados) => agente.post(`/obras/${obraId}/etapas/${etapa.id}/${acao}`).type('form').send(dados);

beforeEach(async () => {
  await limparBanco();
  ({ agente, usuario } = await entrarComo('administrador'));
  obraCerta = await criarObra({ nome: 'Obra certa' });
  outraObra = await criarObra({ nome: 'Outra obra', status: 'atrasada' });
  ({ rows: [etapa] } = await pool.query("INSERT INTO etapas (obra_id, nome) VALUES ($1, 'Fundação') RETURNING *", [obraCerta.id]));
});
afterAll(encerrarBanco);

describe('Etapa acessada pela URL de outra obra', () => {
  test('não muda o status da etapa nem o de nenhuma das obras', async () => {
    const resposta = await enviar(outraObra.id, 'status', { status: 'concluida' });

    expect(decodeURIComponent(resposta.headers.location)).toContain('Etapa não encontrada nessa obra.');
    expect((await etapaSalva()).status).toBe('pendente');
    expect(await statusDaObra(obraCerta.id)).toBe('planejada');
    expect(await statusDaObra(outraObra.id)).toBe('atrasada');
  });

  test('não muda o responsável', async () => {
    const resposta = await enviar(outraObra.id, 'responsavel', { responsavelId: usuario.id });

    expect(decodeURIComponent(resposta.headers.location)).toContain('Etapa não encontrada nessa obra.');
    expect((await etapaSalva()).responsavel_id).toBeNull();
  });

  test('pela obra certa as duas mudanças funcionam e o status da obra acompanha', async () => {
    await enviar(obraCerta.id, 'status', { status: 'concluida' });
    await enviar(obraCerta.id, 'responsavel', { responsavelId: usuario.id });

    expect(await etapaSalva()).toEqual({ status: 'concluida', responsavel_id: usuario.id });
    expect(await statusDaObra(obraCerta.id)).toBe('concluida');
  });
});
