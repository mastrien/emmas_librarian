"""Resume as falhas dos workflows de teste no GitHub Actions e guarda os logs que ainda existem.

Uso (na raiz do repositório, com gh autenticado): python -X utf8 docs/dados/falhas/contar_ci.py <pasta_dos_logs>
"""
import csv
import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORKFLOWS = ('Tests', 'E2E (Linux)', 'Release upgrade test', 'Build and Release')
PRODUCT = ('emmas_librarian/core/', 'emmas_librarian/adapters/', 'emmas_librarian/electron/',
           'emmas_librarian/src/', 'emmas_librarian/mobile/')
TEST_MARKS = ('__tests__', '.test.', '.spec.', 'e2e-tests/', 'release-tests/', 'setupTests')


def command(*args):
    done = subprocess.run(args, capture_output=True, text=True, encoding='utf-8', errors='replace')
    return done.stdout if done.returncode == 0 else None


def list_runs():
    fields = 'databaseId,workflowName,conclusion,createdAt,headSha,headBranch,event,attempt'
    runs = json.loads(command('gh', 'run', 'list', '--limit', '3000', '--json', fields))
    return sorted((r for r in runs if r['workflowName'] in WORKFLOWS), key=lambda r: r['createdAt'])


def save_log(run, folder):
    path = folder / f"{run['databaseId']}.log"
    if not path.exists():
        text = command('gh', 'run', 'view', str(run['databaseId']), '--log-failed')
        if not text:
            return False
        path.write_text(text, encoding='utf-8')
    return True


def episodes(runs):
    """Falhas seguidas do mesmo workflow na mesma branch contam como um episódio, até a próxima execução verde."""
    open_now, found = {}, []
    for run in runs:
        key = (run['workflowName'], run['headBranch'])
        if run['conclusion'] == 'failure':
            if key not in open_now:
                open_now[key] = {'first': run, 'fails': 0, 'green': None}
                found.append(open_now[key])
            open_now[key]['fails'] += 1
        elif run['conclusion'] == 'success' and key in open_now:
            open_now.pop(key)['green'] = run
    return found


def changed_files(old, new):
    local = command('git', 'diff', '--name-only', old, new)
    if local is not None:
        return local.split()
    remote = command('gh', 'api', f'repos/{{owner}}/{{repo}}/compare/{old}...{new}', '--jq', '.files[].filename')
    return None if remote is None else remote.split()


def classify(episode):
    first, green = episode['first'], episode['green']
    if green is None:
        return 'sem execução verde depois na mesma branch'
    if green['headSha'] == first['headSha']:
        return 'passou no mesmo commit (instável ou ambiente)'
    files = changed_files(first['headSha'], green['headSha'])
    if files is None:
        return 'commits indisponíveis'
    product = [f for f in files if f.startswith(PRODUCT) and not any(m in f for m in TEST_MARKS)]
    if product:
        return 'correção incluiu código do produto'
    if any(any(m in f for m in TEST_MARKS) for f in files):
        return 'só testes (e outros arquivos) mudaram'
    return 'só CI, configuração, dependências ou documentos'


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    runs = list_runs()
    failed = [r for r in runs if r['conclusion'] == 'failure']
    saved = [r for r in failed if save_log(r, folder)]
    (folder / 'execucoes.json').write_text(json.dumps(runs, indent=1), encoding='utf-8')
    found = episodes(runs)
    rows = [[e['first']['createdAt'][:10], e['first']['workflowName'], e['first']['headBranch'], e['first']['event'],
             e['fails'], e['first']['databaseId'], classify(e)] for e in found]
    with open(HERE / 'ci_episodios.csv', 'w', encoding='utf-8', newline='') as handle:
        writer = csv.writer(handle, lineterminator='\n')
        writer.writerow(['data', 'workflow', 'branch', 'evento', 'execucoes_com_falha', 'primeira_execucao', 'classe'])
        writer.writerows(rows)
    print('execuções', len(runs), 'com falha', len(failed), 'episódios', len(found))
    print('logs salvos', len(saved), 'mais antigo com log', min((r['createdAt'][:10] for r in saved), default='-'))
    print('classes', Counter(r[6] for r in rows).most_common())
    print('classe x workflow', Counter((r[1], r[6][:20]) for r in rows).most_common(20))
    tags = Counter((r[1], 'tag de versão' if r[2].startswith('v') else 'main' if r[2] == 'main' else 'outra branch')
                   for r in rows if r[6].startswith('correção'))
    print('onde (com correção no produto)', sorted(tags.items()))


if __name__ == '__main__':
    main()
