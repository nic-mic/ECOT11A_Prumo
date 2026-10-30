// Dados mocados — usados só pra desenhar as telas internas antes de ligar
// no banco de verdade. Cada array aqui tem a cara do que as tabelas reais
// (obras, etapas, materiais) vão devolver quando entrar repository de
// verdade no lugar deste arquivo. Usuários já saiu daqui — usa
// usuarioRepository/usuarioService, ligados no banco.

const obras = [
  { id: 1, nome: 'Residencial Aurora', cidade: 'Taubaté, SP', etapaAtual: 'Estrutura', progresso: 62, prazo: '2026-12-18', status: 'andamento' },
  { id: 2, nome: 'Galpão Logístico Vale', cidade: 'Pindamonhangaba, SP', etapaAtual: 'Fundação', progresso: 35, prazo: '2027-02-05', status: 'andamento' },
  { id: 3, nome: 'Ponte Rio Verde', cidade: 'Jacareí, SP', etapaAtual: 'Alvenaria', progresso: 48, prazo: '2026-11-30', status: 'atrasada' },
  { id: 4, nome: 'Clínica Santa Luz', cidade: 'São José dos Campos, SP', etapaAtual: 'Acabamento', progresso: 88, prazo: '2026-11-20', status: 'andamento' },
  { id: 5, nome: 'Condomínio Bela Vista', cidade: 'Guaratinguetá, SP', etapaAtual: 'Terraplenagem', progresso: 12, prazo: '2027-05-14', status: 'andamento' },
  { id: 6, nome: 'Escola Municipal Ipê', cidade: 'Caçapava, SP', etapaAtual: 'Instalações', progresso: 71, prazo: '2026-12-12', status: 'andamento' },
  { id: 7, nome: 'Armazém Cooperativa Sul', cidade: 'Lorena, SP', etapaAtual: 'Projeto', progresso: 5, prazo: null, status: 'planejada' },
];

const materiais = [
  { id: 1, codigo: 'MAT-0012', nome: 'Vergalhão CA-50 10 mm', categoria: 'Aço', quantidade: 0, quantidadeMinima: 120, unidade: 'barras' },
  { id: 2, codigo: 'MAT-0093', nome: 'Cimento CP-II 50 kg', categoria: 'Cimento', quantidade: 42, quantidadeMinima: 200, unidade: 'sacos' },
  { id: 3, codigo: 'MAT-0027', nome: 'Brita 1', categoria: 'Agregados', quantidade: 30, quantidadeMinima: 30, unidade: 'm³' },
  { id: 4, codigo: 'MAT-0031', nome: 'Areia média lavada', categoria: 'Agregados', quantidade: 48, quantidadeMinima: 25, unidade: 'm³' },
  { id: 5, codigo: 'MAT-0045', nome: 'Bloco cerâmico 14x19x29', categoria: 'Alvenaria', quantidade: 3200, quantidadeMinima: 1500, unidade: 'un' },
  { id: 6, codigo: 'MAT-0058', nome: 'Tubo PVC esgoto 100 mm', categoria: 'Hidráulica', quantidade: 64, quantidadeMinima: 48, unidade: 'barras' },
  { id: 7, codigo: 'MAT-0072', nome: 'Fio flexível 2,5 mm²', categoria: 'Elétrica', quantidade: 18, quantidadeMinima: 25, unidade: 'rolos' },
];

function statusMaterial(material) {
  if (material.quantidade <= 0) return 'sem-estoque';
  if (material.quantidade < material.quantidadeMinima) return 'estoque-baixo';
  return 'ok';
}

module.exports = { obras, materiais, statusMaterial };
