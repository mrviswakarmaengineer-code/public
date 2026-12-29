import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  className?: string;
}

type Segment =
  | { kind: 'text'; value: string }
  | { kind: 'inline'; value: string }
  | { kind: 'display'; value: string };

function tokenizeMath(input: string): Segment[] {
  const segments: Segment[] = [];
  const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: input.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined) {
      segments.push({ kind: 'display', value: match[1] });
    } else if (match[2] !== undefined) {
      segments.push({ kind: 'inline', value: match[2] });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({ kind: 'text', value: input.slice(lastIndex) });
  }
  return segments;
}

const MathSpan: React.FC<{ tex: string; display: boolean }> = ({ tex, display }) => {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        trust: false,
        strict: false,
        output: 'html',
      });
    } catch {
      return null;
    }
  }, [tex, display]);

  if (html === null) {
    return <span className="font-mono text-sm">{display ? `$$${tex}$$` : `$${tex}$`}</span>;
  }

  return display ? (
    <span className="block my-2 overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span className="inline-block align-baseline" dangerouslySetInnerHTML={{ __html: html }} />
  );
};

export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const segments = useMemo(() => tokenizeMath(text || ''), [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.kind === 'text' ? (
          <React.Fragment key={idx}>{seg.value}</React.Fragment>
        ) : (
          <MathSpan key={idx} tex={seg.value} display={seg.kind === 'display'} />
        )
      )}
    </span>
  );
};
