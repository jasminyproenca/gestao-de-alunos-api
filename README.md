# Gestão de Alunos API

API REST para gestão de alunos, disciplinas, notas e trabalhos, com banco de dados em memória.

## Descrição

A API modela um cenário simples de gestão escolar com dois tipos de uso:

- **Administrador**: cadastra alunos, cadastra disciplinas, matricula alunos em disciplinas e
  lança notas.
- **Aluno**: consulta as disciplinas em que está matriculado, consulta suas próprias notas e
  registra trabalhos (entregas) para as disciplinas cursadas.

Essas duas perspectivas são refletidas diretamente na organização das rotas:

- `/api/admin/*` — operações do administrador (CRUD de alunos, disciplinas, matrículas, notas e
  correção de trabalhos). **Restrito a usuários com papel `admin`.**
- `/api/alunos/*` — autoatendimento do aluno (consulta de disciplinas, consulta de notas e
  registro de trabalhos). **Restrito ao próprio aluno autenticado (dono do `alunoId`) ou a um
  administrador.**

Toda a API é protegida por autenticação **JWT**, exceto o endpoint de login. Não existe endpoint
de cadastro de administrador — ele já vem pré-cadastrado no banco em memória (veja
[Autenticação](#autenticação) abaixo).

O banco de dados é **em memória** (um objeto JavaScript mantido no processo Node) — os dados são
reiniciados sempre que o servidor é reiniciado, voltando ao conjunto de dados fake descrito abaixo.

## Stack utilizada

- **Node.js** com módulos ES (`"type": "module"` no `package.json`)
- **Express** — framework web e roteamento
- **jsonwebtoken** — emissão e verificação dos tokens JWT usados na autenticação
- **bcryptjs** — hash das senhas armazenadas no banco em memória
- **js-yaml** — carregamento do arquivo de documentação OpenAPI em YAML
- **swagger-ui-express** — renderização do Swagger UI a partir do YAML
- **cors** — liberação de CORS para consumo por outros clientes/origens
- **morgan** — log de requisições HTTP no console
- **nodemon** (dependência de desenvolvimento) — reinício automático do servidor durante o
  desenvolvimento

Sem banco de dados externo nem ORM — persistência é 100% em memória, propositalmente simples para
fins de estudo/demonstração. A autenticação, porém, é real: senhas com hash (bcrypt) e sessões
via JWT assinado.

## Arquitetura do código

```
src/
  app.js                 # configuração do Express: middlewares, Swagger, rotas, erros
  server.js              # ponto de entrada: sobe o servidor HTTP (separado do app)
  config/
    jwt.js                # segredo e tempo de expiração do JWT
  routes/                # definição das rotas (Express Router), sem lógica de negócio
    index.js
    auth.routes.js         # login -> /api/auth (público)
    aluno.routes.js       # rotas de autoatendimento do aluno -> /api/alunos (protegidas)
    admin/                # rotas do administrador -> /api/admin (protegidas, papel admin)
  controllers/            # lida com req/res, delega para os services
  services/               # regras de negócio e validações
  models/                 # formato/criação das entidades (factories), incluindo hash de senha
  database/
    db.js                 # banco de dados em memória (coleções + operações CRUD genéricas)
    seed.js                # dados fake carregados na inicialização (inclui o admin)
  helpers/                # funções auxiliares, incluindo utilitários de autenticação para testes
  middlewares/
    authenticate.js        # valida o JWT e popula req.user
    authorize.js            # restringe uma rota a um ou mais papéis (ex.: "admin")
    authorizeSelfOrAdmin.js # em /api/alunos/:alunoId, exige ser o próprio aluno ou um admin
    notFound.js
    errorHandler.js
  utils/
    ApiError.js
    asyncHandler.js
docs/
  openapi.yaml            # especificação Swagger/OpenAPI (fonte da documentação)
```

## Instalação e execução

Pré-requisito: Node.js 18+ (usa `crypto.randomUUID`, disponível nativamente).

```bash
# instalar dependências
npm install

# configurar variáveis de ambiente (necessário para rodar testes)
cp .env.example .env

# subir em modo produção
npm start

# subir em modo desenvolvimento (reinício automático com nodemon)
npm run dev

# rodar a suíte de testes automatizados (Mocha/Chai/Supertest)
npm test

# rodar os testes de mutação (Stryker)
npm run stryker

# rodar os testes de performance (K6 - com a API em execução em outro terminal)
npm run test:k6
```

O servidor sobe por padrão em `http://localhost:3000` (pode ser alterado com a variável de
ambiente `PORT`).

## Testes e Mutação (Stryker)

Este projeto conta com testes automatizados utilizando Mocha, Chai e Supertest, e inclui uma suíte de **Testes de Mutação** configurada com o [Stryker](https://stryker-mutator.io/).

Os testes de mutação servem para avaliar a qualidade e a eficácia dos testes escritos. O Stryker introduz falhas ("mutações") intencionais no código-fonte da aplicação e verifica se os testes existentes são capazes de identificar o erro ("matar o mutante"). Se uma mutação sobrevive, significa que falta um cenário de teste para cobrir aquele comportamento.

Para rodar os testes de mutação:

```bash
npm run stryker
```

Ao final da execução, um relatório detalhado será gerado no terminal e também em formato HTML. O relatório HTML (salvo na pasta `reports/mutation/html/index.html` gerada após a execução) permite que você navegue linha por linha pelo seu código para ver exatamente quais mutações sobreviveram.

## Documentação da API (Swagger)

A documentação completa de todas as rotas, parâmetros, corpos de requisição e respostas está
disponível em:

- **Swagger UI (interface interativa):** `http://localhost:3000/api-docs`
- **Arquivo YAML bruto servido pela API:** `http://localhost:3000/api-docs.yaml`
- **Fonte do arquivo no repositório:** [`docs/openapi.yaml`](docs/openapi.yaml)

A raiz da API (`GET /`) também retorna um JSON simples com o nome, descrição e o link para a
documentação.

## Autenticação

A API usa **JWT** (`Authorization: Bearer <token>`). Todas as rotas exigem um token válido,
exceto `POST /api/auth/login`.

1. Faça login informando `email` e `senha` de um administrador ou de um aluno já cadastrado:

   ```bash
   curl -X POST http://localhost:3000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"admin@escola.com","senha":"admin123"}'
   ```

   A resposta traz o `token` e os dados básicos do usuário autenticado (`id`, `nome`, `email`,
   `role`).

2. Envie o token nas próximas requisições:

   ```bash
   curl http://localhost:3000/api/admin/alunos \
     -H "Authorization: Bearer <token>"
   ```

No Swagger UI (`/api-docs`), clique em **Authorize** e informe `Bearer <token>` para testar as
rotas protegidas diretamente pela interface.

### Regras de autorização

- **`/api/admin/*`** — exige token com papel `admin`. É aqui que alunos, disciplinas e notas são
  cadastrados; apenas o administrador tem acesso.
- **`/api/alunos/{alunoId}/*`** — exige token válido (admin ou aluno). Um aluno só acessa quando
  `alunoId` é o seu próprio id; um administrador pode acessar os dados de qualquer aluno.
- Não existe endpoint para cadastrar administradores: o único admin do sistema já vem
  pré-cadastrado no banco em memória (credenciais na seção de dados fake abaixo).
- Quando um administrador cadastra um aluno (`POST /api/admin/alunos`), ele também define a senha
  inicial de acesso desse aluno (campo `senha`, obrigatório no cadastro).
- Senhas nunca são retornadas pela API — são armazenadas apenas como hash (bcrypt).

## Dados fake pré-carregados

Ao iniciar, o banco em memória já vem populado com os dados abaixo (ids legíveis, para facilitar
testes manuais via Swagger UI ou curl). Todas as senhas abaixo são apenas para demonstração.

### Administrador (`/api/auth/login`)

| id               | nome                       | email             | senha    |
|------------------|-----------------------------|-------------------|----------|
| `admin-principal`| Administrador do Sistema   | admin@escola.com  | admin123 |

### Alunos (`/api/admin/alunos`)

| id                   | nome          | email                       | matrícula | senha  |
|----------------------|---------------|------------------------------|-----------|--------|
| `aluno-ana-souza`    | Ana Souza     | ana.souza@example.com       | 2024001   | 123456 |
| `aluno-bruno-lima`   | Bruno Lima    | bruno.lima@example.com      | 2024002   | 123456 |
| `aluno-carla-mendes` | Carla Mendes  | carla.mendes@example.com    | 2024003   | 123456 |

### Disciplinas (`/api/admin/disciplinas`)

| id                            | nome              | código  | carga horária |
|--------------------------------|-------------------|---------|----------------|
| `disciplina-matematica`        | Matemática        | MAT101  | 60h            |
| `disciplina-historia`          | História          | HIS101  | 40h            |
| `disciplina-programacao-web`   | Programação Web   | PRW201  | 80h            |

### Matrículas

| aluno         | disciplina         |
|---------------|---------------------|
| Ana Souza     | Matemática          |
| Ana Souza     | Programação Web     |
| Bruno Lima    | Matemática          |
| Bruno Lima    | História            |
| Carla Mendes  | Programação Web     |

### Notas (`/api/admin/notas`)

| aluno         | disciplina         | tipo         | valor |
|---------------|---------------------|--------------|-------|
| Ana Souza     | Matemática          | prova        | 8.5   |
| Ana Souza     | Programação Web     | prova        | 9.2   |
| Bruno Lima    | Matemática          | prova        | 6.0   |
| Bruno Lima    | História            | participação | 7.5   |
| Carla Mendes  | Programação Web     | prova        | 10    |

### Trabalhos (`/api/admin/trabalhos`)

| aluno         | disciplina    | título                                  | status      |
|---------------|---------------|-------------------------------------------|-------------|
| Ana Souza     | Matemática    | Lista de Exercícios 1                     | entregue    |
| Bruno Lima    | História      | Linha do Tempo - Revolução Industrial     | corrigido (nota 8.0) |
| Carla Mendes  | Programação Web | Landing Page Responsiva                 | entregue    |

### Exemplos rápidos de uso

```bash
# Login como admin
ADMIN_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@escola.com","senha":"admin123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

# Admin: listar alunos
curl http://localhost:3000/api/admin/alunos -H "Authorization: Bearer $ADMIN_TOKEN"

# Admin: matricular a Carla em História
curl -X POST http://localhost:3000/api/admin/disciplinas/disciplina-historia/matriculas \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"alunoId":"aluno-carla-mendes"}'

# Admin: lançar uma nota
curl -X POST http://localhost:3000/api/admin/notas \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"alunoId":"aluno-ana-souza","disciplinaId":"disciplina-matematica","valor":7.8,"tipo":"trabalho"}'

# Login como aluno (Ana)
ALUNO_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ana.souza@example.com","senha":"123456"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

# Aluno: ver minhas disciplinas
curl http://localhost:3000/api/alunos/aluno-ana-souza/disciplinas -H "Authorization: Bearer $ALUNO_TOKEN"

# Aluno: ver minhas notas
curl http://localhost:3000/api/alunos/aluno-ana-souza/notas -H "Authorization: Bearer $ALUNO_TOKEN"

# Aluno: registrar um trabalho
curl -X POST http://localhost:3000/api/alunos/aluno-ana-souza/trabalhos \
  -H "Authorization: Bearer $ALUNO_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"disciplinaId":"disciplina-matematica","titulo":"Lista de Exercícios 2"}'
```

> Novos registros criados via API recebem ids no formato UUID (gerados com
> `crypto.randomUUID()`), diferente dos ids legíveis usados nos dados fake acima.

---

## Testes de Performance (K6)

Os testes de performance ficam organizados em `test/k6/` e executam dois cenários complementares em paralelo contra a API em execução:

- **`jornada_admin` (Modelo Fechado):** simula administradores cadastrando novos alunos com dados únicos, matriculando-os em uma disciplina criada no `setup()`, lançando notas a partir de uma massa de dados externa e consultando os registros criados.
- **`autoatendimento_aluno` (Modelo Aberto):** simula alunos autenticados consultando suas disciplinas e notas e registrando entregas de trabalhos sob uma taxa controlada de requisições por segundo (throughput).

### Estrutura dos testes de carga (`test/k6/`)

```text
test/k6/
├── main.js                      # Entrypoint: exporta options, setup() e os cenários
├── config/
│   ├── env.js                   # Variáveis de ambiente (__ENV) com valores padrão
│   └── options.js               # Scenarios (modelo fechado + aberto), stages e thresholds
├── data/
│   ├── alunos.json              # Massa de alunos do seed (credenciais e disciplinaId)
│   ├── notas.json               # Massa de notas para lançamento (Data-Driven)
│   ├── trabalhos.json           # Massa de trabalhos para entrega (Data-Driven)
│   └── loaders.js               # Leitura dos JSONs externos usando SharedArray
├── helpers/
│   ├── auth.js                  # Login (POST /api/auth/login) e cabeçalhos Bearer JWT
│   ├── generators.js            # Geradores dinâmicos de dados únicos (email, matrícula, código)
│   └── metrics.js               # Métricas customizadas (Trend, Counter e Rate)
└── scenarios/
    ├── jornadaAdmin.js          # Fluxo do modelo fechado (ramping-vus + sleep)
    └── autoatendimentoAluno.js  # Fluxo do modelo aberto (ramping-arrival-rate)
```

> Os arquivos em `test/k6/` não utilizam o sufixo `.test.js` propositalmente para não interferirem na execução do Mocha (`npm test`) e do Stryker (`npm run stryker`).

### Como executar os testes de performance

**Pré-requisitos:** Node.js 18+ e [Grafana K6](https://k6.io/docs/get-started/installation/) instalados.

1. **Terminal 1 — Inicie a API:**

   ```bash
   npm install
   npm start
   ```

2. **Terminal 2 — Execute o teste de performance com o K6:**

   ```bash
   # Execução padrão
   npm run test:k6
   # ou diretamente:
   k6 run test/k6/main.js
   ```

3. **Gerando o relatório HTML do K6 Web Dashboard:**

   - **Windows (PowerShell):**

     ```powershell
     New-Item -ItemType Directory -Force -Path reports | Out-Null
     $env:K6_WEB_DASHBOARD = "true"
     $env:K6_WEB_DASHBOARD_EXPORT = "reports/k6-dashboard.html"
     k6 run test/k6/main.js
     ```

   - **Linux / macOS (Bash/Zsh):**

     ```bash
     mkdir -p reports
     K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=reports/k6-dashboard.html k6 run test/k6/main.js
     ```

4. **Customizando variáveis de ambiente na execução (opcional):**

   ```bash
   k6 run \
     -e BASE_URL=http://localhost:3000 \
     -e ADMIN_EMAIL=admin@escola.com \
     -e ADMIN_PASSWORD=admin123 \
     -e THINK_TIME=1 \
     test/k6/main.js
   ```

---

### Onde cada conceito de K6 foi aplicado no código

1. **Ramp-up e Ramp-down (`stages`)**
   - **Arquivo:** `test/k6/config/options.js`
   - **Aplicação:** Definidos na propriedade `stages` dos dois cenários em `options.scenarios`:
     - Em `jornada_admin` (`ramping-vus`): ramp-up de `0` para `4` VUs em `10s`, sustentação em `4` VUs por `20s` e ramp-down até `0` VUs em `10s`.
     - Em `autoatendimento_aluno` (`ramping-arrival-rate`): ramp-up até `8` iterações/s em `10s`, sustentação em `12` iterações/s por `20s` e ramp-down até `0` iterações/s em `10s`.

2. **Think Time (`sleep`)**
   - **Arquivos:** `test/k6/scenarios/jornadaAdmin.js` e `test/k6/config/env.js`
   - **Aplicação:** Na função `jornadaAdmin()`, são usadas chamadas `sleep(THINK_TIME)` e `sleep(THINK_TIME * 0.5)` entre o cadastro do aluno, a matrícula na disciplina, o lançamento de nota e a consulta final, simulando o tempo de pausa de um usuário real entre ações. O valor base (`THINK_TIME`) é configurável via variável de ambiente em `test/k6/config/env.js`.

3. **Checks**
   - **Arquivos:** `test/k6/helpers/auth.js`, `test/k6/main.js`, `test/k6/scenarios/jornadaAdmin.js` e `test/k6/scenarios/autoatendimentoAluno.js`
   - **Aplicação:** Validações via `check()` verificam status HTTP esperados (`200` e `201`) e integridade do payload JSON em todas as etapas: emissão de token JWT (`autenticar()`), criação da disciplina no `setup()`, cadastro de aluno (`id` e `email`), matrícula (`alunoId`), lançamento de nota (`valor`), consulta de aluno, listagem de disciplinas/notas e registro de trabalho (`status === 'entregue'`).

4. **Thresholds**
   - **Arquivo:** `test/k6/config/options.js`
   - **Aplicação:** Definidos no bloco `options.thresholds`, estabelecendo critérios automáticos de aprovação para a execução:
     - Métricas nativas: `http_req_failed: ['rate<0.01']`, `http_req_duration: ['p(95)<500']`, `http_req_duration{scenario:autoatendimento_aluno}: ['p(95)<250']` e `checks: ['rate>0.99']`.
     - Métricas customizadas: `tempo_cadastro_aluno` (`p(95)<600`), `tempo_matricula_aluno`, `tempo_lancamento_nota` e `tempo_registro_trabalho` (`p(95)<250`), além de `taxa_sucesso_jornada_admin` e `taxa_sucesso_autoatendimento` (`rate>0.99`).

5. **Geração dinâmica de dados para cadastros com informações que não podem ser repetidas**
   - **Arquivos:** `test/k6/helpers/generators.js`, `test/k6/scenarios/jornadaAdmin.js` e `test/k6/main.js`
   - **Aplicação:** A API rejeita com `409 Conflict` cadastros duplicados de `email`/`matricula` de alunos e `codigo` de disciplinas. As funções `gerarAlunoUnico(__VU, __ITER)` e `gerarDisciplinaUnica()` em `test/k6/helpers/generators.js` combinam identificador de VU, iteração, timestamp (`Date.now()`) e número aleatório para gerar valores sempre únicos usados em `POST /api/admin/alunos` (`jornadaAdmin.js`) e `POST /api/admin/disciplinas` (`main.js`).

6. **Reaproveitamento de dados de outra request**
   - **Arquivos:** `test/k6/helpers/auth.js`, `test/k6/main.js`, `test/k6/scenarios/jornadaAdmin.js` e `test/k6/scenarios/autoatendimentoAluno.js`
   - **Aplicação:**
     - O `token` JWT obtido em `POST /api/auth/login` (`autenticar()`) é enviado no header `Authorization: Bearer <token>` (via `buildHeaders()`) em todas as rotas protegidas de admin e de aluno.
     - O `disciplinaId` retornado por `POST /api/admin/disciplinas` (no `setup()`) e o `alunoCriado.id` retornado por `POST /api/admin/alunos` (em `jornadaAdmin.js`) são encadeados nas requisições seguintes: matrícula (`POST /api/admin/disciplinas/:id/matriculas`), lançamento de nota (`POST /api/admin/notas`) e consulta (`GET /api/admin/alunos/:id`).

7. **Variáveis de ambiente**
   - **Arquivo:** `test/k6/config/env.js`
   - **Aplicação:** Leitura centralizada de `__ENV.BASE_URL`, `__ENV.ADMIN_EMAIL`, `__ENV.ADMIN_PASSWORD` e `__ENV.THINK_TIME`, permitindo alterar URL alvo, credenciais e tempo de pausa via `-e CHAVE=VALOR` sem modificar o código-fonte.

8. **Leitura e utilização de massa de dados de arquivo externo através de `SharedArray` (Data-Driven Test)**
   - **Arquivos:** `test/k6/data/alunos.json`, `test/k6/data/notas.json`, `test/k6/data/trabalhos.json` e `test/k6/data/loaders.js`
   - **Aplicação:** Em `test/k6/data/loaders.js`, os arquivos JSON externos são lidos uma única vez em memória compartilhada entre todos os VUs com `new SharedArray(...)` (`alunosSeed`, `massaNotas` e `massaTrabalhos`). Os dados são consumidos em `main.js` (login dos alunos no `setup()`), `jornadaAdmin.js` (seleção de tipos/valores de nota) e `autoatendimentoAluno.js` (seleção de títulos e descrições de trabalhos).

9. **Uso da função `setup`**
   - **Arquivo:** `test/k6/main.js`
   - **Aplicação:** A função exportada `setup()` executa uma única vez antes do início dos cenários de carga para: (1) autenticar o administrador e obter `adminToken`; (2) criar uma disciplina exclusiva para a execução (`disciplinaId`); e (3) autenticar os alunos carregados de `alunosSeed`, retornando o objeto `{ adminToken, disciplinaId, alunosAutenticados }` recebido como parâmetro `data` pelos cenários.

10. **Criação de métricas customizadas**
    - **Arquivos:** `test/k6/helpers/metrics.js`, `test/k6/scenarios/jornadaAdmin.js`, `test/k6/scenarios/autoatendimentoAluno.js` e `test/k6/config/options.js`
    - **Aplicação:** Declaradas em `test/k6/helpers/metrics.js` usando `Trend`, `Counter` e `Rate` de `k6/metrics`:
      - `Trend`: `tempo_cadastro_aluno`, `tempo_matricula_aluno`, `tempo_lancamento_nota`, `tempo_registro_trabalho`.
      - `Counter`: `total_alunos_cadastrados`, `total_trabalhos_registrados`.
      - `Rate`: `taxa_sucesso_jornada_admin`, `taxa_sucesso_autoatendimento`.
      Todas são registradas nos cenários e avaliadas nos `thresholds`.

11. **Aplicação de carga com modelo fechado (carga baseada em quantidade de usuários virtuais)**
    - **Arquivos:** `test/k6/config/options.js` e `test/k6/scenarios/jornadaAdmin.js`
    - **Aplicação:** O cenário `jornada_admin` utiliza o executor `ramping-vus`, controlando diretamente a quantidade de usuários virtuais concorrentes (até 4 VUs). Nesse modelo fechado, cada VU só inicia a próxima iteração após concluir a anterior (incluindo o tempo de resposta da API e o `sleep`).

12. **Aplicação de carga com modelo aberto (carga baseada em um throughput)**
    - **Arquivos:** `test/k6/config/options.js` e `test/k6/scenarios/autoatendimentoAluno.js`
    - **Aplicação:** O cenário `autoatendimento_aluno` utiliza o executor `ramping-arrival-rate`, controlando a carga pela taxa de chegada de iterações por segundo (`timeUnit: '1s'`, variando de `2` até `12` iterações/s, ou ~36 req/s), com `preAllocatedVUs: 10` e `maxVUs: 30`, independentemente do tempo de resposta da API.

13. **Modularização de testes**
    - **Diretório:** `test/k6/`
    - **Aplicação:** Separação clara de responsabilidades em módulos reutilizáveis: configurações (`config/env.js`, `config/options.js`), dados externos e loaders (`data/*.json`, `data/loaders.js`), utilitários (`helpers/auth.js`, `helpers/generators.js`, `helpers/metrics.js`), fluxos/cenários (`scenarios/jornadaAdmin.js`, `scenarios/autoatendimentoAluno.js`) e ponto de entrada (`main.js`).

