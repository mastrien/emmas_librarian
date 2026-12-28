import React from 'react';

// What GitHub writes for the notes' Markdown. Anything else is shown as its text only.
const KEPT_TAGS = new Set(['p', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'code', 'pre', 'blockquote', 'del']);
// Their content is not text for the reader.
const SKIPPED_TAGS = new Set(['script', 'style', 'template', 'title']);

function renderChildren(parent: Node): React.ReactNode[] {
  return Array.from(parent.childNodes).map((child, index) => (
    <React.Fragment key={index}>{renderNode(child)}</React.Fragment>
  ));
}

function renderLink(link: Element): React.ReactNode {
  const address = link.getAttribute('href') ?? '';
  if (!address.startsWith('https://')) return renderChildren(link);
  return (
    <a href={address} target="_blank" rel="noreferrer">
      {renderChildren(link)}
    </a>
  );
}

function renderNode(node: Node): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent;
  if (!(node instanceof Element)) return null;
  const tag = node.tagName.toLowerCase();
  if (SKIPPED_TAGS.has(tag)) return null;
  if (tag === 'br') return <br />;
  if (tag === 'hr') return <hr />;
  if (tag === 'a') return renderLink(node);
  // Under the card's own headings, whatever the level in the notes.
  if (/^h[1-6]$/.test(tag)) return <h4>{renderChildren(node)}</h4>;
  if (KEPT_TAGS.has(tag)) return React.createElement(tag, null, ...renderChildren(node));
  return renderChildren(node);
}

/**
 * The notes of a release as formatted text. The updater reads them from the GitHub feed, which sends HTML; it is
 * rebuilt from a short list of tags, without attributes, so nothing in it can run or load in the app.
 *
 * @example <ReleaseNotesText notes="<h2>Versão 1.6.0</h2><ul><li>Aplicativo para Android</li></ul>" />
 */
export const ReleaseNotesText: React.FC<{ notes: string }> = ({ notes }) => {
  const { body } = new DOMParser().parseFromString(notes, 'text/html');
  const isPlainText = body.childElementCount === 0;
  return (
    <div className={`update-notes-text${isPlainText ? ' update-notes-text--plain' : ''}`}>{renderChildren(body)}</div>
  );
};
