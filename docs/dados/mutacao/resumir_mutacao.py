"""Gera os resumos versionados dos testes de mutação. Uso (em emmas_librarian/): python -I ../docs/dados/mutacao/resumir_mutacao.py ../docs/dados/mutacao"""
import csv
import glob
import hashlib
import json
import os
import re
import sys
from collections import Counter

OUT = sys.argv[1]
STATUSES = ['Killed', 'Timeout', 'Survived', 'NoCoverage', 'Ignored', 'RuntimeError']
HEADERS = ['mortos', 'timeout', 'sobreviventes', 'sem_cobertura', 'ignorados', 'erro_execucao']


def read_report(path):
    with open(path, 'rb') as handle:
        raw = handle.read()
    return json.loads(raw), hashlib.sha256(raw).hexdigest()


def relative(path):
    path = os.path.relpath(path, os.getcwd()) if os.path.isabs(path) else path
    assert not path.startswith('..'), path
    return path.replace(os.sep, '/')


def count(mutants):
    c = Counter(m['status'] for m in mutants)
    assert set(c) <= set(STATUSES), c
    c['by_time'] = sum(m['status'] == 'Timeout' or (m['status'] == 'Killed'
                       and 'Test timed out' in (m.get('statusReason') or '')) for m in mutants)
    return c


def scores(c):
    detected = c['Killed'] + c['Timeout']
    covered = detected + c['Survived']
    valid = covered + c['NoCoverage']
    if not valid:
        return ['', '', '']
    return [f'{100 * detected / valid:.2f}', f'{100 * detected / covered:.2f}' if covered else '',
            f"{100 * (detected - c['by_time']) / valid:.2f}"]


def row(c):
    return [c[s] for s in STATUSES] + [c['by_time']] + scores(c)


def log_facts(path):
    with open(path, encoding='utf-8', errors='replace') as handle:
        text = re.sub(r'\x1b\[[0-9;]*m', '', handle.read())
    done = re.findall(r'Done in (\d+) minutes', text)
    tests = re.findall(r'Initial test run succeeded\. Ran (\d+) tests', text)
    return done[-1] if done else '', tests[-1] if tests else ''


COUNT_HEADERS = HEADERS + ['detectados_por_tempo', 'score', 'score_cobertos', 'score_sem_tempo']
parts, files = [], []
for path in sorted(glob.glob('reports/mutation-parts/*/mutation.json')):
    part = os.path.basename(os.path.dirname(path))
    first, first_sha = read_report(path)
    rerun_path = f'reports/mutation-incremental/{part}/mutation.json'
    rerun, rerun_sha = read_report(rerun_path) if os.path.exists(rerun_path) else (None, '')
    final = rerun or first
    first_files = {relative(k): v['mutants'] for k, v in first['files'].items()}
    final_files = {relative(k): v['mutants'] for k, v in final['files'].items()}
    assert set(first_files) == set(final_files), part
    for stage, report_files, report, sha, folder in (
            ('original', first_files, first, first_sha, 'reports/mutation-parts'),
            ('incremental', final_files, rerun, rerun_sha, 'reports/mutation-incremental')):
        if report is None:
            continue
        minutes, tests = log_facts(f'{folder}/{part}.log')
        total = count([m for mutants in report_files.values() for m in mutants])
        parts.append([part, stage, 'sim' if stage == ('incremental' if rerun else 'original') else 'nao',
                      report['config']['concurrency'], minutes, tests, len(report.get('testFiles', {})),
                      len(report_files)] + row(total) + [sha])
    for name in sorted(final_files):
        before, after = count(first_files[name]), count(final_files[name])
        files.append([part, name] + row(after) + [scores(before)[0], 'sim' if rerun else 'nao'])

os.makedirs(OUT, exist_ok=True)
with open(f'{OUT}/por_parte.csv', 'w', encoding='utf-8', newline='') as handle:
    writer = csv.writer(handle, lineterminator='\n')
    writer.writerow(['parte', 'execucao', 'entra_no_total', 'processos', 'minutos_mutacao', 'testes_no_teste_inicial',
                     'arquivos_de_teste', 'arquivos_mutados'] + COUNT_HEADERS + ['sha256_do_relatorio'])
    writer.writerows(parts)
with open(f'{OUT}/por_arquivo.csv', 'w', encoding='utf-8', newline='') as handle:
    writer = csv.writer(handle, lineterminator='\n')
    writer.writerow(['parte', 'arquivo'] + COUNT_HEADERS + ['score_original', 'reexecutada'])
    writer.writerows(files)

used = [p for p in parts if p[2] == 'sim']
total = Counter()
for p in used:
    for i, status in enumerate(STATUSES + ['by_time']):
        total[status] += p[8 + i]
print('partes', len(used), '| linhas por arquivo', len(files), '| arquivos unicos', len({f[1] for f in files}))
print('total', dict(total), scores(total))
for p in used:
    print(p[0], p[1], 'proc', p[3], 'min', p[4], 'score', p[8 + 7], 'cob', p[8 + 8])
