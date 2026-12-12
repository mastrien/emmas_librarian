# Quadro dos modelos avaliados (rascunho para o artigo)

Gerado por [gerar_quadro_modelos.py](dados/modelos/gerar_quadro_modelos.py) a partir dos registros de download da rodada do
Colab e dos metadados dos repositórios do Hugging Face, **consultados em 05/12/2026**
([hf_metadados.json](dados/modelos/hf_metadados.json)). Versão completa, com repositório, revisão e `sha256` de cada
arquivo: [quadro_modelos.csv](dados/modelos/quadro_modelos.csv).

**Quadro 1 - Modelos de linguagem e de decisão avaliados (Dos autores, com dados dos repositórios do Hugging Face).**

| Modelo | Papel | Desenvolvedor | Parâmetros (B) | Arquivo avaliado (Q4_K_M, GB) | Licença |
|---|---|---|---:|---:|---|
| LFM3-1.7B | linguagem | Liquid AI | 1,7 | 1,10 | LFM Open License v1.0 |
| Spark-X2.6-4B | linguagem | XHToken | 4,4 | 3,54 | Apache-2.0 |
| Qwen3.5-9B | linguagem | Qwen | 9,0 | 5,68 | Apache-2.0 |
| Granite 4.2-3B | linguagem | IBM | 3,7 | 2,24 | Apache-2.0 |
| Gemma 4 E4B | linguagem | Google | 7,5 | 4,98 | Apache-2.0 (conferir) |
| Qwen3.5-4B | linguagem | Qwen | 4,2 | 2,74 | Apache-2.0 |
| MiniCPM5-2B | linguagem | OpenBMB | 2,5 | 1,56 | Apache-2.0 |
| LFM2.5-2.6B | linguagem | Liquid AI | 2,7 | 1,67 | LFM Open License v1.0 |
| Qwen3.5-2B | linguagem | Qwen | 1,9 | 1,28 | Apache-2.0 |
| LFM2.5-8B-A1B | linguagem | Liquid AI | 8,5 | 5,16 | LFM Open License v1.0 |
| d1-2B | decisão | Liquid AI | 1,7 | 1,10 | LFM Open License v1.0 |

## O que o quadro significa
- **Parâmetros:** total de parâmetros do arquivo GGUF, informado pelo Hugging Face. Não é o número do nome do modelo: o
  Gemma 4 E4B tem 7,5 B no arquivo, e o LFM2.5-8B-A1B é um modelo de mistura de especialistas com 8,5 B no total (o "A1B"
  do nome indica cerca de 1 B ativo; isso vem do nome, não foi conferido).
- **Arquivo avaliado:** todos em GGUF, quantização `Q4_K_M`, baixados em 26/11/2026; o tamanho é o do arquivo, em GB (10^9 bytes).
- **Desenvolvedor:** o do repositório do modelo-base, conforme o cartão. Os arquivos GGUF de Qwen e Gemma vêm de uma
  conversão de terceiros (`unsloth`), e os demais vêm dos próprios desenvolvedores.

## A conferir antes de enviar
1. **Gemma 4 E4B, licença:** a API do Hugging Face informa Apache-2.0, mas o cartão aponta para a página de licença do
   Gemma. Ler o texto da licença e escrever o nome correto.
2. **Spark-X2.6-4B:** a licença do arquivo é Apache-2.0, mas **a pessoa jurídica titular dos pesos não está confirmada**
   ([agente.md](agente.md)). Se o quadro disser "XHToken", é o nome do repositório, não uma afirmação sobre a empresa.
3. **d1-2B, tamanho:** o Hugging Face informa 1,7 B de parâmetros, e o diário diz 1,9 B. O arquivo é praticamente do
   mesmo tamanho que o do LFM3-1.7B (1,10 GB). Conferir qual número usar.
4. **Citações:** cada modelo precisa da referência a seu relatório técnico ou página do modelo. Não coloquei nenhuma:
   é preciso verificar cada uma, e alguns modelos podem não ter relatório publicado.
5. **Formato da revista:** quadro com legenda acima, Arial 11, fonte entre parênteses ao final. Neste rascunho, a legenda
   já segue esse formato.
6. **Colunas:** com seis colunas, o quadro pode ficar apertado na largura da página; o papel (linguagem ou decisão)
   pode virar uma linha de separação.
