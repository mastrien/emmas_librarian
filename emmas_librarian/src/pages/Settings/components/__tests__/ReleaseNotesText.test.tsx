import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReleaseNotesText } from '../ReleaseNotesText';

// As the GitHub feed sends the notes of 1.6.0, shortened.
const GITHUB_NOTES = `<h2>Versão 1.6.0 — Aplicativo para Android</h2>
<p><strong>Sincronização</strong></p>
<ul>
<li>Em Configurações, &quot;Acesso pelo celular&quot;, ligue a sincronização.</li>
<li>Baixe o arquivo <code>.apk</code> pelo celular.</li>
</ul>`;

describe('ReleaseNotesText', () => {
  it('shows the HTML of the GitHub feed as formatted text, not as tags', () => {
    const { container } = render(<ReleaseNotesText notes={GITHUB_NOTES} />);

    expect(screen.getByRole('heading', { name: 'Versão 1.6.0 — Aplicativo para Android' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Em Configurações, "Acesso pelo celular", ligue a sincronização.',
      'Baixe o arquivo .apk pelo celular.',
    ]);
    expect(screen.getByText('Sincronização').tagName).toBe('STRONG');
    expect(screen.getByText('.apk').tagName).toBe('CODE');
    expect(container.textContent).not.toMatch(/<\/?\w+>/);
  });

  it('keeps the line breaks of notes written as plain text', () => {
    const { container } = render(<ReleaseNotesText notes={'Corrige o leitor\nCorrige a busca'} />);

    expect(container.firstElementChild).toHaveClass('update-notes-text--plain');
    expect(container.textContent).toBe('Corrige o leitor\nCorrige a busca');
  });

  it('opens https links outside the app and shows any other link as text', () => {
    render(
      <ReleaseNotesText
        notes={'<p><a href="https://github.com/mastrien">site</a> <a href="javascript:alert(1)">outro</a></p>'}
      />,
    );

    const link = screen.getByRole('link', { name: 'site' });
    expect(link).toHaveAttribute('href', 'https://github.com/mastrien');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText(/outro/)).toBeInTheDocument();
  });

  it('drops scripts, images and attributes, and keeps the text of unknown tags', () => {
    const { container } = render(
      <ReleaseNotesText
        notes={
          '<p onclick="alert(1)" style="color:red">Texto</p><script>alert(2)</script><img src="x" onerror="alert(3)"><section>Seção</section>'
        }
      />,
    );

    expect(container.querySelector('script, img, section, [onclick], [style]')).toBeNull();
    expect(container.textContent).toBe('TextoSeção');
  });
});
