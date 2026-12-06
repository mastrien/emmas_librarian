"""Gera as figuras da avaliação dos modelos (Colab final e rodada local) a partir dos dados versionados.

Uso (de qualquer pasta, com matplotlib): python -X utf8 docs/dados/modelos/gerar_figuras.py
"""
import csv
import json
import statistics
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]
RUNS = ROOT / 'emmas_librarian/core/harness/eval/runs'
COLAB = RUNS / 'colab-2026-11-26/analise'
OUT = ROOT / 'docs/figuras/modelos'
INK, MUTED, LINE = '#191919', '#666666', '#d4d4d4'
MODES = [('full', '#1c5cab', 'o'), ('routed', '#f08a4b', 's'), ('decided', '#7a7a7a', '^')]
NAMES = {'lfm3-1.7b': 'LFM3-1.7B', 'spark-x2.6-4b': 'Spark-X2.6-4B', 'qwen3.5-9b': 'Qwen3.5-9B',
         'granite-4.2-3b': 'Granite 4.2-3B', 'qwen3.5-2b': 'Qwen3.5-2B', 'gemma-4-e4b': 'Gemma 4 E4B',
         'qwen3.5-4b': 'Qwen3.5-4B', 'lfm2.5-2.6b': 'LFM2.5-2.6B', 'minicpm5-2b': 'MiniCPM5-2B',
         'lfm2.5-8b-a1b': 'LFM2.5-8B-A1B'}
LOCAL = {'lfm3-1.7b': ['2026-11-29T14-46-04', '2026-11-30T16-09-24', '2026-11-30T14-46-38'],
         'qwen3.5-4b': ['2026-11-29T14-14-35', '2026-11-30T15-48-07', '2026-11-30T14-27-59'],
         'spark-x2.6-4b': ['2026-11-30T17-56-45', '2026-11-30T20-25-13', '2026-11-30T19-29-50']}
# Conferência contra a tabela de docs/avaliacao-modelos.md (acertos, mediana em s, tempo total em min).
EXPECTED = {('lfm3-1.7b', 'full'): (66, 58.1, 85.6), ('lfm3-1.7b', 'decided'): (65, 34.7, 60.2),
            ('lfm3-1.7b', 'routed'): (59, 68.0, 95.3), ('qwen3.5-4b', 'full'): (61, 11.0, 30.8),
            ('qwen3.5-4b', 'decided'): (61, 13.0, 18.0), ('qwen3.5-4b', 'routed'): (55, 15.8, 20.8),
            ('spark-x2.6-4b', 'full'): (64, 35.1, 92.8), ('spark-x2.6-4b', 'decided'): (62, 32.2, 55.1),
            ('spark-x2.6-4b', 'routed'): (68, 50.4, 153.4)}


def table(name: str) -> list[dict[str, str]]:
    with open(COLAB / name, encoding='utf-8', newline='') as handle:
        return list(csv.DictReader(handle))


def br(value: float, places: int = 1) -> str:
    return f'{value:.{places}f}'.replace('.', ',')


def style(axis: plt.Axes) -> None:
    for side in ('top', 'right', 'left'):
        axis.spines[side].set_visible(False)
    axis.spines['bottom'].set_color(LINE)
    axis.tick_params(colors=MUTED, length=0, labelsize=8.5)
    axis.grid(axis='x', color=LINE, linewidth=0.6)
    axis.set_axisbelow(True)


def legend(figure: plt.Figure, handles: list) -> None:
    figure.legend(handles, [m for m, _, _ in MODES], loc='outside upper center', ncols=3, frameon=False, fontsize=9)


def save(figure: plt.Figure, name: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    figure.savefig(OUT / f'{name}.png', dpi=300)
    figure.savefig(OUT / f'{name}.svg', metadata={'Date': None})
    plt.close(figure)


def accuracy_points(axis: plt.Axes, rows: dict, models: list[str]) -> list:
    handles = []
    for offset, (mode, color, marker) in zip((-0.24, 0, 0.24), MODES):
        found = [rows[model, mode] for model in models]
        values = [float(r['fazer algo %']) for r in found]
        errors = [[v - float(r['IC95% inf']) for v, r in zip(values, found)],
                  [float(r['IC95% sup']) - v for v, r in zip(values, found)]]
        ys = [i + offset for i in range(len(models))]
        handles.append(axis.errorbar(values, ys, xerr=errors, fmt=marker, color=color, ecolor=color,
                                     markersize=5, elinewidth=1))
    return handles


def figure_accuracy() -> None:
    rows = {(r['modelo'], r['abordagem']): r for r in table('resumo.csv')}
    models = sorted(NAMES, key=lambda m: -max(float(rows[m, mode]['fazer algo %']) for mode, _, _ in MODES))
    figure, axis = plt.subplots(figsize=(6.3, 6.2), layout='constrained')
    handles = accuracy_points(axis, rows, models)
    axis.set_yticks(range(len(models)), [NAMES[m] for m in models])
    axis.invert_yaxis()
    for y in range(len(models) - 1):
        axis.axhline(y + 0.5, color=LINE, linewidth=0.6)
    axis.set_xlim(10, 100)
    axis.set_xlabel('Acerto nos 44 casos de fazer algo (%), com intervalo de 95%', color=MUTED, fontsize=9)
    style(axis)
    legend(figure, handles)
    save(figure, 'colab_acerto_por_modelo')


# Rótulos do canto lotado do gráfico, ligados ao melhor ponto de cada modelo por uma linha.
CALLOUTS = {'qwen3.5-2b': (1.0, 68), 'lfm2.5-2.6b': (2.15, 74), 'minicpm5-2b': (1.45, 93.5), 'gemma-4-e4b': (4.45, 92)}


def total_share(row: dict[str, str]) -> float:
    """Acertos sobre os 72 casos, em %."""
    return 100 * int(row['acertos']) / int(row['casos'])


def label_model(axis: plt.Axes, model: str, size: float, top: float) -> None:
    if model in CALLOUTS:
        axis.annotate(NAMES[model], (size, top), xytext=CALLOUTS[model], fontsize=8, color=INK, ha='center',
                      arrowprops={'arrowstyle': '-', 'color': MUTED, 'linewidth': 0.7, 'shrinkB': 5})
        return
    right = size > 5.5
    axis.annotate(NAMES[model], (size, top), textcoords='offset points', fontsize=8, color=INK,
                  xytext=(4 if right else 0, 7), ha='right' if right else 'center')


def figure_size() -> None:
    sizes = {r['modelo']: float(r['GB do arquivo']) for r in table('melhor_por_modelo.csv')}
    rows = table('resumo.csv')
    figure, axis = plt.subplots(figsize=(6.3, 4.2), layout='constrained')
    handles = []
    for mode, color, marker in MODES:
        found = [r for r in rows if r['abordagem'] == mode]
        handles.append(axis.scatter([sizes[r['modelo']] for r in found], [total_share(r) for r in found],
                                    color=color, marker=marker, s=30, zorder=3))
    for model, size in sizes.items():
        label_model(axis, model, size, max(total_share(r) for r in rows if r['modelo'] == model))
    axis.set_xlim(0.6, 6.0)
    axis.set_ylim(50, 98)
    axis.set_xlabel('Tamanho do arquivo do modelo (GB, Q4_K_M)', color=MUTED, fontsize=9)
    axis.set_ylabel('Acerto total nos 72 casos (%)', color=MUTED, fontsize=9)
    style(axis)
    axis.grid(axis='y', color=LINE, linewidth=0.6)
    legend(figure, handles)
    save(figure, 'colab_tamanho_x_acerto')


def local_run(model: str, stamp: str) -> tuple[str, tuple[int, float, float]]:
    summary = json.loads((RUNS / f'{stamp}_{model}/summary.json').read_text(encoding='utf-8'))
    median = statistics.median(r['wallMs'] for r in summary['results']) / 1000
    return summary['mode'], (summary['passed'], round(median, 1), round(summary['totalWallMs'] / 60000, 1))


def local_results() -> dict:
    found = {}
    for model, stamps in LOCAL.items():
        for stamp in stamps:
            mode, values = local_run(model, stamp)
            found[model, mode] = values
    for key, expected in EXPECTED.items():
        got = found[key]
        if got[0] != expected[0] or abs(got[1] - expected[1]) > 0.15 or abs(got[2] - expected[2]) > 0.15:
            raise ValueError(f'{key}: calculado {got}, esperado {expected} (tabela do diário)')
    return found


def time_panel(axis: plt.Axes, found: dict, column: int, title: str) -> list:
    handles = []
    for offset, (mode, color, _) in zip((-0.26, 0, 0.26), MODES):
        values = [found[model, mode][column] for model in LOCAL]
        bars = axis.barh([i + offset for i in range(len(LOCAL))], values, height=0.24, color=color)
        axis.bar_label(bars, labels=[br(v) for v in values], padding=3, fontsize=8, color=INK)
        handles.append(bars)
    axis.set_xlabel(title, color=MUTED, fontsize=9)
    axis.invert_yaxis()
    axis.margins(x=0.18)
    style(axis)
    return handles


def figure_local_times_accuracy(found: dict) -> None:
    """Tempo mediano, tempo total e acerto total (de 72) dos três modelos locais, lado a lado."""
    figure, axes = plt.subplots(1, 3, figsize=(6.3, 3.0), sharey=True, layout='constrained')
    handles = time_panel(axes[0], found, 1, 'Mediana por caso (s)')
    time_panel(axes[1], found, 2, 'Tempo total (min)')
    for offset, (mode, color, _) in zip((-0.26, 0, 0.26), MODES):
        values = [100 * found[model, mode][0] / 72 for model in LOCAL]
        bars = axes[2].barh([i + offset for i in range(len(LOCAL))], values, height=0.24, color=color)
        axes[2].bar_label(bars, labels=[br(v) for v in values], padding=3, fontsize=8, color=INK)
    axes[2].set_xlim(0, 118)
    axes[2].set_xlabel('Acerto total (% de 72)', color=MUTED, fontsize=9)
    style(axes[2])
    axes[0].set_yticks(range(len(LOCAL)), [NAMES[m] for m in LOCAL])
    axes[0].invert_yaxis()
    legend(figure, handles)
    save(figure, 'local_tempos_acerto')


def figure_local_times(found: dict) -> None:
    figure, axes = plt.subplots(1, 2, figsize=(6.3, 3.0), sharey=True, layout='constrained')
    handles = time_panel(axes[0], found, 1, 'Mediana por caso (s)')
    time_panel(axes[1], found, 2, 'Tempo total dos 72 casos (min)')
    axes[0].set_yticks(range(len(LOCAL)), [f'{NAMES[m]}' for m in LOCAL])
    axes[0].invert_yaxis()
    legend(figure, handles)
    save(figure, 'local_tempos')


KINDS = [('caminho feliz', 'Caminho feliz'), ('armadilha', 'Armadilha'), ('erro esperado', 'Erro esperado'),
         ('recusa', 'Recusa')]
LOCAL_KINDS = {'happy': 'caminho feliz', 'trap': 'armadilha', 'error': 'erro esperado', 'refusal': 'recusa'}


def colab_kinds() -> dict:
    """Acertos por tipo de caso de cada modelo e abordagem, lidos de resumo.csv (por exemplo '24/26')."""
    found = {}
    for row in table('resumo.csv'):
        counts = {k: tuple(map(int, row[k].split('/'))) for k in ('caminho feliz', 'armadilha', 'erro esperado')}
        counts['recusa'] = (int(row['recusas']), int(row['de recusas']))
        found[row['modelo'], row['abordagem']] = counts
    return found


def local_kinds() -> dict:
    found = {}
    for model, stamps in LOCAL.items():
        for stamp in stamps:
            summary = json.loads((RUNS / f'{stamp}_{model}/summary.json').read_text(encoding='utf-8'))
            counts = {k: [0, 0] for k in LOCAL_KINDS.values()}
            for result in summary['results']:
                counts[LOCAL_KINDS[result['kind']]][0] += bool(result['pass'])
                counts[LOCAL_KINDS[result['kind']]][1] += 1
            found[model, summary['mode']] = {k: tuple(v) for k, v in counts.items()}
    return found


def check_kinds(found: dict, totals: dict) -> None:
    """Os quatro tipos somam os acertos totais e os 72 casos; se não somarem, a figura não sai."""
    for key, counts in found.items():
        if sum(v[1] for v in counts.values()) != 72 or sum(v[0] for v in counts.values()) != totals[key]:
            raise ValueError(f'{key}: tipos não somam o total ({counts}, total {totals[key]})')


def kind_panels(found: dict, models: list[str], size: tuple[float, float], name: str) -> None:
    figure, axes = plt.subplots(2, 2, figsize=size, sharey=True, layout='constrained')
    handles = []
    for axis, (kind, title) in zip(axes.flat, KINDS):
        total = next(iter(found.values()))[kind][1]
        for offset, (mode, color, marker) in zip((-0.24, 0, 0.24), MODES):
            values = [100 * found[m, mode][kind][0] / found[m, mode][kind][1] for m in models]
            handles = [*handles, axis.scatter(values, [i + offset for i in range(len(models))], color=color,
                                              marker=marker, s=22, zorder=3)][-3:]
        axis.set_title(f'{title} ({total} casos)', fontsize=9, color=INK)
        axis.set_xlim(-5, 105)
        axis.set_xticks(range(0, 101, 25), [f'{v}%' for v in range(0, 101, 25)])
        for y in range(len(models) - 1):
            axis.axhline(y + 0.5, color=LINE, linewidth=0.5)
        style(axis)
    axes[0, 0].set_yticks(range(len(models)), [NAMES[m] for m in models])
    axes[0, 0].invert_yaxis()
    legend(figure, handles)
    save(figure, name)


def figure_kinds(colab: dict, totals: dict, local: dict, local_totals: dict) -> None:
    check_kinds(colab, totals)
    check_kinds(local, local_totals)
    models = sorted(NAMES, key=lambda m: -max(totals[m, mode] for mode, _, _ in MODES))
    kind_panels(colab, models, (6.3, 6.6), 'colab_acerto_por_tipo')
    kind_panels(local, list(LOCAL), (6.3, 3.6), 'local_acerto_por_tipo')


def matrix_panel(axis: plt.Axes, found: dict, models: list[str], kind: str, title: str) -> None:
    cmap = matplotlib.colors.LinearSegmentedColormap.from_list('azul', ['#eef3fb', '#1c5cab'])
    shares = [[found[m, mode][kind][0] / found[m, mode][kind][1] for mode, _, _ in MODES] for m in models]
    axis.imshow(shares, cmap=cmap, vmin=0, vmax=1, aspect='auto')
    for row, model in enumerate(models):
        for col, (mode, _, _) in enumerate(MODES):
            ink = 'white' if shares[row][col] > 0.6 else INK
            axis.text(col, row, str(found[model, mode][kind][0]), ha='center', va='center', color=ink, fontsize=8)
    total = found[models[0], 'full'][kind][1]
    axis.set_title(f'{title} (de {total})', fontsize=9, color=INK)
    axis.set_xticks(range(3), [m for m, _, _ in MODES], fontsize=7.5, color=MUTED, rotation=35, ha='right', rotation_mode='anchor')
    axis.tick_params(length=0)
    for side in axis.spines.values():
        side.set_visible(False)


def figure_matrix(found: dict, totals: dict) -> None:
    """Acertos de cada modelo e abordagem em cada um dos quatro tipos de caso (cor = fração acertada)."""
    check_kinds(found, totals)
    models = sorted(NAMES, key=lambda m: -max(totals[m, mode] for mode, _, _ in MODES))
    figure, axes = plt.subplots(1, 4, figsize=(6.3, 4.1), sharey=True, layout='constrained')
    for axis, (kind, title) in zip(axes, KINDS):
        matrix_panel(axis, found, models, kind, title)
    axes[0].set_yticks(range(len(models)), [NAMES[m] for m in models], fontsize=8.5, color=MUTED)
    save(figure, 'colab_matriz_por_tipo')


def main() -> None:
    figure_accuracy()
    figure_size()
    found = local_results()
    figure_local_times(found)
    figure_local_times_accuracy(found)
    totals = {(r['modelo'], r['abordagem']): int(r['acertos']) for r in table('resumo.csv')}
    figure_kinds(colab_kinds(), totals, local_kinds(), {k: v[0] for k, v in found.items()})
    figure_matrix(colab_kinds(), totals)
    print('figuras em', OUT)


if __name__ == '__main__':
    main()
