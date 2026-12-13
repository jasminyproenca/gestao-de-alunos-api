const NOMES = [
  'Lucas',
  'Mariana',
  'Gabriel',
  'Beatriz',
  'Rafael',
  'Juliana',
  'Mateus',
  'Larissa',
  'Felipe',
  'Camila',
];

const SOBRENOMES = [
  'Silva',
  'Santos',
  'Oliveira',
  'Souza',
  'Pereira',
  'Costa',
  'Rodrigues',
  'Almeida',
  'Nascimento',
  'Lima',
];

function gerarSufixoUnico(vu = 0, iter = 0) {
  const timestamp = Date.now();
  const aleatorio = Math.floor(Math.random() * 1000000);
  return `${vu}-${iter}-${timestamp}-${aleatorio}`;
}

/**
 * Gera dados únicos de aluno para evitar conflito 409 em "email" e "matricula".
 */
export function gerarAlunoUnico(vu, iter) {
  const nome = NOMES[(vu + iter) % NOMES.length];
  const sobrenome = SOBRENOMES[(vu * 3 + iter) % SOBRENOMES.length];
  const sufixo = gerarSufixoUnico(vu, iter);

  return {
    nome: `${nome} ${sobrenome}`,
    email: `aluno.k6.${sufixo}@escola.test`,
    matricula: `K6-${sufixo}`,
    senha: `Senha@${vu}${iter}123`,
  };
}

/**
 * Gera dados únicos de disciplina para evitar conflito 409 em "codigo".
 */
export function gerarDisciplinaUnica() {
  const sufixo = gerarSufixoUnico(0, 0);

  return {
    nome: `Engenharia de Performance ${sufixo.slice(-6)}`,
    codigo: `PERF-${sufixo}`,
    cargaHoraria: 60,
  };
}

