"""Diagramas das abordagens full, routed e decided da avaliação do harness.

Uso: python -X utf8 docs/dados/modelos/gerar_diagramas.py
Fontes dos fatos: docs/artigo-estrutura-experimento.md, seção 6; core/harness/RoutedToolkit.ts; core/agent/decidedEpisode.ts.
"""
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyBboxPatch  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'figuras' / 'modelos'
INK, MUTED, LINE = '#191919', '#666666', '#b0b0b0'
FILL = {'modelo': ('#dbe7f7', '#1c5cab'), 'decisao': ('#fde5d3', '#c9622a'), 'neutro': ('#f1f1f1', '#8a8a8a'),
        'reserva': ('#ffffff', '#8a8a8a')}
MAIN_Y, BOX_H = 18.0, 15.0


def box(axis: plt.Axes, x: float, y: float, w: float, h: float, text: str, kind: str, dashed: bool = False) -> None:
    face, edge = FILL[kind]
    axis.add_patch(FancyBboxPatch((x, y), w, h, boxstyle='round,pad=0.4,rounding_size=1.2', facecolor=face,
                                  edgecolor=edge, linewidth=1.1, linestyle='--' if dashed else '-'))
    axis.text(x + w / 2, y + h / 2, text, ha='center', va='center', fontsize=7.4, color=INK, linespacing=1.35)


def arrow(axis: plt.Axes, start: tuple[float, float], end: tuple[float, float], style: str = '->',
          dashed: bool = False) -> None:
    axis.annotate('', xy=end, xytext=start, arrowprops={'arrowstyle': style, 'color': MUTED, 'linewidth': 1.0,
                                                      'linestyle': '--' if dashed else '-', 'shrinkA': 0, 'shrinkB': 0})


def note(axis: plt.Axes, x: float, y: float, text: str, ha: str = 'left') -> None:
    axis.text(x, y, text, ha=ha, va='center', fontsize=7, color=MUTED, linespacing=1.35)


def header(axis: plt.Axes, name: str, subtitle: str) -> None:
    axis.text(0, 39.5, name, fontsize=10, fontweight='bold', color=INK, va='center')
    axis.text(len(name) * 1.9 + 3, 39.5, subtitle, fontsize=8, color=MUTED, va='center')


def library(axis: plt.Axes, x: float, w: float) -> None:
    """A biblioteca fica sob o modelo de linguagem; o modelo chama ferramentas e recebe os resultados."""
    box(axis, x, 1.5, w, 8.5, 'Biblioteca\nexecuta as ferramentas', 'neutro')
    arrow(axis, (x + w / 2, MAIN_Y - 0.4), (x + w / 2, 10.6), '<->')


def row_full(axis: plt.Axes) -> None:
    header(axis, 'full', 'ninguém escolhe o assunto: o modelo vê todas as ferramentas')
    box(axis, 0, MAIN_Y, 13, BOX_H, 'Pedido da\npessoa', 'neutro')
    box(axis, 22, MAIN_Y, 36, BOX_H, 'Modelo de linguagem\nvê as 81 ferramentas\ndesde o primeiro passo', 'modelo')
    box(axis, 80, MAIN_Y, 20, BOX_H, 'Resposta\nà pessoa', 'neutro')
    arrow(axis, (13.6, MAIN_Y + BOX_H / 2), (21.4, MAIN_Y + BOX_H / 2))
    arrow(axis, (58.6, MAIN_Y + BOX_H / 2), (79.4, MAIN_Y + BOX_H / 2))
    library(axis, 22, 36)
    note(axis, 64, 5.5, 'só as definições das 81 ferramentas\nocupam cerca de 8 mil tokens do prompt')


def row_routed(axis: plt.Axes) -> None:
    header(axis, 'routed', 'o próprio modelo escolhe os assuntos')
    box(axis, 0, MAIN_Y, 13, BOX_H, 'Pedido da\npessoa', 'neutro')
    box(axis, 22, MAIN_Y, 36, BOX_H, 'Modelo de linguagem\n1. vê só a ferramenta select_areas\n'
        '2. escolhe os assuntos do pedido\n3. passa a ver as ferramentas deles', 'modelo')
    box(axis, 80, MAIN_Y, 20, BOX_H, 'Resposta\nà pessoa', 'neutro')
    arrow(axis, (13.6, MAIN_Y + BOX_H / 2), (21.4, MAIN_Y + BOX_H / 2))
    arrow(axis, (58.6, MAIN_Y + BOX_H / 2), (79.4, MAIN_Y + BOX_H / 2))
    library(axis, 22, 36)
    note(axis, 64, 5.5, 'pode chamar select_areas de novo para\nsomar assuntos; não há reserva')


def row_decided(axis: plt.Axes) -> None:
    header(axis, 'decided', 'um modelo de decisão separado (d1-2B) escolhe os assuntos')
    box(axis, 0, MAIN_Y, 12, BOX_H, 'Pedido da\npessoa', 'neutro')
    box(axis, 17, MAIN_Y, 24, BOX_H, 'Modelo de decisão\nescolhe 2 entre 15\nassuntos, sem gerar\ntexto', 'decisao')
    box(axis, 47, MAIN_Y, 29, BOX_H, 'Modelo de linguagem\nvê só as ferramentas\ndesses 2 assuntos', 'modelo')
    box(axis, 82, MAIN_Y, 18, BOX_H, 'Resposta\nà pessoa', 'neutro')
    arrow(axis, (12.6, MAIN_Y + BOX_H / 2), (16.4, MAIN_Y + BOX_H / 2))
    arrow(axis, (41.6, MAIN_Y + BOX_H / 2), (46.4, MAIN_Y + BOX_H / 2))
    arrow(axis, (76.6, MAIN_Y + BOX_H / 2), (81.4, MAIN_Y + BOX_H / 2))
    library(axis, 47, 29)
    box(axis, 0.5, 0.8, 43, 12, 'Reserva: refaz no modo full\n(81 ferramentas) se o roteador falha,\na tentativa não responde ou usa\nferramenta de fora, sem ter alterado a biblioteca', 'reserva', dashed=True)
    arrow(axis, (47, MAIN_Y + 1), (40, 13.4), dashed=True)


ROWS = [('full', row_full), ('routed', row_routed), ('decided', row_decided)]


def prepare(axis: plt.Axes) -> None:
    axis.set_xlim(-1, 101)
    axis.set_ylim(0, 42)
    axis.axis('off')


def save(figure: plt.Figure, name: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    figure.savefig(OUT / f'{name}.png', dpi=300)
    figure.savefig(OUT / f'{name}.svg', metadata={'Date': None})
    plt.close(figure)


def main() -> None:
    figure, axes = plt.subplots(3, 1, figsize=(6.3, 6.6))
    figure.subplots_adjust(left=0.01, right=0.99, top=0.995, bottom=0.005, hspace=0.04)
    for axis, (_, draw) in zip(axes, ROWS):
        prepare(axis)
        draw(axis)
    save(figure, 'abordagens_comparacao')
    for name, draw in ROWS:
        figure, axis = plt.subplots(figsize=(6.3, 2.25))
        figure.subplots_adjust(left=0.01, right=0.99, top=0.995, bottom=0.005)
        prepare(axis)
        draw(axis)
        save(figure, f'abordagem_{name}')
    print('diagramas em', OUT)


if __name__ == '__main__':
    main()
