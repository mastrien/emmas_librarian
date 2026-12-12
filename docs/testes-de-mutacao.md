# Testes de mutação (2026-11-26 a 28)

Teste de mutação do código TypeScript de `adapters/`, `core/` e `src/` do app, com o Stryker 9.6.1 e o Vitest. A ferramenta
altera o código de propósito (cada alteração é um **mutante**) e roda os testes: se algum falha, o mutante foi
**detectado**; se todos passam, ele **sobreviveu**. A cobertura diz que um trecho foi executado por um teste; a mutação diz
se algum teste percebe quando esse trecho muda.

**De onde vêm os números:** [por_parte.csv](dados/mutacao/por_parte.csv) (cada execução, com o `sha256` do relatório de
origem) e [por_arquivo.csv](dados/mutacao/por_arquivo.csv) (os 695 arquivos mutados, com o score original e o final). Os
relatórios completos do Stryker têm centenas de MB, ficam em `emmas_librarian/reports/` (ignorada pelo Git) e **não estão
no repositório**; os dois CSVs são gerados a partir deles por [resumir_mutacao.py](dados/mutacao/resumir_mutacao.py).
As figuras saem do `por_arquivo.csv` com [gerar_figuras.py](dados/mutacao/gerar_figuras.py) (há versões em SVG na mesma
pasta dos PNG).

## Como foi executado

- [stryker.config.json](../emmas_librarian/stryker.config.json): o que é mutado e o que fica de fora (testes, tipos,
  `main.ts`, `preload.ts`, `main.tsx`, o texto das versões). `ignoreStatic` ligado e modo incremental. O arquivo guarda os
  valores da última execução (6 processos); o valor usado em cada uma está na coluna `processos` do CSV.
- Dividido em **17 partes**, uma por vez, na mesma máquina do autor (Ryzen 5 4600G, 6 núcleos, 15,9 GB de RAM).
  `core/services`, `src/components` e `src/pages` foram subdivididas em blocos.
- A concorrência **variou** nas execuções originais, de 2 a 6 processos; nas reexecuções foi sempre 6. A partir de
  `src` base, o limite do teste inicial passou de 30 para 90 minutos.
- Houve tentativas que não terminaram (falha, falta de memória, tempo do teste inicial) em `core/database`,
  `core/services`, `src` base e `src/pages` bloco 1. **Elas não entram nos números.**
- Nas execuções apareceram quedas de processos do Stryker com o código `3221225477` (`0xC0000005`); o Stryker repôs os
  processos e continuou. A causa não foi investigada.

## O problema encontrado: 7 arquivos de teste sumiam sem erro

No sandbox do Stryker, `node_modules` é uma junção para uma pasta fora da raiz. O Vite recusava o import do worker do
pdf.js (`Denied ID ...pdf.worker.min.mjs?url`). **7 arquivos de teste, com 91 testes, não carregavam nenhum teste, e o
teste inicial terminava com sucesso.** O efeito era uma pontuação menor, sem nenhum aviso de falha:

| Arquivo de teste | Testes |
|---|---|
| `src/pages/__tests__/ArticleReaderPage.test.tsx` | 9 |
| `src/pages/__tests__/PageRendering.test.tsx` | 7 |
| `mobile/src/__tests__/App.test.tsx` | 11 |
| `mobile/src/screens/__tests__/articleScreens.test.tsx` | 15 |
| `mobile/src/screens/__tests__/localApp.test.tsx` | 10 |
| `mobile/src/screens/__tests__/pdfMarking.test.tsx` | 6 |
| `mobile/src/screens/__tests__/projectScreens.test.tsx` | 33 |

A pista foi `ArticleReaderPage.tsx` aparecer com centenas de mutantes sem cobertura, apesar de ter testes. A correção é
uma linha em [vitest.config.mts](../emmas_librarian/vitest.config.mts) (`server.fs.strict: false`, commit `0b34bbb`).

**A lição para o processo:** código de saída 0 e nenhuma queda não bastam para aceitar uma execução. A conferência feita
até ali (saída, quedas, estouros de tempo, recursos) não olhava **quais testes tinham rodado**; é preciso comparar a lista
de arquivos de teste do relatório com a esperada. Os blocos já tinham sido declarados válidos quando o problema apareceu.

## As reexecuções

Oito partes foram reexecutadas em modo incremental com a correção. Cada uma partiu do arquivo incremental da execução
original, então **o resultado final dessas partes combina as duas execuções**. As outras nove usam a execução original.

| Parte | Score original → final | Minutos da reexecução |
|---|---|---|
| `src/components` bloco 1 | 38,65% → 39,55% | 21 |
| `src/pages` bloco 4 | 66,65% → 67,40% | 31 |
| `src/pages` bloco 3 | 64,29% → 65,09% | 22 |
| `src/pages` bloco 2 | 71,72% → 71,72% | 24 |
| `src/components` blocos 2 e 3 | 66,18% e 62,52%, sem mudança | 9 e 29 |
| `core` restante | 88,36%, sem mudança | 18 |
| `src` base | 83,33%, sem mudança no total (um `Timeout` virou `Killed`) | 66 |

- No total foram **61 detecções a mais** e **402 mutantes que passaram de sem cobertura a cobertos**. Na conferência feita
  durante a sessão, as 61 vieram de testes recuperados (o script de comparação não está no repositório).
- Parte dos mutantes que ganharam cobertura **sobreviveu**: a pontuação entre os cobertos caiu (75,88% → 75,14%).
- `core/commands` e `core/database` **não foram reexecutadas**. Uma estimativa por alcance de imports indicava pouco
  efeito, mas ela **não é um teto confiável**: em `src/pages` bloco 4, 24 mutantes além do previsto ganharam cobertura.
  Os números dessas duas partes podem estar subestimados.
- Nos arquivos do leitor: `ArticleReaderPage.tsx` passou de 0% para 11,66%, `ReaderSidebar.tsx` de 0% para 29,73% e
  `PdfPlaceholderView.tsx` de 0% para 5,69%. `AiInsightsTab.tsx` (3,12%) e `AnnotationsTab.tsx` (5,47%) não mudaram. Os
  números são só do Vitest; os testes de ponta a ponta (Playwright) não entram na mutação.

## Resultado

**Score** = detectados (mortos + timeout) ÷ (detectados + sobreviventes + sem cobertura). **Entre cobertos** tira os sem
cobertura do denominador. Ignorados e erros de execução ficam fora dos dois.

| Área | Score | Entre cobertos |
|---|---|---|
| `adapters` | 85,69% | 87,35% |
| `core` | 78,67% | 82,86% |
| `src` base | 83,33% | 85,40% |
| `src/components` | 57,94% | 64,20% |
| `src/pages` | 65,81% | 69,53% |
| `src` inteiro | 65,27% | 69,86% |
| **Total** | **70,73%** | **75,14%** |

![Mutantes detectados, sobreviventes e sem cobertura em cada área do código](figuras/mutacao/mutacao_por_area.png)

*Distribuição dos mutantes avaliados (sem os ignorados e os com erro de execução) por área. Total com os três arquivos
discutidos abaixo.*

![Quantidade de arquivos em cada faixa de score de mutação](figuras/mutacao/mutacao_por_arquivo.png)

*Arquivos por faixa de score. Cada faixa inclui o limite inferior; a última inclui 100%. Dos 695 arquivos mutados, 677
têm mutantes avaliados: 108 chegam a 100% e 86 ficam abaixo de 50%. Arquivos pequenos e grandes contam igual.*

Total: 38 311 mutantes; 24 747 detectados (24 674 mortos e 73 por timeout), 8 189 sobreviventes, 2 054 sem cobertura,
3 299 ignorados e 22 com erro de execução.

**Recorte recomendado para o artigo.** Três arquivos não são código do produto que os testes se propõem a cobrir: o
preparo dos testes (`src/setupTests.ts`) e os dois programas que rodam as avaliações (`core/harness/eval/run/runEval.ts` e
`core/harness/eval/decision/runDecisionEval.ts`). Sem eles: 38 097 mutantes, 24 740 detectados, 8 188 sobreviventes e
1 874 sem cobertura, **71,09%** (75,13% entre cobertos). A exclusão foi decidida **depois** de ver os resultados, por
isso o artigo deve mostrar os dois totais.

**Detecções por tempo.** 166 detecções são de `Timeout` ou de teste que estourou o tempo limite, e o tempo depende da
máquina e da carga. Sem contá-las como detectadas: 70,25% no total e **70,61%** no recorte sem os três arquivos.

## Comparação com a execução de 26/06

![Mutantes detectados, sobreviventes e sem cobertura em 26/06 e na rodada atual](figuras/mutacao/mutacao_junho_x_atual.png)

*26/06: `electron/**`, `src/services` e `src/utils`. Rodada atual: as pastas correspondentes (`adapters/`, `core/`,
`src/services`, `src/utils`).*

O relatório de junho não foi localizado. Os totais (43,24% no total, 61,79% entre cobertos, 4 637 mutantes, 1 392 sem
cobertura) vêm do que o autor registrou num prompt em 26/06; detectados (2 005) e sobreviventes (1 240) foram deduzidos
deles. Não há divisão por área. **Não é o mesmo conjunto de código:** ele cresceu, há partes novas e a configuração do
Stryker mudou. A melhora não pode ser atribuída a uma prática só. A auditoria de 21/09 dizia não haver evidência de
execução no escopo completo; este registro indica o contrário.

## O que se pode afirmar

- **Cobrir não é o mesmo que verificar:** entre os mutantes alcançados por algum teste, 8 189 de 32 936 (cerca de 1 em
  cada 4) sobreviveram. "Coberto" aqui é a cobertura por teste medida pelo próprio Stryker; **não foi medida a cobertura
  de linhas** para comparar as duas métricas lado a lado.
- A pontuação mais baixa é a da interface (`src/components`, 57,94%).

## O que não se pode afirmar

- Quantos sobreviventes são mutantes equivalentes (alterações que não mudam o comportamento): **os sobreviventes não foram
  analisados**.
- Que o total é uma medida de uma única execução: há 8 partes combinadas, concorrências diferentes e duas partes sem
  reexecução.
- Comparar os tempos das partes entre si: a concorrência e o uso do computador variaram.
