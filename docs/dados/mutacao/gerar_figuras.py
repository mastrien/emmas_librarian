"""Gera as figuras dos testes de mutação a partir de por_arquivo.csv.

Uso (de qualquer pasta, com matplotlib instalado): python docs/dados/mutacao/gerar_figuras.py
"""
import csv
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / 'figuras' / 'mutacao'
BLUE, ORANGE, GRAY = '#1c5cab', '#f08a4b', '#d4d4d4'
INK, MUTED = '#191919', '#666666'
AREAS = ['adapters', 'src (base)', 'core', 'src/pages', 'src/components', 'Total']
PREFIXES = [('adapters/', 'adapters'), ('core/', 'core'), ('src/pages/', 'src/pages'),
            ('src/components/', 'src/components'), ('src/', 'src (base)')]
# Conferência contra a tabela de docs/testes-de-mutacao.md: se divergir, a figura não sai.
EXPECTED = {'adapters': 85.69, 'core': 78.67, 'src (base)': 83.33, 'src/components': 57.94,
            'src/pages': 65.81, 'Total': 70.73}


def read_files() -> list[dict[str, str]]:
    with open(HERE / 'por_arquivo.csv', encoding='utf-8', newline='') as handle:
        return list(csv.DictReader(handle))


def area_of(path: str) -> str:
    for prefix, area in PREFIXES:
        if path.startswith(prefix):
            return area
    raise ValueError(f'arquivo fora das áreas: {path!r}; esperado adapters/, core/ ou src/')


def outcome(row: dict[str, str]) -> tuple[int, int, int]:
    detected = int(row['mortos']) + int(row['timeout'])
    return detected, int(row['sobreviventes']), int(row['sem_cobertura'])


def totals_by_area(rows: list[dict[str, str]]) -> dict[str, list[int]]:
    totals = {area: [0, 0, 0] for area in AREAS}
    for row in rows:
        for area in (area_of(row['arquivo']), 'Total'):
            totals[area] = [a + b for a, b in zip(totals[area], outcome(row))]
    check_totals(totals)
    return totals


def check_totals(totals: dict[str, list[int]]) -> None:
    for area, expected in EXPECTED.items():
        score = round(100 * totals[area][0] / sum(totals[area]), 2)
        if score != expected:
            raise ValueError(f'{area}: score {score}, esperado {expected}')


def br(value: float) -> str:
    return f'{value:.1f}'.replace('.', ',')


def thousands(value: int) -> str:
    return f'{value:,}'.replace(',', '.')


def style(axis: plt.Axes) -> None:
    for side in ('top', 'right', 'left'):
        axis.spines[side].set_visible(False)
    axis.spines['bottom'].set_color(GRAY)
    axis.tick_params(colors=MUTED, length=0)


def draw_bar(axis: plt.Axes, y: int, counts: list[int]) -> None:
    left = 0.0
    widths = [100 * count / sum(counts) for count in counts]
    for width, color in zip(widths, (BLUE, ORANGE, GRAY)):
        axis.barh(y, width, left=left, color=color, edgecolor='white', linewidth=1.5, height=0.68)
        left += width
    label(axis, widths[0] / 2, y, widths[0], 'white')
    label(axis, widths[0] + widths[1] / 2, y, widths[1], INK)
    # Segmento estreito demais para o texto: o valor de "sem cobertura" vai à direita da barra.
    label(axis, 105, y, widths[2], MUTED)


def label(axis: plt.Axes, x: float, y: float, value: float, ink: str) -> None:
    axis.text(x, y, f'{br(value)}%', ha='center', va='center', color=ink, fontsize=8.5)


def figure_by_area(totals: dict[str, list[int]]) -> None:
    figure, axis = plt.subplots(figsize=(6.3, 3.1), layout='constrained')
    positions = [0, 1, 2, 3, 4, 5.4]
    for y, area in zip(positions, AREAS):
        draw_bar(axis, y, totals[area])
    axis.set_yticks(positions, [f'{a}\n{thousands(sum(totals[a]))} mutantes' for a in AREAS], fontsize=8.5)
    axis.invert_yaxis()
    axis.set_xlim(0, 110)
    axis.set_xticks(range(0, 101, 25), [f'{v}%' for v in range(0, 101, 25)], fontsize=8.5)
    style(axis)
    axis.spines['bottom'].set_bounds(0, 100)
    figure.legend(['Detectados', 'Sobreviventes', 'Sem cobertura'], loc='outside upper center', ncols=3,
                  frameon=False, fontsize=9)
    save(figure, 'mutacao_por_area')


def file_scores(rows: list[dict[str, str]]) -> list[float]:
    return [100 * outcome(r)[0] / sum(outcome(r)) for r in rows if sum(outcome(r))]


def figure_by_file(scores: list[float]) -> None:
    figure, axis = plt.subplots(figsize=(6.3, 2.6), layout='constrained')
    counts, _, bars = axis.hist(scores, bins=range(0, 101, 10), color=BLUE, edgecolor='white', linewidth=1.5)
    axis.bar_label(bars, labels=[str(int(c)) for c in counts], color=INK, fontsize=8.5, padding=2)
    axis.set_xticks(range(0, 101, 10), [f'{v}%' for v in range(0, 101, 10)], fontsize=8.5)
    axis.set_yticks([])
    axis.set_xlabel(f'Score de mutação do arquivo ({len(scores)} arquivos com mutantes avaliados)',
                    color=MUTED, fontsize=9)
    axis.margins(y=0.12)
    style(axis)
    save(figure, 'mutacao_por_arquivo')


# Execução de 26/06: o relatório original se perdeu. Restam os totais que o autor registrou num prompt
# (43,24% no total, 61,79% entre cobertos, 4 637 mutantes, 1 392 sem cobertura); detectados e
# sobreviventes saem deles: 2 005 + 1 240 + 1 392 = 4 637.
JUNE = [2005, 1240, 1392]
# Pastas de hoje que correspondem ao escopo de junho (electron/**, src/services, src/utils).
JUNE_EQUIVALENT = ('adapters/', 'core/', 'src/services/', 'src/utils/')


def equivalent_today(rows: list[dict[str, str]]) -> list[int]:
    chosen = [outcome(r) for r in rows if r['arquivo'].startswith(JUNE_EQUIVALENT)]
    return [sum(column) for column in zip(*chosen)]


def figure_june(today: list[int]) -> None:
    figure, axis = plt.subplots(figsize=(6.3, 1.75), layout='constrained')
    bars = [('26/06', JUNE), ('Rodada atual', today)]
    for y, (_, counts) in enumerate(bars):
        draw_bar(axis, y, counts)
    axis.set_yticks([0, 1], [f'{n}\n{thousands(sum(c))} mutantes' for n, c in bars], fontsize=8.5)
    axis.invert_yaxis()
    axis.set_xlim(0, 110)
    axis.set_xticks(range(0, 101, 25), [f'{v}%' for v in range(0, 101, 25)], fontsize=8.5)
    style(axis)
    axis.spines['bottom'].set_bounds(0, 100)
    figure.legend(['Detectados', 'Sobreviventes', 'Sem cobertura'], loc='outside upper center', ncols=3,
                  frameon=False, fontsize=9)
    save(figure, 'mutacao_junho_x_atual')


def save(figure: plt.Figure, name: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    figure.savefig(OUT / f'{name}.png', dpi=300)
    figure.savefig(OUT / f'{name}.svg', metadata={'Date': None})
    plt.close(figure)


def main() -> None:
    rows = read_files()
    figure_by_area(totals_by_area(rows))
    figure_by_file(file_scores(rows))
    figure_june(equivalent_today(rows))
    scores = file_scores(rows)
    print(f'arquivos={len(rows)} avaliados={len(scores)} '
          f'em_100={sum(s == 100 for s in scores)} abaixo_de_50={sum(s < 50 for s in scores)}')


if __name__ == '__main__':
    main()
