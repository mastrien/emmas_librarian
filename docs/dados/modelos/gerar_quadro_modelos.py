"""Monta o quadro dos modelos avaliados (CSV e Markdown) a partir dos registros de download e dos metadados do Hugging Face.

Uso: python -X utf8 docs/dados/modelos/gerar_quadro_modelos.py
Entradas: runs/colab-2026-11-26/setup-colab.jsonl (tamanho e sha256 dos arquivos baixados) e hf_metadados.json (licença,
parâmetros e revisão dos repositórios, consultados em 2026-12-05 na API pública do Hugging Face).
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
HERE = Path(__file__).resolve().parent
SETUP = ROOT / 'emmas_librarian/core/harness/eval/runs/colab-2026-11-26/setup-colab.jsonl'
LICENSES = {'lfm1.0': 'LFM Open License v1.0', 'apache-2.0': 'Apache-2.0'}
# (nome no artigo, desenvolvedor segundo o repositório, repositório do arquivo avaliado, papel)
MODELS = [
    ('LFM3-1.7B', 'Liquid AI', 'LiquidAI/LFM3-1.7B-GGUF', 'linguagem'),
    ('Spark-X2.6-4B', 'XHToken', 'XHToken/Spark-X2.6-4B-GGUF', 'linguagem'),
    ('Qwen3.5-9B', 'Qwen', 'unsloth/Qwen3.5-9B-GGUF', 'linguagem'),
    ('Granite 4.2-3B', 'IBM', 'ibm-granite/granite-4.2-3b-GGUF', 'linguagem'),
    ('Gemma 4 E4B', 'Google', 'unsloth/gemma-4-E4B-it-GGUF', 'linguagem'),
    ('Qwen3.5-4B', 'Qwen', 'unsloth/Qwen3.5-4B-GGUF', 'linguagem'),
    ('MiniCPM5-2B', 'OpenBMB', 'openbmb/MiniCPM5-2B-GGUF', 'linguagem'),
    ('LFM2.5-2.6B', 'Liquid AI', 'LiquidAI/LFM2.5-2.6B-GGUF', 'linguagem'),
    ('Qwen3.5-2B', 'Qwen', 'unsloth/Qwen3.5-2B-GGUF', 'linguagem'),
    ('LFM2.5-8B-A1B', 'Liquid AI', 'LiquidAI/LFM2.5-8B-A1B-GGUF', 'linguagem'),
    ('d1-2B', 'Liquid AI', 'LiquidAI/d1-2B-GGUF', 'decisão'),
]
# A API informa a licença Apache-2.0 para este arquivo, mas o cartão aponta para a página de licença do Gemma.
TO_CONFIRM = {'unsloth/gemma-4-E4B-it-GGUF'}


def br(value: float, places: int) -> str:
    return f'{value:.{places}f}'.replace('.', ',')


def downloads() -> dict:
    records = [json.loads(line) for line in SETUP.read_text(encoding='utf-8').splitlines() if line]
    return {r['what'].rsplit('/', 1)[0]: r for r in records}


def build() -> list[dict]:
    files, meta, rows = downloads(), json.loads((HERE / 'hf_metadados.json').read_text(encoding='utf-8')), []
    for name, developer, repo, role in MODELS:
        info, record = meta[repo], files[repo]
        label = LICENSES.get(info['license_name'] or info['license'], info['license'])
        rows.append({'modelo': name, 'papel': role, 'desenvolvedor': developer, 'parametros_bilhoes': br(info['gguf_total'] / 1e9, 1),
                     'arquivo': record['what'].rsplit('/', 1)[1], 'quantizacao': 'Q4_K_M', 'tamanho_gb': br(record['bytes'] / 1e9, 2),
                     'licenca': label + (' (conferir)' if repo in TO_CONFIRM else ''), 'repositorio': repo,
                     'revisao_do_repositorio': info['sha'], 'sha256_do_arquivo': record['sha256']})
    return rows


def markdown(rows: list[dict]) -> str:
    head = '| Modelo | Papel | Desenvolvedor | Parâmetros (B) | Arquivo avaliado (Q4_K_M, GB) | Licença |\n|---|---|---|---:|---:|---|\n'
    body = ''.join(f"| {r['modelo']} | {r['papel']} | {r['desenvolvedor']} | {r['parametros_bilhoes']} | {r['tamanho_gb']} | {r['licenca']} |\n"
                   for r in rows)
    return head + body


def main() -> None:
    rows = build()
    with open(HERE / 'quadro_modelos.csv', 'w', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    print(markdown(rows))


if __name__ == '__main__':
    main()
