# Vocal Slim Backend

Back-end (MVP) de um app de **treino vocal / afinação**. O objetivo é dar feedback
simples e direto para iniciantes em canto — _"afinou", "subiu demais", "baixou demais",
"dentro do tom", "fora do tom"_ — sem jargão técnico (Hz, cents, espectrograma).

A detecção de pitch em tempo real acontece no **front-end/mobile**. Este back-end é o
**núcleo de domínio**: recebe medições, calcula métricas, salva sessões e devolve um
resultado consolidado. Já nasce preparado para, no futuro, processar áudio no servidor.

---

## Stack

- **Node.js + NestJS + TypeScript**
- **PostgreSQL** (via Docker Compose)
- **Prisma ORM** (modelagem, migrations, client, seed)
- **class-validator / class-transformer** (validação de payloads)
- **Swagger / OpenAPI** (documentação)
- **nestjs-pino** (logs estruturados)
- **@nestjs/throttler** (rate limit) + **helmet** (headers) + CORS configurável
- **Jest** (testes unitários e de integração)

Arquitetura **modular** do NestJS:

| Módulo               | Responsabilidade                                             |
| -------------------- | ----------------------------------------------------------- |
| `HealthModule`       | Healthcheck da API e do banco                               |
| `MusicModule`        | Utilitários musicais puros (nota↔frequência, cents, escalas) |
| `ExercisesModule`    | CRUD de exercícios e suas notas alvo                        |
| `MeasurementsModule` | Normalização de medições e cálculo de métricas da sessão    |
| `SessionsModule`     | Orquestra start → measurements → finish → result            |

---

## Como rodar local

### 1. Pré-requisitos

- Node.js 20+ (testado com 22)
- Docker + Docker Compose

### 2. Variáveis de ambiente

```bash
cp .env.example .env
```

Ajuste se necessário. Os valores default já funcionam com o `docker-compose.yml`.

### 3. Subir o banco (PostgreSQL via Docker)

```bash
docker compose up -d
```

Isso sobe um PostgreSQL 16 com volume persistente na porta `5432` (configurável via `.env`).

### 4. Instalar dependências

```bash
npm install
```

### 5. Migrations + Prisma Client

```bash
npm run prisma:generate     # gera o Prisma Client
npm run prisma:migrate      # cria/aplica as migrations (modo dev)
```

> Na primeira execução o Prisma pedirá um nome para a migration inicial (ex.: `init`).

### 6. (Opcional) Seed com exercícios de exemplo

```bash
npm run db:seed
```

### 7. Rodar a API

```bash
npm run start:dev
```

- API: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- Health: `http://localhost:3000/api/health`

---

## Como testar

```bash
npm test            # testes unitários (funções musicais + métricas)
npm run test:cov    # com cobertura
npm run test:e2e    # integração do fluxo de sessão (usa Prisma em memória, não precisa de DB)
```

Os testes unitários cobrem as funções de domínio: **frequência, nota, cents e escala**
(`src/music/music.service.spec.ts`) e o **cálculo de métricas da sessão**
(`src/measurements/session-metrics.service.spec.ts`).

O teste de integração (`test/sessions.e2e-spec.ts`) executa o fluxo completo
`start → measurements → finish → result` usando um PostgreSQL **em memória** (fake),
então roda em CI sem depender de banco real.

---

## Endpoints

| Método | Rota                            | Descrição                                          |
| ------ | ------------------------------- | -------------------------------------------------- |
| GET    | `/api/health`                   | Healthcheck                                        |
| GET    | `/api/music/notes`              | Lista as 12 notas ocidentais                       |
| GET    | `/api/music/scales`             | Lista escalas maiores e menores                    |
| GET    | `/api/music/note-to-frequency`  | `?note=A&octave=4` → frequência                    |
| GET    | `/api/music/frequency-to-note`  | `?frequency=440` → nota + cents                    |
| GET    | `/api/music/scale`              | `?root=C&type=MAJOR&note=E` → notas + pertencimento |
| POST   | `/api/exercises`                | Cria exercício com sequência de notas alvo         |
| GET    | `/api/exercises`                | Lista exercícios                                   |
| GET    | `/api/exercises/:id`            | Detalha exercício                                  |
| POST   | `/api/sessions/start`           | Inicia sessão (anônima ou de usuário)              |
| POST   | `/api/sessions/:id/measurements`| Envia uma ou mais medições de pitch                |
| POST   | `/api/sessions/:id/finish`      | Finaliza e calcula o resultado                     |
| GET    | `/api/sessions/:id/result`      | Resultado consolidado (ou prévia, se ativa)        |

### Exemplo de fluxo (critério de sucesso do MVP)

```bash
BASE=http://localhost:3000/api

# 1. Inicia uma sessão anônima em C maior
SID=$(curl -s -X POST $BASE/sessions/start -H 'Content-Type: application/json' -d '{
  "scaleRoot": "C", "scaleType": "MAJOR",
  "targetNotes": [{"note":"C","octave":4},{"note":"E","octave":4},{"note":"G","octave":4}]
}' | jq -r .id)

# 2. Envia medições simuladas de pitch
curl -s -X POST $BASE/sessions/$SID/measurements -H 'Content-Type: application/json' -d '{
  "measurements": [
    {"timestampMs":0,   "frequencyHz":261.63,"detectedNote":"C","detectedOctave":4,"centsDeviation":2,"status":"IN_TUNE"},
    {"timestampMs":500, "frequencyHz":329.63,"detectedNote":"E","detectedOctave":4,"centsDeviation":-4,"status":"IN_TUNE"},
    {"timestampMs":1000,"frequencyHz":392.00,"detectedNote":"G","detectedOctave":4,"centsDeviation":1,"status":"IN_TUNE"},
    {"timestampMs":1500,"frequencyHz":0,"status":"SILENCE"}
  ]
}'

# 3. Finaliza e vê o resultado
curl -s -X POST $BASE/sessions/$SID/finish | jq
```

Resposta (resumida):

```json
{
  "accuracyPercent": 100,
  "timeInTuneMs": 1000,
  "timeTooHighMs": 0,
  "timeTooLowMs": 0,
  "timeSilenceMs": 50,
  "averageDeviationCents": 2.33,
  "maxDeviationCents": 4,
  "noteStability": 97.5,
  "inKey": true,
  "inKeyPercent": 100,
  "summary": "Voce ficou afinado em 100% do tempo com voz. Otima afinacao! Sua nota ficou bem estavel. Voce permaneceu dentro da tonalidade (100%)."
}
```

### O que o status de cada medição significa

`IN_TUNE` · `TOO_LOW` · `TOO_HIGH` · `UNSTABLE` · `SILENCE`.
O front pode enviar o `status` pronto, ou enviar só `frequencyHz` + `targetNote`/`targetOctave`
que o back **deriva** o desvio em cents e o status a partir das tolerâncias da sessão.

### Margem de tolerância (configurável por exercício/sessão)

- `|cents| ≤ toleranceCents` → **afinado** (default `25`)
- `toleranceCents < |cents| ≤ warningCents` → **atenção** (default `50`)
- `|cents| > warningCents` → **desafinado**

---

## Conceitos do domínio

- **Afinação da nota**: compara a frequência detectada com a frequência esperada
  da nota alvo. `1200 * log2(detectada / alvo)` = desvio em **cents** (100 cents = 1 semitom).
- **Referência**: `A4 = 440 Hz`, padrão MIDI (`A4 = 69`).
- **Tom/tonalidade**: no MVP é tratado como o **conjunto de notas permitidas** de uma
  escala (ex.: C maior = C, D, E, F, G, A, B). Se a voz fica fora desse conjunto por
  tempo demais, a sessão é marcada como **fora do tom** (`inKey = false`).
- Bemóis são normalizados para sustenidos (`Db` → `C#`).

---

## Banco de dados

Schema em `prisma/schema.prisma`. Tabelas com **UUID**, `createdAt`/`updatedAt`,
nomes em snake_case. Principais entidades:

`User` · `Exercise` · `ExerciseStep` · `VocalSession` · `TargetNote` ·
`VocalMeasurement` · `SessionResult`.

Preparado para **multiusuário no futuro**, mas sem obrigar login agora:
`VocalSession.userId` é opcional → **sessões anônimas**.

---

## Limitações conhecidas (MVP)

- Sem autenticação/login — sessões são anônimas ou referenciam um `userId` livre.
- Detecção de pitch é responsabilidade do front; o back apenas recebe/normaliza.
- Não há processamento de áudio no servidor, nem upload de áudio.
- "Tonalidade" é só um conjunto de notas permitidas — sem análise harmônica real.
- Sem karaokê, sem separação voz/instrumental, sem identificação de música.
- Cálculo de tempo por status assume amostragem ~regular (gaps grandes são limitados
  por `maxFrameMs`).

---

## Roadmap técnico (futuro, apenas planejado)

- Autenticação + login social
- Histórico por usuário, metas diárias
- Gamificação e ranking
- Modo karaokê
- Upload de áudio
- **Processamento de pitch no servidor** (ver abaixo)
- Detecção automática de melodia
- Separação de voz/instrumental
- Assinatura / SaaS

### Onde as libs de áudio entrariam no futuro

Hoje o back-end **não** usa nenhuma destas libs — a detecção é no cliente. Quando o
processamento server-side / upload de áudio entrar no roadmap, os pontos de extensão são:

| Lib | Tipo | Onde entraria |
| --- | --- | --- |
| **[aubio](https://aubio.org/)** | C/Python — pitch, onset, beat, MIDI | Worker server-side que recebe áudio (upload) e gera `VocalMeasurement` no lugar do front. |
| **[CREPE](https://github.com/marl/crepe)** | Pitch tracker (rede neural) | Serviço Python de alta precisão para análise offline pós-sessão. |
| **[torchcrepe](https://github.com/maxrmorrison/torchcrepe)** | CREPE em PyTorch | Mesma função do CREPE, em pipeline PyTorch/GPU. |
| **[Essentia / Essentia.js](https://essentia.upf.edu/)** | Análise de áudio/música | Extração de features (pitch, ritmo) tanto no Node (Essentia.js/WASM) quanto em batch. |
| **[react-native-pitchy](https://github.com/teerryn/react-native-pitchy)** | Pitch em tempo real (RN) | **Front mobile** — produz as medições enviadas para `/sessions/:id/measurements`. |
| **[@techoptio/react-native-live-pitch-detection](https://www.npmjs.com/package/@techoptio/react-native-live-pitch-detection)** | Frequência/nota/oitava do mic (RN) | **Front mobile** — alternativa para a captura em tempo real. |
| **[react-native-pitch-detector](https://github.com/wcrsdev/react-native-pitch-detector)** | Pitch em tempo real (RN) | **Front mobile** — alternativa para a captura em tempo real. |

A arquitetura já separa **captação** (cliente) de **domínio/métricas** (este back-end),
então adicionar um serviço de análise server-side é incremental: basta uma nova fonte
que crie `VocalMeasurement` para uma sessão.

---

## Estrutura de pastas

```
prisma/
  schema.prisma          # modelo de dados
  seed.ts                # exercícios de exemplo
src/
  main.ts                # bootstrap (helmet, cors, validation, swagger)
  app.module.ts          # módulo raiz (config, logger, throttler, prisma)
  config/                # leitura/parse de variáveis de ambiente
  common/filters/        # tratamento global de erros
  prisma/                # PrismaService + módulo global
  health/                # GET /health
  music/                 # utilitários musicais (+ testes)
  exercises/             # CRUD de exercícios
  measurements/          # normalização + cálculo de métricas (+ testes)
  sessions/              # orquestração das sessões
test/
  sessions.e2e-spec.ts   # integração do fluxo de sessão
  in-memory-prisma.ts    # fake do Prisma para os testes e2e
```

---

## Licença

MIT.
