import { Counter, Rate, Trend } from 'k6/metrics';

// Trends (duração em ms) para acompanhar latência por operação de negócio
export const tempoCadastroAluno = new Trend('tempo_cadastro_aluno', true);
export const tempoMatriculaAluno = new Trend('tempo_matricula_aluno', true);
export const tempoLancamentoNota = new Trend('tempo_lancamento_nota', true);
export const tempoRegistroTrabalho = new Trend('tempo_registro_trabalho', true);

// Counters para contabilizar volume de operações criadas durante o teste
export const totalAlunosCadastrados = new Counter('total_alunos_cadastrados');
export const totalTrabalhosRegistrados = new Counter('total_trabalhos_registrados');

// Rates para medir a taxa de sucesso de ponta a ponta de cada cenário
export const taxaSucessoJornadaAdmin = new Rate('taxa_sucesso_jornada_admin');
export const taxaSucessoAutoatendimento = new Rate('taxa_sucesso_autoatendimento');

