# Falhas apontadas por testes: CI e conversas com agentes (contagem de 2026-12-04)

## GitHub Actions

Workflows `Tests`, `E2E (Linux)`, `Release upgrade test` e `Build and Release`, de 22/05 a 01/12:
**1 040 execuções, 212 com falha, 83 episódios** (falhas seguidas do mesmo workflow na mesma branch contam uma vez).
Dados em [ci_episodios.csv](dados/falhas/ci_episodios.csv); script [contar_ci.py](dados/falhas/contar_ci.py).

| O que mudou entre a falha e a execução verde seguinte | Episódios |
|---|---|
| Incluiu código do produto | 22 |
| Testes e outros arquivos, sem código do produto | 37 |
| Só CI, configuração, dependências ou documentos | 6 |
| Sem execução verde depois na mesma branch | 18 |

- Dos 22 com código do produto: 18 em outras branches e 4 na `main`.
- **22 não é o número de bugs evitados:** a diferença entre os dois commits pode conter outro trabalho. A classificação é
  automática, por caminho de arquivo, e não foi conferida à mão.
- 10 execuções reexecutadas terminaram verdes (instabilidade ou ambiente); a lista do GitHub mostra só a última tentativa,
  então elas não entram nas falhas.
- Os logs de 207 das 212 falhas foram salvos fora do repositório; o mais antigo salvo é de 28/09.

## Conversas com os agentes (estimativa)

Resumos de Vitest e Playwright em saídas de comandos, sem repetições: **1 822 execuções, 656 com falha, 414 episódios**
(da primeira falha até a próxima execução sem falha do mesmo executor na sessão). 384 voltaram a passar na mesma sessão.
Por mês em [conversas_por_mes.csv](dados/falhas/conversas_por_mes.csv); script
[contar_conversas.py](dados/falhas/contar_conversas.py).

- O filtro automático marcou 16 episódios como falha proposital (TDD ou mutação): restam 398.
- **Amostra de 30 desses 398** (sorteio com semente 42), julgada pelo agente só por trechos curtos: 3 eram falhas
  propositais que o filtro não pegou e 4 pareciam ambiente ou suíte quebrada por inteiro (duas delas talvez a mesma
  execução). Restam 23 de 30 (77%).
- **Estimativa: cerca de 300 episódios** em que um teste apontou ao agente algo a resolver (intervalo de 95% apenas pela
  amostragem: cerca de 235 a 350).
- Nos 23 restantes **não foi possível separar defeito no produto de teste desatualizado ou mal escrito**.

## Limites

- Estimativa baseada nas execuções registradas nas conversas. Não inclui o que o autor rodou no próprio terminal.
- Faltam transcrições do Claude Code entre 21/09 e 01/11 e sessões na nuvem; saídas cortadas (`tail`) podem ter perdido
  o resumo; só dois formatos de resumo são reconhecidos.
- O julgamento da amostra foi feito pelo próprio agente, sem segunda conferência.
- Testes não pegaram tudo: a falha da v1.2.0 chegou a uma release.
