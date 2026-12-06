"""Diagramas de sequência das abordagens full, routed e decided da avaliação do harness.

Uso: python -X utf8 docs/dados/modelos/gerar_diagramas.py

O caso mon-1 da avaliação serve aos três. Fatos conferidos em: core/harness/RoutedToolkit.ts (select_areas, ferramentas por
assunto), core/agent/decidedEpisode.ts (decisão, restrição aos 2 assuntos e reserva), core/harness/toolAreas.ts (15 assuntos;
artigos tem 6 comandos e diário, 4) e core/harness/toolAccess.ts (escritas pedem confirmação).
"""
from pathlib import Path

import matplotlib

matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyBboxPatch  # noqa: E402

OUT = Path(__file__).resolve().parents[2] / 'figuras' / 'modelos'
INK, MUTED, LINE = '#191919', '#666666', '#b0b0b0'
FILL = {'pessoa': ('#f1f1f1', '#8a8a8a'), 'decisao': ('#fde5d3', '#c9622a'), 'llm': ('#dbe7f7', '#1c5cab'),
        'biblioteca': ('#f1f1f1', '#8a8a8a')}
X = {'pessoa': 9, 'decisao': 31, 'llm': 60, 'biblioteca': 87}
EXAMPLE = 'Caso mon-1 da avaliação: “Quais buscas estão sendo monitoradas?” (LFM3-1.7B; passou nos três modos)'
UNIT = 0.052  # polegadas por unidade vertical
ROW, HEAD, TOP = 6.6, 11.5, 8.0

# Chamadas e resultados reais dos episódios mon-1 do LFM3-1.7B (eval/runs/2026-11-29T14-46-04, 2026-11-30T16-09-24 e
# 2026-11-30T14-46-38): a área "busca" tem 11 ferramentas e "projetos", 13; o d1-2B deu busca 0,88 e projetos 0,08.
CALL = ('llm', 'biblioteca', '{n}. searchMonitor__overview()', False)
RESULT = ('biblioteca', 'llm', '{n}. resultado: {{dueCount: 0, notices: []}}', True)
ANSWER = ('llm', 'pessoa', '{n}. resposta: não há buscas monitoradas', True)

SPECS = {
    'full': {
        'subtitle': 'ninguém escolhe o assunto: o modelo vê todas as ferramentas',
        'parts': [('pessoa', 'Usuário'), ('llm', 'Modelo de linguagem\n(vê as 81 ferramentas)'),
                  ('biblioteca', 'Núcleo do\nsistema')],
        'messages': [('pessoa', 'llm', '{n}. pedido', False), CALL, RESULT, ANSWER],
    },
    'routed': {
        'subtitle': 'o próprio modelo escolhe os assuntos',
        'parts': [('pessoa', 'Usuário'), ('llm', 'Modelo de linguagem\n(começa vendo só\nselect_areas)'),
                  ('biblioteca', 'Núcleo do\nsistema')],
        'messages': [('pessoa', 'llm', '{n}. pedido', False),
                     ('llm', 'biblioteca', '{n}. select_areas(busca)', False),
                     ('biblioteca', 'llm', '{n}. libera as 11 ferramentas\nde busca', True),
                     CALL, RESULT, ANSWER],
    },
    'decided': {
        'subtitle': 'um modelo de decisão separado escolhe os assuntos',
        'parts': [('pessoa', 'Usuário'), ('decisao', 'Modelo de decisão\n(d1-2B, 15 assuntos,\nsem gerar texto)'),
                  ('llm', 'Modelo de linguagem\n(vê só as 24 ferramentas\ndos 2 assuntos)'),
                  ('biblioteca', 'Núcleo do\nsistema')],
        'messages': [('pessoa', 'decisao', '{n}. pedido', False),
                     ('decisao', 'llm', '{n}. busca (0,88) e projetos (0,08)\n(+ pedido)', False),
                     CALL, RESULT, ANSWER],
        'fallback': ['Reserva (refaz no modo full, com as 81 ferramentas): se o modelo de decisão falha, ou se a tentativa',
                     'termina sem resposta ou usa ferramenta de fora dos 2 assuntos e nenhuma escrita foi executada.'],
    },
}
FOOTER = 'Neste caso só há leitura; as escritas pedem confirmação do usuário antes de serem executadas.'


def content_bottom(spec: dict) -> float:
    """Onde terminam as linhas de vida: acima da caixa de reserva, quando há, e do rodapé."""
    return 13.5 if spec.get('fallback') else 6.5


def height(spec: dict, example: bool) -> float:
    below_last_message = 2.5 + 2.0 + 4.0
    return (content_bottom(spec) + below_last_message + HEAD + (len(spec['messages']) - 1) * ROW + TOP
            + (4 if example else 0))


def header_box(axis: plt.Axes, key: str, label: str, y_top: float) -> None:
    face, edge = FILL[key]
    width = {'pessoa': 14, 'biblioteca': 17}.get(key, 21)
    axis.add_patch(FancyBboxPatch((X[key] - width / 2, y_top - HEAD), width, HEAD, boxstyle='round,pad=0.3,rounding_size=1',
                                  facecolor=face, edgecolor=edge, linewidth=1.1))
    axis.text(X[key], y_top - HEAD / 2, label, ha='center', va='center', fontsize=7, color=INK, linespacing=1.3)


def message(axis: plt.Axes, y: float, source: str, target: str, text: str, number: int, returning: bool) -> None:
    start, end = X[source], X[target]
    direction = 1 if end > start else -1
    axis.annotate('', xy=(end - direction * 0.5, y), xytext=(start + direction * 0.5, y),
                  arrowprops={'arrowstyle': '-|>', 'color': MUTED, 'linewidth': 1.0, 'shrinkA': 0, 'shrinkB': 0,
                              'linestyle': '--' if returning else '-', 'mutation_scale': 8})
    axis.text((start + end) / 2, y + 1.0, text.format(n=number), ha='center', va='bottom', fontsize=6.7, color=INK,
              linespacing=1.25)


def fallback_box(axis: plt.Axes, y_top: float, lines: list[str]) -> None:
    axis.add_patch(FancyBboxPatch((0, y_top - 6.2), 100, 6.2, boxstyle='round,pad=0.3,rounding_size=1', facecolor='white',
                                  edgecolor='#8a8a8a', linewidth=1.0, linestyle='--'))
    axis.text(50, y_top - 3.1, '\n'.join(lines), ha='center', va='center', fontsize=6.6, color=INK, linespacing=1.35)


def draw(axis: plt.Axes, name: str, example: bool) -> None:
    spec = SPECS[name]
    total = height(spec, example)
    axis.set_xlim(-1, 101)
    axis.set_ylim(0, total)
    axis.axis('off')
    axis.text(0, total - 2.5, name, fontsize=10, fontweight='bold', color=INK, va='center')
    axis.text(len(name) * 1.9 + 3, total - 2.5, spec['subtitle'], fontsize=8, color=MUTED, va='center')
    if example:
        axis.text(0, total - 6.4, EXAMPLE, fontsize=7.4, color=MUTED, va='center', style='italic')
    y_top = total - TOP - (4 if example else 0)
    bottom = content_bottom(spec)
    for key, label in spec['parts']:
        axis.plot([X[key], X[key]], [y_top - HEAD, bottom], color=LINE, linewidth=0.9, linestyle=(0, (3, 3)), zorder=0)
        header_box(axis, key, label, y_top)
    for index, (source, target, text, returning) in enumerate(spec['messages'], start=1):
        message(axis, y_top - HEAD - 4 - (index - 1) * ROW - 2.0, source, target, text, index, returning)
    if spec.get('fallback'):
        fallback_box(axis, 11.0, spec['fallback'])
    axis.text(0, 2.6, FOOTER, fontsize=6.6, color=MUTED, va='center')


def save(figure: plt.Figure, name: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    figure.savefig(OUT / f'{name}.png', dpi=300)
    figure.savefig(OUT / f'{name}.svg', metadata={'Date': None})
    plt.close(figure)


def single(name: str) -> None:
    figure, axis = plt.subplots(figsize=(6.3, height(SPECS[name], True) * UNIT))
    figure.subplots_adjust(left=0.01, right=0.99, top=0.995, bottom=0.005)
    draw(axis, name, True)
    save(figure, f'abordagem_{name}')


def combined() -> None:
    heights = [height(SPECS[n], i == 0) for i, n in enumerate(SPECS)]
    figure, axes = plt.subplots(3, 1, figsize=(6.3, sum(heights) * UNIT), gridspec_kw={'height_ratios': heights})
    figure.subplots_adjust(left=0.01, right=0.99, top=0.997, bottom=0.003, hspace=0.02)
    for index, (axis, name) in enumerate(zip(axes, SPECS)):
        draw(axis, name, index == 0)
    save(figure, 'abordagens_comparacao')


def main() -> None:
    combined()
    for name in SPECS:
        single(name)
    print('diagramas em', OUT)


if __name__ == '__main__':
    main()
