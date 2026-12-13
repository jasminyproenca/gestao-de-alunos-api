export const options = {
  scenarios: {
    // Modelo Fechado: carga controlada pela quantidade de usuários virtuais (VUs)
    // com etapas de ramp-up, sustentação e ramp-down (stages).
    jornada_admin: {
      executor: 'ramping-vus',
      exec: 'jornadaAdmin',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 4 }, // Ramp-up: sobe gradualmente até 4 VUs
        { duration: '20s', target: 4 }, // Sustentação: mantém 4 VUs simultâneos
        { duration: '10s', target: 0 }, // Ramp-down: reduz gradualmente até 0 VUs
      ],
      gracefulRampDown: '5s',
    },

    // Modelo Aberto: carga controlada pela taxa de chegada (throughput em iterações/s),
    // independente do tempo de resposta da API.
    autoatendimento_aluno: {
      executor: 'ramping-arrival-rate',
      exec: 'autoatendimentoAluno',
      startRate: 2,
      timeUnit: '1s',
      preAllocatedVUs: 10,
      maxVUs: 30,
      stages: [
        { duration: '10s', target: 8 },  // Ramp-up até 8 iterações/s (~24 req/s)
        { duration: '20s', target: 12 }, // Sustentação em 12 iterações/s (~36 req/s)
        { duration: '10s', target: 0 },  // Ramp-down até 0 iterações/s
      ],
    },
  },

  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
    'http_req_duration{scenario:autoatendimento_aluno}': ['p(95)<250'],
    checks: ['rate>0.99'],
    tempo_cadastro_aluno: ['p(95)<600'],
    tempo_matricula_aluno: ['p(95)<250'],
    tempo_lancamento_nota: ['p(95)<250'],
    tempo_registro_trabalho: ['p(95)<250'],
    taxa_sucesso_jornada_admin: ['rate>0.99'],
    taxa_sucesso_autoatendimento: ['rate>0.99'],
  },
};

