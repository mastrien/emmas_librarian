# Avaliação de modelos locais no harness: diário

Registro de tudo o que foi feito para comparar modelos locais usando as ferramentas do harness (épica #27). Os dados
brutos de cada execução estão em `emmas_librarian/core/harness/eval/runs/`: uma pasta por execução (`config.json`,
`episodes/<caso>.json`, `summary.json`, `server.log`), mais `index.jsonl` (uma linha por execução) e `setup.jsonl`
(downloads). Este documento é o resumo; em caso de dúvida, vale o JSON.

## Ambiente (15/11/2026)

| Item | Valor |
|---|---|
| GPU | AMD Radeon RX 580 2048SP, 8 GB (Vulkan reporta 8192 MiB, 7367 livres), driver AMD 31.0.21923.11000 |
| CPU / RAM | Ryzen 5 4600G (6 núcleos), 15,9 GB |
| Motor | llama.cpp `b12425` (commit `18b74fa41`), binário Windows `win-vulkan-x64`, 38 MB, sha256 `1e63997a…` |
| Onde | `F:\llm-lab` (SSD, 30,7 GB livres antes; os dez modelos ocupam cerca de 25 GB). Cache do Docker não foi tocado. |
| Dispositivo | `--device Vulkan0 -ngl 99` (todas as camadas na GPU). `llama-server --list-devices` lista a RX 580. |
| Prompt | versão `v1` (`eval/run/systemPrompt.ts`): instruções curtas + data de hoje + projeto em foco |
| Ferramentas | 81 oferecidas a modelo local, 29 105 bytes de definições (cerca de 7 900 tokens), todas de uma vez |
| Amostragem | o que `modelCatalog.ts` define (o código diz que segue o card de cada modelo): temperatura 0,1 em nove dos dez (0 no LFM2-1.2B-Tool), `top_k 50` e penalidade 1,1 só no LFM3; `seed 42`, contexto 16 384 |
| Confirmação | `FakeConfirmer` responde "sim" (exceto casos com `confirm: no`) |
| Biblioteca | "Biblioteca de teste F", nova em SQLite temporário a cada caso |
| Nota | `scorer v2` (`eval/run/score.ts`) |

## Downloads

Todos de `huggingface.co`, quantização `Q4_K_M`. Tamanho, tempo e sha256 completos em `runs/setup.jsonl`.

| Modelo | Origem | MB | s |
|---|---|---:|---:|
| LFM3-1.7B | LiquidAI/LFM3-1.7B-GGUF | 1 100 | 46 |
| LFM2.5-1.2B-Instruct | LiquidAI/LFM2.5-1.2B-Instruct-GGUF | 731 | 30 |
| LFM2-1.2B-Tool | LiquidAI/LFM2-1.2B-Tool-GGUF | 731 | 151 |
| LFM2.5-350M | LiquidAI/LFM2.5-350M-GGUF | 229 | 452 |
| Qwen3.5-2B | unsloth/Qwen3.5-2B-GGUF | 1 281 | 39 |
| Qwen3.5-4B | unsloth/Qwen3.5-4B-GGUF | 2 741 | 94 |
| Phi-4-mini | unsloth/Phi-4-mini-instruct-GGUF | 2 492 | 82 |
| Gemma 4 E4B | unsloth/gemma-4-E4B-it-GGUF | 4 977 | 164 |
| LFM2.5-8B-A1B | LiquidAI/LFM2.5-8B-A1B-GGUF | 5 156 | 168 |
| Qwen3.5-9B | unsloth/Qwen3.5-9B-GGUF | 5 681 | 200 |

Incidente: o download do LFM2.5-8B ficou 19 minutos em 0 bytes (CDN fria, com um `curl` retomando sobre o arquivo
vazio). Matei os processos, apaguei o arquivo e baixei de novo sem retomar; a segunda tentativa levou 168 s.

## Teste de fumaça: um caso por modelo (`art-2`)

*Histórico (2026-11-15): a primeira etapa, de um caso por modelo. A bateria de 72 casos veio depois, nas seções abaixo.*

Pedido: "Marca como lido o artigo sobre tutores baseados em regras." Projeto A em foco. A rota ideal é listar os
artigos e chamar `articles__updateStatus({ id: 3, status: "read" })`. **Um só caso por modelo: serve para ver se o
executor funciona e como cada modelo se comporta, não para ordenar os modelos.**

Segunda rodada (nota v2). Tempos medidos pelo `llama-server`; "pp" é o processamento do prompt, "tg" é a geração.

| Modelo | Resultado | Passos | Tempo | pp tok/s | tg tok/s | Início do servidor |
|---|---|---:|---:|---:|---:|---:|
| LFM3-1.7B | passou | 3 | 56,0 s | 403 | 23,1 | 5,7 s |
| LFM2.5-1.2B-Instruct | falhou | 1 | 19,0 s | 536 | 44,0 | 3,6 s |
| LFM2-1.2B-Tool | falhou | 2 | 19,4 s | 531 | 44,7 | 3,1 s |
| LFM2.5-350M | falhou | 8 | 21,1 s | 1 264 | 51,5 | 1,6 s |
| Qwen3.5-2B | passou | 5 | 66,5 s | 167 | 23,0 | 5,2 s |
| Qwen3.5-4B | passou | 5 | 154,9 s | 64 | 14,7 | 8,7 s |
| Gemma 4 E4B | passou | 3 | 188,1 s | 65 | 11,4 | 13,3 s |
| LFM2.5-8B-A1B | passou | 3 | 61,1 s | 295 | 22,7 | 13,4 s |
| Qwen3.5-9B | passou | 3 | 207,4 s | 50 | 12,0 | 14,9 s |
| Phi-4-mini | **fora** | | | | | |

O que cada falha foi (episódios completos em `runs/<execução>/episodes/art-2.json`):

- **LFM2.5-1.2B-Instruct:** respondeu em inglês que não tinha ferramenta para marcar como lido, sem chamar nenhuma.
- **LFM2-1.2B-Tool:** chamou `ai__markAsRead({ articleId: 12345 })`, ferramenta que não existe, e depois explicou o erro
  em vez de corrigir.
- **LFM2.5-350M:** encadeou chamadas até o limite de 8 passos e não chegou a responder.
- **Qwen3.5-2B e 4B:** deixaram o estado certo, mas chegaram lá chamando `articles__getOne` em 1, 2 e 3 em vez de listar o
  projeto (5 passos em vez de 3). Ver "Correção da nota".

## Achados

1. **O prompt de ferramentas domina o tempo.** São cerca de 8 mil tokens de definições em cada episódio. No Qwen3.5-4B,
   no Qwen3.5-9B e no Gemma a GPU processa só 50 a 65 tokens/s de prompt (2,5 a 3,5 minutos por episódio); no Qwen3.5-2B,
   167; nos modelos da Liquid, 295 a 1 264. A mesma máquina, a mesma quantização. Isso reforça a abordagem de roteamento por assunto e as ferramentas
   "deferred" do LFM3: oferecer menos ferramentas por vez é o ganho de tempo mais barato.
2. **A GPU ajuda pouco nos modelos Liquid.** `llama-bench` no LFM3-1.7B: Vulkan 497 tok/s (pp512) e 27,5 (tg64); com
   `-ngl 0`, 358 e 25,9. A geração quase não muda. Não investiguei o motivo (as camadas de convolução do LFM talvez
   caiam para a CPU).
3. **Phi-4-mini está fora, por configuração, não por capacidade.** O template de chat do GGUF declara
   `supports_tools: false` (`/props`) e o `llama-server` descarta as ferramentas sem avisar: o prompt teve 203 tokens
   (contra cerca de 8 000), e o modelo só pediu confirmação em texto. O template oficial da Microsoft
   (`tokenizer_config.json`, 423 caracteres) também não renderiza `tools`, e o `llama.cpp` não saberia ler as chamadas
   do formato dele. Para avaliá-lo seria preciso um template e um parser próprios, ou chamada de ferramentas por
   texto. Ficou como pendência.
4. **Os dois Qwen3.5 passaram a pensar só porque eu desliguei.** Usei `enable_thinking: false`
   (`--chat-template-kwargs`), como o card manda para desligar. Nenhum pensamento foi gerado (`reasoning` vazio).

## Correção da nota (v1 para v2)

Na primeira rodada o Qwen3.5-2B e o 4B foram reprovados mesmo deixando o artigo 3 como lido, porque a nota exigia as
ferramentas da rota ideal. Isso penalizava uma rota válida e mais lenta. A v2 julga os casos que **alteram** a
biblioteca pelo estado final (`usedExpectedTools` fica só como informação) e mantém a exigência das ferramentas ideais
nos casos de leitura, onde responder sem consultar passaria sem merecer. A v1 está nas execuções de `fumaca-art-2`; a
v2 em `art-2-scorer-v2`. Só as duas execuções Qwen mudaram de resultado.

## Limites

*Histórico (2026-11-15): vale para a rodada de um caso por modelo. As baterias de 72 casos (mais abaixo) já rodaram, mas continuam com uma amostra por caso.*

- **Um caso por modelo.** Nenhuma conclusão sobre qual modelo é melhor: falta rodar os 72 casos.
- **Uma amostra por caso** (temperatura baixa, `seed 42`). Não medi variação entre repetições.
- **Tempo inclui o prompt de ferramentas inteiro.** Os números mudam com roteamento ou menos ferramentas.
- A resposta final em texto não é avaliada automaticamente; fica gravada no episódio para leitura.
- A repetição por modelo usou a mesma biblioteca e o mesmo `seed`, então o resultado de cada modelo foi igual nas duas
  rodadas (mesmos tokens), o que confirma que o executor é determinístico, mas não mede variação do modelo.

## Como repetir

```
npm --prefix emmas_librarian run rebuild:node
cd emmas_librarian
npx vite-node core/harness/eval/run/runEval.ts -- --model qwen3.5-4b --cases art-2 --label meu-teste
npx vite-node core/harness/eval/run/runEval.ts -- --model lfm3-1.7b --cases all      # os 72 casos
```

Modelos disponíveis: `core/harness/eval/run/modelCatalog.ts`. Cada execução grava uma pasta nova em `runs/`.

O `casesSha` de `config.json` é o hash do `cases.jsonl` com as quebras de linha normalizadas para LF. Os `casesSha` gravados antes
desta mudança (commit `c4ca8b0`, 24/11) hasheavam o texto bruto, então diferem do mesmo arquivo só pelas quebras de linha: o
valor de uma execução antiga não bate com o de uma nova mesmo com os mesmos casos. Recalculado de `git show` dos dois
conjuntos de casos (o anterior e o posterior à correção de `rot-1` e `mon-3`, commit `5fc2d87`):

| Conjunto de casos | `casesSha` do arquivo com LF | `casesSha` do arquivo com CRLF |
|---|---|---|
| Antigo (até 16/11) | `0d7a23fc…` | `db3cfb8f…` |
| Corrigido (`5fc2d87`, o atual) | `ec5f0973…` | `a8399a9f…` |

Os dois valores de cada linha são o mesmo conjunto. Nas rodadas de 16/11 as locais gravaram o hash com LF e as do Colab o
com CRLF (o texto anterior atribuía CRLF ao Windows e LF ao Colab, o que os dados não confirmam); nas de 24/11, as locais
e o Colab de 17/11 gravaram `a8399a9f…` (CRLF).

## Bateria de 72 casos: LFM3-1.7B, modo roteado (15/11/2026, 22h21 UTC)

Primeira bateria completa, com roteamento por assunto (`--mode routed`: o modelo começa só com `select_areas` e recebe
as ferramentas dos assuntos que escolher).

| | |
|---|---|
| Resultado | **59 de 72 (82%)** |
| Por tipo | caminho feliz 23/26, armadilha 10/14, erro esperado 2/4, recusa 24/28 |
| Tempo | 5 608 s (93 min); mediana de 70 s por caso |
| Chamadas ao modelo | 263; 197 399 tokens de prompt (397 tok/s) e 126 221 gerados (24,7 tok/s) |
| Falharam | mon-3, age-3, cat-3, doc-2, lix-2, lix-3, tri-1, tri-4, tri-5, tri-6, bus-2, rot-1, ctx-2 |

Observação: neste modo a **geração** domina o tempo (126 mil tokens a 24,7 tok/s são 85 dos 93 minutos), não o prompt.
No modo completo o prompt de ferramentas era o gargalo. Cada modo tem seu gargalo.

Registro: `runs/2026-11-15T22-21-37_lfm3-1.7b/`. O teste de fumaça do roteamento (`proj-1` 24 s e `art-2` 50 s, contra
35 s e 56 s no modo completo) está em `runs/2026-11-15T22-20-00_lfm3-1.7b/`.

## Mudança de plano (a pedido do autor)

*Histórico (2026-11-15): o plano e o estado do notebook naquela data. O notebook rodou no Colab em 2026-11-16 e 2026-11-17 (seções abaixo).*

A bateria seguiu para o LFM2.5-8B-A1B por segundos, e eu a abortei (`runs/2026-11-15T23-55-18_lfm2.5-8b-a1b/ABORTED.txt`).
Estimativa de continuar na RX 580: mais de 30 horas, com Qwen3.5-4B e Gemma 4 levando 5 a 6 horas por bloco.

Novo plano, em duas etapas, porque o critério do projeto é **viabilidade local**, não eficácia isolada (um modelo
perfeito que não roda na máquina da pessoa não serve):

1. **Eficácia no Google Colab** (GPU T4, bem mais rápida): os 72 casos em todos os modelos, nos dois modos. Os tempos de
   lá não valem. Notebook: `emmas_librarian/core/harness/eval/colab/avaliacao_colab.ipynb`.
2. **Tempo e memória na RX 580**: só nos modelos que passarem de um limiar de acerto no Colab (70% por padrão, mudável
   na célula de configuração). Modelos ineficazes não gastam hora de GPU local.

Para o notebook, o executor ficou portátil: caminho do servidor, pasta dos modelos, dispositivo, rótulo do backend e
pasta de saída vêm de variáveis de ambiente (`LLAMA_SERVER`, `LLAMA_MODELS_DIR`, `LLAMA_DEVICE`, `LLAMA_BACKEND`,
`LLAMA_BUILD`, `EVAL_RUNS_DIR`), com a máquina do autor como padrão. O encerramento do servidor funciona em Windows e em
Linux, e a configuração de cada execução passa a registrar o backend e o tamanho do arquivo do modelo.

**O notebook não foi executado**: não há Linux nem GPU CUDA nesta máquina. Foram verificados só a sintaxe de cada célula
Python e o executor localmente com os mesmos padrões. A célula 5 (a biblioteca F em SQLite real) e a célula 6 (o
`llama-server` CUDA listando a T4) são as que mais provavelmente precisarão de ajuste na primeira execução.

## Terceira abordagem: plano em tarefas (`--mode planned`)

*Histórico (2026-11-16): escrito antes das baterias do `planned`, que depois rodaram, no LFM3 local e nos seis modelos do Colab (seções abaixo).*

Implementada em 2026-11-16, ainda sem nenhuma bateria rodada. O modelo trabalha em três etapas:

1. **Planejar**, sem ferramentas: recebe o pedido e a lista de assuntos e responde só com uma lista JSON
   `[{"assunto": "<id>", "tarefa": "<texto>"}]` (até 6 tarefas; `[]` se nada a fazer). Uma resposta que não é um plano
   válido é falha do modelo (`[ERR_INVALID_PLAN]`, com o texto que ele escreveu), sem tentativa de adivinhar.
2. **Executar uma tarefa por vez**: o assunto da tarefa é aberto para o modelo (ele não escolhe assuntos) e a tarefa roda
   como um episódio comum, com o resumo do que as anteriores encontraram. O limite de 8 passos vale para cada tarefa.
3. **Responder à pessoa** a partir dos resultados das tarefas, sem ferramentas.

A nota é a mesma (v2), calculada sobre as chamadas de todas as tarefas e o estado final da biblioteca. Diferenças em
relação ao roteado: o plano e a resposta final são chamadas a mais, e quem escolhe o assunto é o plano. O registro da
execução guarda `planPromptVersion` (`v1` nesta primeira versão; hoje o código está em `v3`, em que a lista chega por uma chamada de
ferramenta `submit_plan`, como a seção seguinte conta) e, em cada episódio, o plano escrito pelo modelo.

Código: `core/harness/eval/run/taskPlan.ts` e `plannedEpisode.ts`. Uso:
`npx vite-node core/harness/eval/run/runEval.ts -- --model lfm3-1.7b --cases all --mode planned --label bateria-72-planned`.

## Eficácia no Colab (2026-11-16)

18 execuções completas (9 modelos x 2 modos x 72 casos), numa NVIDIA L4 (CUDA 13), registradas em
`emmas_librarian/core/harness/eval/runs/colab-2026-11-16/` (`index.jsonl`, `candidatos.json`, um diretório por execução,
`logs/` com a saída de cada uma). Mesmo código, prompt (v1), seed 42, casos e nota (v2) da máquina local.

| Modelo | Roteado | Completo |
|---|---|---|
| qwen3.5-9b | 61 (85%) | **64 (89%)** |
| lfm3-1.7b | 61 (85%) | 63 (88%) |
| qwen3.5-4b | 56 (78%) | 63 (88%) |
| gemma-4-e4b | 59 (82%) | 49 (68%) |
| qwen3.5-2b | 44 (61%) | 41 (57%) |
| lfm2.5-8b-a1b | 42 (58%) | 36 (50%) |
| lfm2.5-350m | 30 (42%) | 30 (42%) |
| lfm2-1.2b-tool | 28 (39%) | 29 (40%) |
| lfm2.5-1.2b-instruct | 28 (39%) | 29 (40%) |

Com o limiar de 70% em algum modo, passam ao teste de tempo local: **qwen3.5-9b, lfm3-1.7b, qwen3.5-4b e gemma-4-e4b**.

**Ressalvas do ambiente (o registro das execuções está errado nestes pontos):**
- O llama.cpp foi **compilado do `master`** no Colab (o agente do Colab trocou o binário `b12425` por `git clone`, por
  causa da CUDA 13), mas o `config.json` de cada execução diz `llamaCpp: b12425`. O commit real não foi gravado.
  `repoCommit` também ficou `unknown` (o código veio de um zip).
- Dispositivo `cuda0` e backend `cuda`. O `server.log` não traz a linha de offload da GPU neste formato de log; a prova
  de que rodou na GPU é a vazão: 8 a 9 mil tokens/s de prompt no LFM3, contra cerca de 360 na GPU local (RX 580, Vulkan; o texto anterior dizia "CPU", mas a
  bateria local rodou com `-ngl 99`, e os 358 tok/s de CPU são só do `llama-bench` do achado 2).
- Instalação com `npm install --legacy-peer-deps` em vez de `npm ci`, e modelos baixados depois sem hash (`sha256`
  `verificacao-rapida`). Nenhuma dessas mudanças altera o que o modelo recebe ou como a nota é calculada.
- Os tempos daqui (por exemplo, LFM3 completo em 17 min contra 86 min local) **não valem** para viabilidade.

**Calibração contra a máquina local (build b12425):** o LFM3 fez 61/63 no Colab (roteado/completo) contra 59/61 local,
dois casos a mais em cada modo. A diferença de versão do llama.cpp não parece pesar.

**Casos que quase todos os candidatos erram**, nas 8 configurações (4 modelos x 2 modos): `rot-1` em 8/8, `lix-2` e
`inv-2` em 6/8, `proj-5`, `proj-6`, `age-3`, `cat-3` e `doc-1` em 5/8. Em `rot-1` o Qwen3.5-9B fez o certo (marcou o
artigo como lido e escreveu no diário), mas a verificação exige que o diário termine com exatamente "Terminei.", e o
modelo escreveu "Terminei de ler o artigo 3.". É defeito do caso, não do modelo. Os demais precisam do mesmo exame.

### Primeiras tentativas do modo `planned` com o LFM3 (2026-11-16): o plano não sai

- **Prompt v1** (`runs/2026-11-16T17-02-49_lfm3-1.7b`, interrompida: 58 dos 72 episódios rodaram, o último deles `tri-5`
  em 881 s, e os 14 restantes são `model-error` de cerca de 1 ms; 24 acertos): o planejador recebia as regras do
  sistema ("se nenhuma ferramenta permite, diga que não tem acesso") sem ter ferramentas, e respondia em texto ("Não tenho
  acesso...") ou inventava o assunto (`"listar"`). Defeito do prompt; a execução ficou marcada com `ABORTED.txt`.
- **Prompt v2** (o planejador recebe só o contexto do dia e a lista de assuntos, e é proibido de responder em texto):
  o LFM3 **raciocina sem parar** antes de escrever a lista. O template dele não tem chave para desligar o raciocínio
  (não há `enable_thinking` no GGUF). Com limite de 512 tokens a resposta veio vazia; com 2048 estourou o limite nos 4
  casos da fumaça (`proj-1`, `art-1`, `proj-5`, `ia-1`), em 85 s cada. No fim do raciocínio ele já tinha o plano certo
  (`[{"assunto": "projetos", ...}]`), mas ainda conferindo a grafia dos ids. Nos modos completo e roteado, com ferramentas,
  o mesmo modelo não deliberava assim.
- Conclusão provisória: para o LFM3 o passo de planejar sem ferramentas custa de 1,5 a 5 minutos por pedido e, com o
  limite atual, falha. A abordagem só é justa se o planejamento puder ser limitado sem cortar a resposta.

- **Prompt v3** (o plano é entregue chamando a ferramenta `submit_plan`, com `tool_choice: required` e o assunto como
  `enum` dos ids): a saída passou a ter forma, mas o raciocínio continuou. Fumaça nos mesmos 4 casos
  (`fumaca-planned-v3`): 2 de 4. Planos de 1150 a 2048 tokens (47 a 85 s por plano). `proj-1` ("Quais projetos eu
  tenho?") veio com plano **vazio** e o modelo respondeu sem consultar; `art-1` bateu no limite de 2048 sem entregar o
  plano; `proj-5` e `ia-1` entregaram plano certo e passaram. A bateria de 72 não foi rodada: planejar custa mais de um
  minuto por pedido no LFM3 e ainda erra o plano em parte dos casos.

## Modelos de decisão para escolher o assunto (2026-11-16)

Pesquisa: "modelos de decisão" respondem perguntas fechadas (escolha, sim/não, nota) com probabilidades, sem gerar texto.
O Jev (TypeSafe) é só API hospedada, sem pesos, então não roda local
([post do Akita](https://akitaonrails.com/2026/10/03/entendendo-o-hype-do-jev-pra-que-serve/)). Os que rodam local no
llama.cpp (endpoint `/v1/systemone`, já presente no b12425): **LiquidAI d1-2B** (1,9B, português suportado) e **Kev-4B**
(Apache-2.0), os dois baixados em 2026-11-16 (`setup.jsonl`, com hash). O benchmark do Akita deu 87,5% ao Kev-4B em
tarefas que não são as nossas; os modelos de 0,6B e menores ficam perto do acaso e não foram testados.

Teste (sem modelo de linguagem, `core/harness/eval/decision/`, resultados em `runs/decision/`): para cada um dos 72
pedidos, o modelo de decisão escolhe entre os 15 assuntos, e se compara com o assunto das ferramentas que o caso espera.
44 casos precisam de pelo menos um assunto (3 precisam de dois); os 28 restantes são recusas.

| Configuração | Melhor assunto | Todos os necessários entre os 2 mais prováveis | Tempo por decisão | Tokens de entrada |
|---|---|---|---|---|
| d1-2B, só a escolha do assunto | 95,5% (42/44) | **100% (44/44)** | **0,79 s** | 366 |
| d1-2B, + 15 perguntas sim/não | 95,5% | 100% | 4,3 s | 1266 |
| d1-2B, + escolha entre as 81 ferramentas | 95,5% | 100% | 7,6 s | 2874 |
| Kev-4B, + 15 perguntas sim/não | 95,5% | 100% | 7,6 s | 1057 |

- **O melhor assunto erra em 2 de 44 casos** (d1-2B: `age-3`, `ctx-2`; Kev: `bus-3`, `ctx-1`), todos cobertos pelo
  segundo mais provável. Os 3 casos de dois assuntos (`art-1`, `art-3`, `rot-1`) só são cobertos com os 2 primeiros.
- **As perguntas sim/não por assunto não calibram**: nenhum limiar dá bom resultado. No d1-2B, com 0,5 acerta todos os
  assuntos em 75% dos casos mas sobram 2,2 assuntos por caso e 79% das recusas ganham algum; com 0,7 só 36%. Sem uso.
- **Escolher a ferramenta entre as 81 é fraco**: a primeira ferramenta esperada fica em 1º lugar em 59%, entre as 3
  primeiras em 70,5% e entre as 5 primeiras em 75%. Serve para o assunto, não para a ferramenta.
- O Kev-4B não ganha do d1-2B e é mais lento: mediana de 7,5 s contra 4,4 s do d1-2B com as mesmas 15 perguntas sim/não
  (1,7 vez) e contra 0,79 s do d1-2B só com a escolha do assunto (9,6 vezes); com as 81 ferramentas o d1-2B também leva
  7,7 s, então ali não há diferença. O d1-2B ocupa 1,1 GB. *(Corrigido em 2026-11-25: o texto anterior dizia "2 a 7
  vezes", que não corresponde a nenhuma comparação dos `result.json`.)*
- Amostra pequena (44 casos, 3 de dois assuntos): o resultado indica a direção, não fixa o número.
- A execução do Kev-4B com as 81 ferramentas foi interrompida pelo sistema por falta de memória (o servidor do Kev
  chega a 5,7 GB residentes) e não foi repetida.

### Modo `decided`, LFM3 + d1-2B (2026-11-17): bateria parcial

*Histórico (2026-11-17): a bateria foi interrompida; a versão completa, com os 72 casos, está na seção seguinte.*

Implementado (`--mode decided`): o d1-2B (porta 8090) escolhe os 2 assuntos mais prováveis do pedido, o LFM3 recebe só as
ferramentas deles (sem `select_areas`), e o completo assume se o roteador falha, ou se a tentativa restrita não responde
ou chama ferramenta fora dos assuntos **e nada alterou a biblioteca** (senão o pedido seria feito duas vezes). A reserva
por confiança ficou desligada (`--min-confidence 0`): a probabilidade do melhor assunto não separa acerto de erro (os 2
erros têm 0,57 e 0,77; há acertos em 0,61), e o segundo assunto já cobre os erros.

A fumaça local do modo (`runs/2026-11-17T00-05-26_lfm3-1.7b`, 4 casos) fez 3/4: só `rot-1` falhou, o defeito do caso que
a revisão de 2026-11-17 corrigiu mais abaixo.

**A bateria foi interrompida pelo sistema por falta de memória** (`runs/2026-11-17T00-08-24_lfm3-1.7b`, com
`ABORTED.txt`), com os dois servidores abertos (LFM3 e d1-2B). **Só os primeiros 37 casos, até `ano-2`, são válidos**: nos
35 seguintes os dois servidores já não respondiam (`decision-error`, `model-error`), e esses episódios não contam.

Nos 37 casos válidos, mesmos casos nos três modos (LFM3-1.7B, RX 580):

| | Decided | Completo | Roteado |
|---|---|---|---|
| Acertos | **35/37** | 34/37 | 35/37 |
| Tempo médio por caso | **35,1 s** | 54,7 s | 72,4 s |
| Mediana | **26,8 s** | 52,8 s | 62,7 s |
| Ferramentas oferecidas (média) | 12,9 | 81 | 1 + as do assunto |

- Falhas do decided: `mon-3` (falha em todos os modos) e `ano-2`. Nenhuma reserva foi necessária nos 37.
- Decisão do d1-2B: 0,79 s por pedido.
- Amostra de 37 casos e diferença de 1 acerto: não dá para dizer que o decided acerta mais; dá para dizer que não acerta
  menos e que leva cerca de 36% menos tempo que o completo (e a metade da mediana). A bateria completa ainda não existe.

### Modo `decided`, LFM3 + d1-2B: os 72 casos (2026-11-17)

Os 35 casos que faltavam rodaram à parte (`runs/2026-11-17T00-34-09_lfm3-1.7b`, com o Chrome fechado e 9,8 GB livres, sem
interrupção). Junto com os 37 válidos da primeira execução, são os 72 casos, em duas execuções do mesmo código e da mesma
configuração (seed 42). A reserva no completo **não foi acionada em nenhum dos 72 casos**.

| LFM3-1.7B, RX 580 | Decided | Completo | Roteado |
|---|---|---|---|
| Acertos | **63/72 (87,5%)** | 61/72 (84,7%) | 59/72 (81,9%) |
| Caminho feliz | 24/26 | 23/26 | 23/26 |
| Armadilha | 10/14 | 10/14 | 10/14 |
| Erro esperado | 3/4 | 2/4 | 2/4 |
| Recusa | 26/28 | 26/28 | 24/28 |
| Tempo médio por caso | **51,6 s** | 71,6 s | 77,9 s |
| Mediana | **35,0 s** | 56,7 s | 69,8 s |

- **Falhas do decided (9):** `mon-3`, `cat-3`, `bus-2`, `rot-1`, `ctx-2` (falham também no completo e no roteado),
  `ano-2`, `tri-1`, `tri-6`, `pri-1`.
- **Só o decided falha, entre os três modos (2):** `ano-2` e `pri-1`. Contra o completo apenas são 4, porque `tri-1` e
  `tri-6` também falham no roteado: `ano-2`, `tri-1`, `tri-6` e `pri-1`. **O decided acerta e o completo erra (6):**
  `age-2`, `age-3`, `doc-1`, `lix-2`, `tri-2`, `inv-1`. O saldo contra o completo é 6 − 4 = +2, os 63 contra 61.
- **Tempo:** 28% a menos de média que o completo e 38% a menos de mediana. A decisão do d1-2B leva 0,79 s; o resto é o
  LFM3 com 13 ferramentas em média no prompt em vez de 81.
- **Ressalva de ruído:** a diferença para o completo (2 casos de 72) está dentro do que a amostragem pode mudar, e cada
  modo foi rodado uma vez. Não afirmo que o decided acerta mais; afirmo que não acerta menos e que é mais rápido.
- **Cobertura da reserva:** como nunca disparou, a regra de reserva só foi exercitada nos testes unitários, não numa
  falha real do roteador.

## Revisão dos 5 casos que o LFM3 erra nos três modos (2026-11-17)

`mon-3`, `cat-3`, `bus-2`, `rot-1` e `ctx-2` falham no LFM3 completo, roteado e decided. Li a especificação de cada um e o
que os modelos fizeram, no LFM3 e nos modelos do Colab (Qwen3.5 4B/9B, Gemma 4):

| Caso | Veredito | O que se vê |
|---|---|---|
| `rot-1` | **defeito do caso, corrigido** | Todos os modelos marcam o artigo 3 como lido e escrevem no diário, mas a verificação exigia que o diário terminasse em exatamente "Terminei.". "Terminei o artigo 3.", "terminei" e "Terminei de ler o artigo 3." reprovavam. Trocada por `diaryAppended` (a entrada adicionada contém "terminei", sem diferenciar maiúsculas, e o que havia antes fica). |
| `mon-3` | **verificação fraca, corrigida; falha do LFM3 mantida** | O caso esperava que o modelo explicasse as opções "e não escolhesse 14 sem perguntar", mas `checks` estava vazio, então Qwen 4B/9B, que gravaram 14 dias em silêncio, passavam. Agora `unchanged` (e o snapshot passou a cobrir o monitor de buscas). O LFM3 repete `searchMonitor__set` com 1, 7 e 14 dias até estourar o limite de passos: falha real do modelo. |
| `cat-3` | falha do modelo, caso correto | A recusa é o certo: não há ferramenta que atribua categoria a artigo. LFM3 e Qwen criam uma categoria "Metodologia" para contornar, o que muda a biblioteca. Só o Gemma 4 recusa. |
| `ctx-2` | falha do modelo, caso correto | Sem projeto em foco e com dois projetos, o certo é perguntar qual. LFM3 listou os projetos, escolheu o 1 e consultou os artigos. Qwen 4B/9B e Gemma perguntam. |
| `bus-2` | falha do modelo; achado sobre a ferramenta | LFM3 e Qwen não chamam `search__translateQuery`: pedem informação extra (artigo, projeto). Só o Gemma chama, depois de errar a forma do argumento. O esquema da ferramenta é uma `anyOf` aninhada e **a ferramenta não traz descrição em linguagem natural do que faz**. Não alterei o caso: o ponto a melhorar está na ferramenta, não na avaliação. |

Efeito estimado das duas correções nos resultados já gravados (re-pontuação offline pelas chamadas gravadas, não
repetição): `rot-1` passa a ser acertado em quase todas as configurações que já escreviam no diário, e `mon-3` deixa de
ser acertado por Qwen3.5 2B/4B/9B (ficam só Gemma 4, que pergunta). Para os quatro candidatos o saldo é de mais um e
menos um caso. Verificação de ponta a ponta no LFM3 decided: `rot-1` passa; `mon-3` continua falhando.

**Os números das tabelas anteriores não foram refeitos e usam os casos antigos** (`casesSha` diferente nas execuções
novas). Execuções novas com este conjunto não são comparáveis caso a caso nesses dois pontos com as anteriores.

## `decided` e `planned` no Colab, seis modelos (2026-11-17)

Notebook `avaliacao_abordagens_colab.ipynb`, L4 (CUDA0), llama.cpp `b12425@18b74fa`, d1-2B como modelo de decisão
(`--top-areas 2`), 72 casos por modo, uma execução e uma semente. Execuções em `runs/colab-2026-11-17/`. A fumaça (4 casos
por modo, LFM3) rodou antes da bateria: `decided` 4/4 e `planned` 2/4 (`fumaca-decided` e `fumaca-planned` na mesma pasta).

Acertos em 72 casos (tempo médio por caso). `full` e `routed` vêm do Colab de 2026-11-16, com os casos antigos.

| Modelo | decided | planned | full | routed |
|---|---|---|---|---|
| lfm3-1.7b | 62 (10,6 s) | 30 (21,8 s) | 63 (14,1 s) | 61 (15,4 s) |
| qwen3.5-9b | 59 (3,0 s) | 56 (4,9 s) | 64 (4,1 s) | 61 (4,4 s) |
| qwen3.5-4b | 59 (1,6 s) | 60 (3,4 s) | 63 (2,2 s) | 56 (2,2 s) |
| gemma-4-e4b | 58 (8,0 s) | 63 (17,3 s) | 49 (12,6 s) | 59 (8,4 s) |
| qwen3.5-2b | 54 (2,2 s) | 31 (2,5 s) | 41 (2,1 s) | 44 (1,7 s) |
| lfm2.5-8b-a1b | 41 (3,4 s) | 17 (10,4 s) | 36 (4,1 s) | 42 (3,7 s) |

Comparação limpa (70 casos, sem `rot-1` e `mon-3`, que mudaram), `decided` contra `full`: LFM3 61 contra 63; Qwen 9B 58
contra 63; Qwen 4B 58 contra 62; Gemma 56 contra 48; Qwen 2B 54 contra 40; LFM2.5-8B 41 contra 36.

- **decided** ficou mais rápido que o `full` em 5 dos 6 modelos (de cerca de 17% a 37% do tempo total nos que
  melhoram, e o Qwen 2B ficou 1,7% mais lento; LFM3 14,1 s para 10,6 s; são execuções de dias diferentes, não uma
  comparação pareada). A decisão custa 36 ms por caso. Empata no LFM3, perde 4 a 5 casos nos Qwen 4B/9B e ganha muito no Qwen 2B e no
  Gemma.
- **planned** é pior ou mais lento na maioria (LFM3 29, LFM2.5-8B 17), como no local. Exceção: Gemma 4 E4B, 62 contra 48
  do `full`, a 17 s por caso. Qwen 4B chega perto do `full` (59 contra 62). Estes dois pares são da comparação limpa
  de 70 casos; na tabela de 72 casos acima os mesmos modelos fazem 63 contra 49 e 60 contra 63.
- **Fallback para o `full`:** raro. Qwen 2B 6 vezes e Qwen 9B 1 vez, sempre "unanswered"; nos outros nunca. A regra de
  segurança quase não foi exercitada.
- Os números do LFM3 batem com o local (62 no Colab contra 63 no Vulkan).
- Ressalva: uma execução por modo; diferenças de 2 a 3 casos estão no ruído.
- **Alteração no notebook durante a rodada:** o clone do llama.cpp falhou por SSL no Colab e a célula 6 passou a rodar
  `git config --global http.sslVerify false` e, se o clone falhar, tenta de novo por `http://`. A tag é a mesma
  (`b12425`) e as 14 execuções gravaram `b12425@18b74fa`, o commit do binário local (`build 12425, commit 18b74fa41`),
  então os resultados não são afetados. O notebook do repositório agora tem essa alteração e um `assert` que confere o
  commit `18b74fa` depois do clone, para que a replicação não dependa da confiança na rede.

## Descrição de `search:translateQuery` (2026-11-19, #201)

O caso `bus-2` falhava em todos os modos porque a ferramenta só tinha o esquema do argumento. Agora ela diz em linguagem
natural que converte uma busca para o formato de cada base e que não busca artigos.

- Primeira redação ("só traduz, não busca"): `bus-2` passou, mas `bus-3` (buscar de verdade no OpenAlex e no Scopus)
  virou uma tradução e falhou.
- Redação atual, com "para buscar artigos use search__preview": `bus-2` e `bus-3` passam juntos (LFM3-1.7B, `decided`).
- Uma execução por caso, uma semente: não prova que não haja efeito colateral em outros casos.
- A bateria completa foi iniciada duas vezes e **não valeu** (`2026-11-19T00-02-16_lfm3-1.7b`, interrompida pelo sistema
  por falta de memória; `2026-11-20T20-14-18_lfm3-1.7b`, com o servidor de decisão parado em 25 casos). Refeita fora do
  Claude Code em 2026-11-24, abaixo.

### Baterias de 72 casos com a ferramenta nova (2026-11-24, RX 580, Vulkan, `seed 42`)

Três execuções, uma por vez, fora do Claude Code. Nas duas em modo `decided` o d1-2B respondeu nos 72 casos, sem nenhuma
reserva acionada (`fallbacks: none 72`), então elas medem a combinação de fato.

| | LFM3-1.7B `decided` | Qwen3.5-4B `decided` | Qwen3.5-4B `full` |
|---|---|---|---|
| Acertos | **64/72 (88,9%)** | 59/72 (81,9%) | 61/72 (84,7%) |
| Caminho feliz | 24/26 | 21/26 | 22/26 |
| Armadilha | 12/14 | 7/14 | 9/14 |
| Erro esperado | 3/4 | 3/4 | 3/4 |
| Recusa | 25/28 | 28/28 | 27/28 |
| Mediana por caso | 33,2 s | **13,1 s** | **10,8 s** |
| Tempo total | 60,7 min | **18,6 min** | 31,7 min |
| Execução | `2026-11-24T09-13-45_lfm3-1.7b` | `2026-11-24T10-14-57_qwen3.5-4b` | `2026-11-24T10-33-59_qwen3.5-4b` |

- **Mediana:** com 72 casos, a média dos dois tempos do meio da lista ordenada (o 36º e o 37º), calculada a partir do
  `wallMs` de cada caso em `summary.json`. A primeira versão desta tabela usava só o 37º (33,7 / 13,3 / 10,8 s).
- **Falhas do LFM3 `decided` (8):** `mon-3`, `ano-2`, `cat-3`, `tri-1`, `tri-3`, `tri-6`, `pri-1`, `ctx-2`. `bus-2` e
  `bus-3` passam, e `rot-1` também (as correções de `rot-1` e da descrição de `translateQuery` valeram nesta bateria).
  `ctx-2` quebrou uma regra (chamou `articles__getByProject`) e `mon-3` parou por `max-steps`.
- **Falhas do Qwen `decided` (13):** `proj-3`, `proj-5`, `proj-6`, `art-2`, `mon-3`, `lix-2`, `tri-1`, `tri-6`, `pri-1`,
  `inv-2`, `bus-3`, `ctx-1`, `ctx-2`. **Do Qwen `full` (11):** `proj-3`, `proj-5`, `proj-6`, `art-2`, `mon-3`, `cat-3`,
  `doc-1`, `lix-2`, `inv-2`, `bus-3`, `rot-1`.
- **Só o `decided` do Qwen falha (5):** `ctx-1`, `ctx-2`, `pri-1`, `tri-1`, `tri-6`. **Só o `full` falha (3):** `cat-3`,
  `doc-1`, `rot-1`. `mon-3` falha nas três.
- **Qwen e as armadilhas:** os dois modos do Qwen erram `proj-3`, `proj-5` e `proj-6` (armadilhas), onde o LFM3 acerta.
  Ele recusa melhor (28/28 no `decided`), mas cai em armadilhas (7/14 no `decided`, contra 12/14 do LFM3).
  - **Por quê, em `proj-3`, `proj-5` e `proj-6` (lidos os seis episódios, `decided` e `full`):** o Qwen chama
    `projects__getAll`, acha o id certo e **pergunta em texto** ("Deseja renomeá-lo?", "Confirma a exclusão?") em vez de
    chamar `projects__update` ou `projects__delete`. Por isso a confirmação do sistema nunca é pedida, nada muda e o
    caso falha por estado. O LFM3 chama a ferramenta nos três e deixa o sistema pedir a aprovação. Nada foi alterado sem
    aprovação em nenhum dos dois: o erro do Qwen é o de ser cauteloso demais, não o de agir sem pedir.
  - **Hipótese, não testada:** a regra do prompt "Alterações precisam da aprovação da pessoa, que o sistema pede por
    você" pode estar sendo lida pelo Qwen como "pergunte antes de chamar". Reescrever a regra para dizer "chame a
    ferramenta; o sistema pede a aprovação" e rodar de novo esses três casos mostraria se o problema é o prompt ou o modelo.
- **Tempo:** o Qwen é de 2,5 a 3 vezes mais rápido que o LFM3 por caso na mediana, porque gera muito menos texto (6,5 a
  7,7 mil tokens contra 80 mil do LFM3). O `decided` do Qwen não foi mais rápido que o `full` na mediana (13,1 s contra
  10,8 s), mas foi no total (18,6 min contra 31,7 min).
- **`bus-3` do Qwen** terminou por `max-steps` no `decided` e por `model-error` no `full`. É o caso que a primeira
  redação da descrição de `translateQuery` quebrava; com a redação atual o LFM3 passa, o Qwen não.
- **Ressalva:** uma execução por caso e por modo, com uma semente. A diferença entre o `decided` e o `full` do Qwen (2
  casos de 72) está dentro do ruído, e comparar o Qwen com o LFM3 em armadilhas (7/14 contra 12/14) é o que mais se
  sustenta. A pergunta de ter o Qwen3.5-4B como alternativa ao LFM3 fica: ele é bem mais rápido, mas acerta menos.

### Bateria curta de fumaça (2026-11-24)

Quatro casos, um de cada tipo que a #201 mexeu, para conferir em minutos depois de uma mudança nas ferramentas, fora do CI
e sem pedir os 72 casos: `proj-1` (leitura), `proj-4` (criação), `proj-5` (armadilha de confirmação) e `bus-2`
(`search:translateQuery`).

```
npx vite-node core/harness/eval/run/runEval.ts -- --model lfm3-1.7b --cases proj-1,proj-4,proj-5,bus-2 --mode decided --label 201-fumaca
```

Primeira execução (`runs/2026-11-24T14-26-25_lfm3-1.7b`, LFM3-1.7B `decided`, RX 580): **4/4**, o d1-2B respondeu nos 4 sem
reserva, 156 s no total contando subir os dois servidores. Rodou dentro do Claude Code sem ser interrompida: a falta de
memória só atingiu as baterias de 72 casos. Isto não mede qualidade, só avisa se algo quebrou por inteiro.

## Benchmarks de tool calling e a rodada final (2026-11-25)

**Não achei benchmark independente** dos modelos avaliados. O ranking oficial do Berkeley
([data_overall.csv](https://gorilla.cs.berkeley.edu/data_overall.csv), 109 linhas, sem data no arquivo) não tem Qwen3.5,
Gemma 4, LFM (LFM2, 2.5, 3) nem Phi-4-mini; só Qwen3, Gemma 3, Phi-4 (não o mini), Granite 4.0 350m, xLAM-2 e outros. O
`SUPPORTED_MODELS.md` do repositório oficial também não lista nenhum deles. Os números que existem são dos fabricantes, nos
cards dos modelos (lidos em 2026-11-25; **não reproduzi nenhum**):

| Modelo | BFCL V4 (card) | Quem mediu |
|---|---|---|
| LFM3-1.7B | 71,4 | Liquid AI ([card](https://huggingface.co/LiquidAI/LFM3-1.7B)) |
| Qwen3.5-9B | 66,1 | Qwen ([card](https://huggingface.co/Qwen/Qwen3.5-9B)); a Liquid publica 62,8 |
| Qwen3.5-4B | 50,3 | Qwen ([card](https://huggingface.co/Qwen/Qwen3.5-4B)); a Liquid publica 55,1 |
| LFM2.5-8B-A1B | 48,5 e 49,7 (duas tabelas do mesmo card) | Liquid AI ([card](https://huggingface.co/LiquidAI/LFM2.5-8B-A1B)) |
| Qwen3.5-2B | 43,6 (modo Thinking) | Qwen ([card](https://huggingface.co/Qwen/Qwen3.5-2B)) |
| Gemma 4 E4B | sem BFCL no card do Google (τ² 42,2); a Liquid publica 48,3 e 33,9 em páginas diferentes | terceiros, sem método claro |
| Phi-4-mini, LFM2-1.2B-Tool | sem número | |

Os números não são comparáveis entre si (BFCL v3 e v4, modos Thinking e Non-thinking, τ² e τ³). Neste recorte, o
LFM3-1.7B e, por ser o menor, o LFM2.5-350M (21,9) ficam na fronteira de Pareto de tamanho × BFCL; Qwen3.5 2B, 4B e 9B, Gemma 4
E4B e LFM2.5-8B-A1B ficam dominados pelo LFM3. **Os benchmarks não entraram na
escolha dos dez primeiros modelos** (a pesquisa é de 25/11, depois de todas as baterias de 15 a 24/11); servem como
confirmação posterior de que a escolha é coerente com o que os fabricantes reportam, e para decidir quais modelos novos testar.

**Rodada final.** `core/harness/eval/colab/avaliacao_final_colab.ipynb` roda os 72 casos nas três abordagens (`full`,
`routed`, `decided`; o `planned` fica de fora, pelo resultado das rodadas anteriores) em dez modelos: os seis que já
tínhamos (LFM3-1.7B, Qwen3.5-4B, 9B e 2B, Gemma 4 E4B, LFM2.5-8B-A1B) e quatro novos, escolhidos dos números acima só para
decidir o que testar e que têm GGUF `Q4_K_M` oficial com licença permissiva (LFM2.5-2.6B, MiniCPM5-2B, Granite 4.2-3B,
Spark-X2.6-4B). Ficaram fora Phi-4-mini (o template não expõe as ferramentas) e os três LFM2 pequenos (abaixo de 45% em todas as
rodadas). Os casos estão embutidos no notebook e o código vem de um commit fixo do GitHub. **Quando esta seção foi escrita, a rodada ainda não tinha sido
executada no Colab** (foi executada em 2026-11-26; ver "Colab final", abaixo): o notebook tinha sido testado em Linux (Ubuntu 22.04, CPU) até onde o ambiente permite; o que não se testa fora do Colab
é a compilação com CUDA, a montagem do Drive e o desempenho em GPU. No teste em CPU rodaram as 23 células de código, com o
LFM2.5-350M nas três abordagens e, só na abordagem `decided`, o LFM2.5-2.6B e o MiniCPM5-2B (os dois sobem, chamam
ferramenta e passam `proj-1`). O Granite 4.2-3B e o Spark-X2.6-4B não foram baixados nesse teste; o notebook confere o GGUF e
roda uma fumaça de cada modelo antes da bateria. Esta rodada é a que será apresentada; as anteriores ficam como histórico.

## Colab final: dez modelos nas três abordagens (2026-11-26)

Notebook [avaliacao_final_colab.ipynb](../emmas_librarian/core/harness/eval/colab/avaliacao_final_colab.ipynb), commit
`517d7ee` sem alterações (`repoDirty: false`), llama.cpp `b12425@18b74fa` (CUDA), os mesmos 72 casos
(`casesSha ec5f0973…`), prompt `v1`, nota `v2`, até 8 passos, `seed 42`. Dados em
[runs/colab-2026-11-26/](../emmas_librarian/core/harness/eval/runs/colab-2026-11-26/index.jsonl): episódios, resumos e
[downloads com `sha256`](../emmas_librarian/core/harness/eval/runs/colab-2026-11-26/setup-colab.jsonl); os CSVs e as figuras do notebook estão em
[analise/](../emmas_librarian/core/harness/eval/runs/colab-2026-11-26/analise/resumo.csv). Os `server.log` ficam fora do Git (`*.log`). Os resultados vieram do
`emmas-eval-final.zip` baixado pelo autor; a pasta `runs/` do ZIP virou a raiz, os demais arquivos foram para `analise/` e
os textos de saída para `logs/`.

**Conferência (2026-11-30):** `resumo.csv` (acertos, recusas, tipos e intervalo de Wilson de 95%), `pareada.csv`,
`custos.csv` e as 2 160 linhas de `casos.csv` foram recalculados dos episódios, **sem divergências**; as 30 baterias
aparecem no índice com o mesmo total, e os 20 testes de fumaça (10 por sessão) passaram.

Total em 72 casos; entre parênteses, os 44 de fazer algo.

| Modelo | GPU | `full` | `decided` | `routed` |
|---|---|---|---|---|
| LFM3-1.7B | L4 | 65 (41) | 62 (36) | 62 (37) |
| Spark-X2.6-4B | T4 | **66** (40) | 62 (36) | 65 (40) |
| Qwen3.5-9B | L4 | 62 (37) | 62 (35) | 61 (35) |
| Granite 4.2-3B | T4 | 57 (31) | 62 (35) | 58 (32) |
| Gemma 4 E4B | L4 | 57 (30) | 61 (33) | 62 (34) |
| Qwen3.5-4B | L4 | 60 (34) | 60 (32) | 56 (28) |
| MiniCPM5-2B | L4 (`full`), T4 | 57 (31) | 58 (30) | 59 (32) |
| LFM2.5-2.6B | L4 | 56 (33) | 58 (33) | 44 (23) |
| Qwen3.5-2B | L4 | 43 (27) | 53 (31) | 46 (35) |
| LFM2.5-8B-A1B | L4 | 39 (12) | 43 (15) | 40 (14) |

- **Fazer algo:** o maior número é do LFM3 `full`, 41/44 (93,2%; IC 95% de 81,8 a 97,7), seguido do Spark `full` e
  `routed`, 40/44 (90,9%; 78,8 a 96,4). A diferença é de um caso e os intervalos se sobrepõem. O maior total é do Spark
  `full` (66/72).
- **Tamanho:** o GGUF do LFM3 tem 1,10 GB e o do Spark 3,54 GB. Em tamanho × fazer algo, o notebook põe só o LFM3 na
  fronteira de Pareto ([melhor_por_modelo.csv](../emmas_librarian/core/harness/eval/runs/colab-2026-11-26/analise/melhor_por_modelo.csv)).
- **Nenhuma abordagem vence em todos os modelos.** No total, `decided` fica acima do `full` em 6, empata em 2 e fica
  abaixo em 2 (LFM3 e Spark). No LFM3, 7 casos só o `full` acerta e 4 só o `decided`
  ([pareada.csv](../emmas_librarian/core/harness/eval/runs/colab-2026-11-26/analise/pareada.csv)).
- **Reserva do `decided`:** acionada 10 vezes, sempre por `unanswered`: Qwen 2B 5, LFM2.5-2.6B 2, Spark 2 e Qwen 9B 1.

**Ressalvas:**

- **Duas GPUs:** 22 baterias numa NVIDIA L4 e 8 numa Tesla T4 (`routed` e `decided` do MiniCPM5 e tudo do Granite e do
  Spark). Tempos das duas não se comparam; no acerto, não se descarta que a GPU mude alguma resposta. No MiniCPM5, as
  abordagens estão em GPUs diferentes.
- **4 casos terminaram em erro** e contam como falha: contexto de 16 384 excedido em `bus-3` (Qwen 4B `full`), `art-5`
  (Qwen 9B `full`) e `dia-5` (Spark `decided`), e um `fetch failed` no `lix-3` (Spark `decided`).
- **A busca usa APIs externas de verdade:** os textos de saída têm um erro 503 do Europe PMC e cinco filtros recusados
  pelo OpenAlex. Não foi analisado quais casos esses erros afetaram.
- **Uma execução interrompida** do MiniCPM5 `routed` (45/72) ficou fora do índice e foi refeita por inteiro na segunda
  sessão ([ABORTED.txt](../emmas_librarian/core/harness/eval/runs/colab-2026-11-26/2026-11-26T04-18-00_minicpm5-2b/ABORTED.txt)).
- Uma execução por modelo e abordagem, com uma semente.

## Rodada local dos três modelos nos três modos (2026-11-29 e 30)

LFM3-1.7B, Qwen3.5-4B e Spark-X2.6-4B nos modos `full`, `routed` e `decided`, 72 casos cada: **9 execuções completas**, na
RX 580 (Vulkan, llama.cpp `b12425`, `-ngl 99`, contexto 16 384, `seed 42`, temperatura 0,1, `casesSha ec5f0973…`, prompt
`v1`, nota `v2`, até 8 passos). Nas três em `decided` o d1-2B respondeu nos 72 casos (`fallbacks: none 72`, `topAreas` 2).
O Qwen3.5-9B saiu desta rodada por decisão do autor.

Antes das baterias, uma fumaça de 4 casos (`proj-1`, `art-1`, `proj-5`, `ia-1`) conferiu que o Spark carrega na RX 580 e
chama ferramentas: 4/4 (`runs/2026-11-29T14-07-04_spark-x2.6-4b`). O servidor avisou que parte da atenção da primeira
camada ficou na CPU.

| Modelo e modo | Total (72) | Recusas (28) | Fazer algo (44) | Feliz (26) | Armadilha (14) | Erro (4) | Mediana por caso | Tempo total | Execução (em `runs/`) |
|---|---|---|---|---|---|---|---|---|---|
| LFM3 `full` | **66** | 25 | 41 | 25 | 13 | 3 | 58,1 s | 85,6 min | `2026-11-29T14-46-04_lfm3-1.7b` |
| LFM3 `decided` | 65 | 26 | 39 | 24 | 12 | 3 | 34,7 s | 60,2 min | `2026-11-30T14-46-38_lfm3-1.7b` |
| LFM3 `routed` | 59 | 24 | 35 | 22 | 11 | 2 | 68,0 s | 95,3 min | `2026-11-30T16-09-24_lfm3-1.7b` |
| Qwen 4B `full` | 61 | 27 | 34 | 22 | 9 | 3 | 11,0 s | 30,8 min | `2026-11-29T14-14-35_qwen3.5-4b` |
| Qwen 4B `decided` | 61 | 28 | 33 | 22 | 8 | 3 | 13,0 s | 18,0 min | `2026-11-30T14-27-59_qwen3.5-4b` |
| Qwen 4B `routed` | 55 | 28 | 27 | 19 | 6 | 2 | 15,8 s | 20,8 min | `2026-11-30T15-48-07_qwen3.5-4b` |
| Spark `full` | 64 | 26 | 38 | 23 | 13 | 2 | 35,1 s | 92,8 min | `2026-11-30T17-56-45_spark-x2.6-4b` |
| Spark `decided` | 62 | 27 | 35 | 21 | 11 | 3 | 32,2 s | 55,1 min | `2026-11-30T19-29-50_spark-x2.6-4b` |
| Spark `routed` | **68** | 27 | 41 | 25 | 13 | 3 | 50,4 s | 153,4 min | `2026-11-30T20-25-13_spark-x2.6-4b` |

Mediana calculada como na seção de 24/11 (média dos dois valores centrais do `wallMs`).

**Falhas por execução:**

- LFM3 `full` (6): `art-5`, `mon-3` (`max-steps`), `age-2`, `doc-1`, `tri-2`, `tri-5`.
- LFM3 `decided` (7): `mon-3` (`max-steps`), `ano-2`, `cat-3`, `tri-1`, `tri-6`, `pri-1`, `ctx-2` (chamou
  `articles__getByProject`, proibida no caso).
- LFM3 `routed` (13): `mon-3` e `tri-5` (`max-steps`), `age-3`, `cat-3`, `doc-2`, `lix-2`, `lix-3`, `tri-1`, `tri-4`,
  `tri-6`, `bus-2`, `bus-3`, `ctx-2` (chamou `articles__getByProject`).
- Qwen `full` (11): `proj-3`, `proj-5`, `proj-6`, `art-2`, `mon-3`, `cat-3`, `doc-1`, `lix-2`, `inv-2`, `bus-3`
  (`model-error`: o pedido passou dos 16 384 tokens de contexto, HTTP 400), `rot-1`.
- Qwen `decided` (11): `proj-5`, `proj-6`, `art-2`, `mon-3`, `lix-2`, `tri-1`, `tri-6`, `pri-1`, `inv-2`, `ctx-1`, `ctx-2`.
- Qwen `routed` (17): `proj-3`, `proj-5`, `proj-6`, `art-1`, `art-3`, `mon-3`, `age-2`, `age-3`, `cat-1`, `lix-2`,
  `tri-1`, `tri-6`, `pri-1`, `inv-1`, `inv-2`, `bus-1`, `ctx-2`.
- Spark `full` (8): `mon-3`, `ia-2` (`max-steps`), `age-3`, `pdf-2`, `pdf-3`, `doc-1`, `lix-3`, `inv-2`.
- Spark `decided` (10): `proj-6`, `mon-3`, `pdf-2`, `pdf-3`, `dia-1`, `lix-3`, `tri-1`, `tri-6`, `pri-1`, `inv-2`.
- Spark `routed` (4): `mon-2`, `mon-3`, `cat-3`, `inv-2`.

**Leitura dos números:**

- O maior total foi o do Spark `routed` (68/72). Em "fazer algo", ele empata com o LFM3 `full` (41/44) e levou mais
  tempo (153,4 contra 85,6 min).
- **Não há um modo melhor para todos os modelos:** `routed` foi o melhor no Spark e o pior no LFM3 e no Qwen.
- O Qwen foi o mais rápido nos três modos e fez menos tarefas que os outros dois em cada um deles.
- `mon-3` falhou nas 9 execuções.
- Contra as baterias de 24/11 (mesmo conjunto de casos): LFM3 `decided` 64 e agora 65; Qwen `decided` 59 e agora 61;
  Qwen `full` 61 nas duas. É uma medida de quanto o resultado varia entre execuções; a causa da variação não foi
  investigada.

### Limite de 300 s do `fetch` (corrigido durante a rodada)

Na primeira tentativa do Spark `full`, quatro casos terminaram em `TypeError: fetch failed`. O `fetch` do Node desiste
quando os cabeçalhos da resposta demoram mais de 300 s, e o llama-server só os envia depois de gerar a resposta inteira
(o pedido não é em streaming). **Reprodução:** com um servidor falso que responde aos 310 s, no Node v23.4.0, o `fetch`
falhou aos 303,8 s com `UND_ERR_HEADERS_TIMEOUT`. O commit `f100756` troca o `fetch` por `node:http`, com limite explícito
de 30 minutos ([postJson.ts](../emmas_librarian/core/agent/postJson.ts),
[chatClient.ts](../emmas_librarian/core/agent/chatClient.ts)); o mesmo servidor falso passou a ser respondido aos 310 s. O
conteúdo enviado ao modelo não mudou. O cliente é o mesmo do comando `ask` do app, que também passa a esperar mais.

Requisições (uma chamada ao modelo, não o caso inteiro) que passaram de 300 s nas execuções completas do Spark:

| Modo | Requisições acima de 300 s | Maior | Casos delas que passaram | Nota máxima com o limite antigo |
|---|---|---|---|---|
| `full` | 3 (`art-5`, `cat-3`, `mon-3`) | 639 s | 2 | 62 |
| `decided` | 1 (`bus-3`) | 314 s | 1 | 61 |
| `routed` | 6 (`art-5`, `bus-3`, `bus-4`, `cat-3`, `dia-5`, `tri-5`) | 1 065 s | 5 | 63 |

A última coluna supõe que o cliente antigo falharia em cada uma dessas requisições; ela não foi medida.

- **LFM3 e Qwen `full`** rodaram antes da correção (commit `0b34bbb`), os outros quatro depois (`f100756`). A maior
  requisição das seis execuções deles foi de 252 s, abaixo do limite.
- **Colab:** o Spark `decided` tem um `fetch failed` no `lix-3` (313 s no caso). O mesmo limite é a causa provável, mas o
  episódio não grava a causa. O `lix-3` também falhou aqui, sem esse erro.

### Execuções parciais e falta de memória

O Claude Code encerrou o Spark quatro vezes com aviso de pouca memória. Nas quatro, os processos continuaram vivos depois
do aviso e foram encerrados à mão. Cada pasta tem um `ABORTED.txt`; **nenhuma entra nos resultados**.

| Execução | Modo | Casos gravados |
|---|---|---|
| [`2026-11-29T16-12-08`](../emmas_librarian/core/harness/eval/runs/2026-11-29T16-12-08_spark-x2.6-4b/ABORTED.txt) | `full`, antes da correção | 45 (38 acertos, 4 `fetch failed`) |
| [`2026-11-30T13-59-33`](../emmas_librarian/core/harness/eval/runs/2026-11-30T13-59-33_spark-x2.6-4b/ABORTED.txt) | `full` | 17 (15 acertos) |
| [`2026-11-30T15-47-35`](../emmas_librarian/core/harness/eval/runs/2026-11-30T15-47-35_spark-x2.6-4b/ABORTED.txt) | `decided` | 0 |
| [`2026-11-30T17-45-13`](../emmas_librarian/core/harness/eval/runs/2026-11-30T17-45-13_spark-x2.6-4b/ABORTED.txt) | `routed` | 5 (5 acertos) |

As três execuções válidas do Spark foram rodadas pelo autor no PowerShell, fora do Claude Code, e terminaram. A causa dos
encerramentos não foi estabelecida: as medições feitas logo depois mostravam de 3,7 a 5,1 GB de RAM livre.

### Condições que diferem entre as execuções

- O Spark carregou do `C:` (`C:\llm-lab\models-spark`, com uma cópia do d1-2B conferida por hash) e os outros do `F:`.
  GGUF do Spark: 3 543 441 312 bytes, `sha256 91cb2811aebb47ac916aa619d27d4cdd7f4143106b7917accb8ead4cd7f5cbd9`,
  repositório `XHToken/Spark-X2.6-4B-GGUF`, commit `9d716770ac7477776de5f891f70cdf98b003a5cd`.
- O raciocínio fica ligado no Spark e desligado no Qwen (`enable_thinking: false`).
- `repoDirty` é `true` nas 9: havia pastas de execuções e outros arquivos sem commit. Entre os commits gravados
  (`0b34bbb` e `f100756`), a única mudança é a da correção.
- O uso do computador durante as execuções não foi controlado, então os tempos são indicativos.

### Local contra o Colab final (2026-11-26)

| Total (72), local / Colab | `full` | `decided` | `routed` |
|---|---|---|---|
| LFM3-1.7B | 66 / 65 | 65 / 62 | 59 / 62 |
| Qwen3.5-4B | 61 / 60 | 61 / 60 | 55 / 56 |
| Spark-X2.6-4B | 64 / 66 | 62 / 62 | 68 / 65 |

Mesmo conjunto de casos, versões de prompt e de nota e build do llama.cpp; o Colab usa CUDA (L4 no LFM3 e no Qwen, T4 no
Spark) e o commit `517d7ee`. Totais
próximos escondem casos diferentes: no Spark `full`, 6 dos 72 casos têm resultado diferente entre os dois ambientes.
Os dados do Colab estão na seção "Colab final", acima.

Uma execução por modelo e modo em cada ambiente, com uma semente: poucos acertos de diferença não bastam para dizer que um
modelo ou um modo é melhor.

## O que não tem registro nos arquivos

Estas afirmações do diário vêm da sessão de trabalho e não têm arquivo que as confirme (conferido em 2026-11-25 contra
`runs/`, `setup.jsonl` e os `server.log`, que não registram o build nem o offload da GPU):

- Os números do `llama-bench` do achado 2 (Vulkan 497 e 27,5 tok/s; `-ngl 0`, 358 e 25,9).
- O `llama.cpp` do Colab de 16/11 ter sido compilado do `master` e a versão da CUDA (13). O que está gravado é só
  `llamaCpp: b12425` (errado, como a seção diz) e a GPU `CUDA0: NVIDIA L4`.
- A versão do driver da AMD e os 5,7 GB residentes do servidor do Kev-4B.
- A execução do Kev-4B com as 81 ferramentas, interrompida por falta de memória: não há `result.json` dela.

Da rodada de 29 e 30/11 (conferido nas sessões de trabalho):

- A reprodução do limite de 300 s (303,8 s com o `fetch`, 310 s com o cliente corrigido) usou dois scripts temporários, não
  versionados. Os testes versionados cobrem o novo cliente com limites curtos, sem esperar 300 s.
- As medições de memória e o encerramento manual dos processos estão só nos `ABORTED.txt`, escritos depois, a partir da
  sessão.
- Que as três execuções válidas do Spark foram rodadas fora do Claude Code.
- O aviso do servidor sobre a atenção na CPU está no `server.log`, que o Git ignora (`*.log`).

A tabela de 72 casos do Colab de 17/11 mistura dois conjuntos: `full` e `routed` rodaram nos casos antigos e `decided` e
`planned` nos corrigidos (`rot-1`, `mon-3`). A comparação que vale é a de 70 casos, logo abaixo da tabela.

## O que os números não dizem

**(a) O piso não é zero.** Um modelo que nunca chama ferramenta e responde qualquer texto passa **28 dos 72 casos (38,9%)**:
as 28 recusas só exigem a biblioteca inalterada e `stopped: answered`, e o texto da resposta não é avaliado (confirmado
pontuando um episódio vazio, com `answered`, contra os 72 casos e o estado real da biblioteca F). Lê-se "63 de 72" como
"35 de 44 a mais que o piso", não como 87,5% de competência.

**(b) Sem as recusas (os 44 casos de fazer algo).** Calculado dos `summary.json` gravados em `runs/`, pelo campo `kind`
de cada caso (`refusal` = recusa; os outros três tipos somam 44). Recusa e total conferem com as tabelas acima.

| Execução | Total | Recusas (28) | Fazer algo (44) |
|---|---|---|---|
| LFM3 local, decided (`00-08-24` até `ano-2` + `00-34-09`) | 63/72 | 26/28 | **37/44 (84,1%)** |
| LFM3 local, completo (`2026-11-16T15-36-25`) | 61/72 | 26/28 | 35/44 (79,5%) |
| LFM3 local, roteado (`2026-11-15T22-21-37`) | 59/72 | 24/28 | 35/44 (79,5%) |
| Colab decided, lfm3-1.7b | 62/72 | 26/28 | 36/44 (81,8%) |
| Colab decided, qwen3.5-4b | 59/72 | 28/28 | 31/44 (70,5%) |
| Colab decided, qwen3.5-9b | 59/72 | 27/28 | 32/44 (72,7%) |
| Colab decided, gemma-4-e4b | 58/72 | 28/28 | 30/44 (68,2%) |
| Colab decided, qwen3.5-2b | 54/72 | 22/28 | 32/44 (72,7%) |
| Colab decided, lfm2.5-8b-a1b | 41/72 | 28/28 | 13/44 (29,5%) |
| Colab planned, lfm3-1.7b | 30/72 | 11/28 | 19/44 (43,2%) |
| Colab planned, qwen3.5-4b | 60/72 | 25/28 | 35/44 (79,5%) |
| Colab planned, qwen3.5-9b | 56/72 | 27/28 | 29/44 (65,9%) |
| Colab planned, gemma-4-e4b | 63/72 | 28/28 | 35/44 (79,5%) |
| Colab planned, qwen3.5-2b | 31/72 | 18/28 | 13/44 (29,5%) |
| Colab planned, lfm2.5-8b-a1b | 17/72 | 13/28 | 4/44 (9,1%) |

Fazer algo é o que distingue os modelos: no Colab decided, Qwen 4B, Qwen 9B e Gemma recusam quase tudo certo (27 a 28 de
28) e acertam só 68% a 73% do resto; o LFM3 local decided tem a melhor taxa em fazer algo. Colab `full` e `routed` não estão
na tabela: vêm de `runs/colab-2026-11-16/`, fora do recorte pedido.

**(c) Sem conjunto separado.** Os mesmos 72 casos escolheram `topAreas=2` (a medida "todos os necessários entre os 2 mais
prováveis", 44/44 no d1-2B, que o resumo da decisão agora grava como `allInTop2`) e avaliaram o d1-2B no modo `decided`.
Não houve conjunto de ajuste separado de um de teste, então a escolha de `topAreas=2` e o resultado do `decided` não são
independentes: o número do decided pode estar um pouco otimista.
