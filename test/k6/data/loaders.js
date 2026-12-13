import { SharedArray } from 'k6/data';

// Carrega os arquivos JSON externos uma única vez na memória compartilhada entre todos os VUs (Data-Driven Test).
export const alunosSeed = new SharedArray('alunos_seed', () =>
  JSON.parse(open('./alunos.json'))
);

export const massaNotas = new SharedArray('massa_notas', () =>
  JSON.parse(open('./notas.json'))
);

export const massaTrabalhos = new SharedArray('massa_trabalhos', () =>
  JSON.parse(open('./trabalhos.json'))
);

