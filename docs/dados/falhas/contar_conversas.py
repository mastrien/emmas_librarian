"""Estima, nos registros locais das conversas, quantas vezes testes rodados pelos agentes falharam.

Uso (na raiz do repositório): python -X utf8 docs/dados/falhas/contar_conversas.py
Os registros ficam só na máquina do autor; o script grava apenas contagens (conversas_por_mes.csv).
"""
import csv
import datetime as dt
import json
import re
from collections import Counter
from pathlib import Path

HOME = Path.home()
HERE = Path(__file__).resolve().parent
ANSI = re.compile(r'\x1b\[[0-9;]*[A-Za-z]')
VITEST = re.compile(r'^[ \t]*Tests[ \t]+((?:\d+ \w+(?: \w+)?[ \t]*\|?[ \t]*)+)\((\d+)\)'
                    r'(?:\s+Start at\s+([\d:]+))?(?:\s+Duration\s+([\d.]+\w+))?', re.M)
PLAYWRIGHT = re.compile(r'^(?:\[\d\])?[ \t]*(?:(\d+) failed\b[\s\S]{0,1500}?)?^(?:\[\d\])?[ \t]*(\d+) passed \(([\d.]+[ms]+)\)', re.M)
# Falhas esperadas: fase vermelha do TDD e quebras propositais para provar que um teste detecta o erro.
INTENDED = re.compile(r'(?i)\bRED\b|deve[mr]? falhar|vai falhar|should fail|expected to fail|fail(s|ing)? first'
                      r'|sem a corre|reintroduz|mutante|mutação|mutation|quebr\w+ de propósito|propositalmente')


def jsonl(path):
    for line in path.read_text(encoding='utf-8', errors='replace').splitlines():
        if line.startswith('{'):
            try:
                yield json.loads(line)
            except json.JSONDecodeError:
                continue


def epoch(stamp):
    return dt.datetime.fromisoformat(stamp.replace('Z', '+00:00')).timestamp()


def results(text, ts):
    """Cada resumo de execução encontrado: (executor, chave de repetição, falhou)."""
    text = ANSI.sub('', text)
    for m in VITEST.finditer(text):
        key = (m[1].strip(), m[2], m[3], m[4]) if m[3] else (m[1].strip(), m[2], int(ts // 600))
        yield 'vitest', key, 'failed' in m[1]
    for m in PLAYWRIGHT.finditer(text):
        yield 'playwright', (m[1], m[2], m[3]), bool(m[1])


def claude_text(content):
    if isinstance(content, str):
        return content
    return '\n'.join(p.get('text', '') for p in content or [] if isinstance(p, dict))


def claude_outputs():
    for folder in (HOME / '.claude/projects').glob('*emmas-librarian*'):
        for log in folder.rglob('*.jsonl'):
            said, commands = '', {}
            for row in jsonl(log):
                content = (row.get('message') or {}).get('content')
                for part in content if isinstance(content, list) else []:
                    if part.get('type') == 'text' and row.get('type') == 'assistant':
                        said = part['text']
                    if part.get('type') == 'tool_use':
                        commands[part['id']] = (part['name'], json.dumps(part.get('input'), ensure_ascii=False))
                    if part.get('type') == 'tool_result' and 'timestamp' in row:
                        name, args = commands.get(part.get('tool_use_id'), ('', ''))
                        if name in ('Bash', 'PowerShell', 'Monitor', 'TaskOutput') or '.output' in args:
                            yield ('Claude Code', log.stem, epoch(row['timestamp']),
                                   claude_text(part.get('content')), said + ' ' + args)


def antigravity_outputs():
    for log in (HOME / '.gemini').glob('antigravity*/brain/*/.system_generated/logs/transcript.jsonl'):
        if 'emmas_librarian' not in log.read_text(encoding='utf-8', errors='replace'):
            continue
        session, said, last = log.parts[-4], '', log.stat().st_mtime
        for row in jsonl(log):
            if row.get('type') == 'PLANNER_RESPONSE':
                said = str(row.get('content') or row.get('thinking') or '')
            elif row.get('type') in ('RUN_COMMAND', 'GENERIC', 'SYSTEM_MESSAGE'):
                last = epoch(row['created_at'])
                yield 'Antigravity', session, last, str(row.get('content', '')), said
        for task in (log.parents[1] / 'tasks').glob('*.log'):
            yield 'Antigravity', session, task.stat().st_mtime, task.read_text(encoding='utf-8', errors='replace'), ''


def gemini_outputs():
    for chat in (HOME / '.gemini/tmp').glob('emmas-librarian*/chats/**/*.json*'):
        said = ''
        for row in jsonl(chat):
            for message in [row] + list((row.get('$set') or {}).get('messages') or []):
                if message.get('type') != 'gemini':
                    continue
                said = claude_text(message.get('content')) or said
                for call in message.get('toolCalls') or []:
                    if call.get('name') == 'run_shell_command':
                        text = json.dumps(call.get('result'), ensure_ascii=False).replace('\\n', '\n')
                        yield 'Gemini CLI', chat.stem, epoch(message['timestamp']), text, said


def collect():
    seen, runs = set(), []
    outputs = [*claude_outputs(), *antigravity_outputs(), *gemini_outputs()]
    for tool, session, ts, text, context in sorted(outputs, key=lambda o: o[2]):
        for runner, key, failed in results(text, ts):
            if (runner, key) not in seen:
                seen.add((runner, key))
                runs.append((tool, session, runner, ts, failed, bool(INTENDED.search(context[-600:]))))
    return runs


def episodes(runs):
    """Um episódio começa numa falha e dura até a próxima execução sem falha do mesmo executor na sessão."""
    open_now, found = {}, []
    for tool, session, runner, ts, failed, intended in runs:
        key = (session, runner)
        if failed and key not in open_now:
            open_now[key] = [tool, ts, intended, False]
            found.append(open_now[key])
        elif not failed and key in open_now:
            open_now.pop(key)[3] = True
    return found


def main():
    runs = collect()
    found = episodes(runs)
    table = {}
    for tool, _, _, ts, failed, _ in runs:
        row = table.setdefault((dt.datetime.fromtimestamp(ts).strftime('%Y-%m'), tool), Counter())
        row.update(execucoes=1, com_falha=int(failed))
    for tool, ts, intended, solved in found:
        row = table[(dt.datetime.fromtimestamp(ts).strftime('%Y-%m'), tool)]
        row.update(episodios=1, provaveis_propositais=int(intended), episodios_que_voltaram_a_passar=int(solved),
                   estimativa_util=int(not intended))
    columns = ['execucoes', 'com_falha', 'episodios', 'provaveis_propositais', 'estimativa_util',
               'episodios_que_voltaram_a_passar']
    with open(HERE / 'conversas_por_mes.csv', 'w', encoding='utf-8', newline='') as handle:
        writer = csv.writer(handle, lineterminator='\n')
        writer.writerow(['mes', 'ferramenta'] + columns)
        writer.writerows([*key, *[table[key][c] for c in columns]] for key in sorted(table))
    total = sum(table.values(), Counter())
    print({c: total[c] for c in columns})
    for tool in ('Gemini CLI', 'Antigravity', 'Claude Code'):
        part = sum((v for k, v in table.items() if k[1] == tool), Counter())
        print(tool, {c: part[c] for c in columns})
    print('por executor', Counter((r[2], r[4]) for r in runs))


if __name__ == '__main__':
    main()
