import type { ReactElement, ReactNode } from 'react';

const PARTS = /(\*\*[^*]+\*\*|`[^`]+`)/;
const BULLET = /^\s*(?:[-*]|\d+\.)\s+/;

/** Bold words and code. Everything else stays plain text, so nothing can sneak in as HTML. */
function inline(text: string): ReactNode[] {
  return text.split(PARTS).map((part, i) => {
    if (part.startsWith('**')) return <b key={i}>{part.slice(2, -2)}</b>;
    if (part.startsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function Block({ text }: { text: string }): ReactElement {
  const lines = text.split('\n');
  if (lines.every((line) => BULLET.test(line))) {
    return (
      <ul className="grid list-disc gap-1 pl-4">
        {lines.map((line, i) => (
          <li key={i}>{inline(line.replace(BULLET, ''))}</li>
        ))}
      </ul>
    );
  }
  if (lines[0].startsWith('#')) return <b>{inline(lines[0].replace(/^#+\s*/, ''))}</b>;
  return <p className="whitespace-pre-line">{inline(text)}</p>;
}

/** The few marks of Markdown that an answer in a chat needs. */
export const Prose = ({ text }: { text: string }): ReactElement => (
  <div className="grid gap-2 text-sm leading-relaxed wrap-anywhere">
    {text
      .split(/\n{2,}|\n(?=\s*[-*]\s)(?<!\n\s*[-*].*\n)/)
      .filter((block) => block.trim())
      .map((block, i) => (
        <Block key={i} text={block.trim()} />
      ))}
  </div>
);
