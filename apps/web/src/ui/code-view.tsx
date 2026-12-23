import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import {
  HighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
  type StreamParser,
} from '@codemirror/language';
import * as clike from '@codemirror/legacy-modes/mode/clike';
import { go } from '@codemirror/legacy-modes/mode/go';
import { ruby } from '@codemirror/legacy-modes/mode/ruby';
import { rust } from '@codemirror/legacy-modes/mode/rust';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { standardSQL } from '@codemirror/legacy-modes/mode/sql';
import { swift } from '@codemirror/legacy-modes/mode/swift';
import { search, searchKeymap } from '@codemirror/search';
import { EditorState, Text, type Extension } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { useEffect, useRef } from 'react';
import { messages } from '../messages.js';

const legacy = (parser: StreamParser<unknown>) => (): Extension => StreamLanguage.define(parser);

/** By the language names of the analyzer. Languages without an entry are shown without colours. */
const LANGUAGES: Readonly<Record<string, () => Extension>> = {
  TypeScript: () => javascript({ typescript: true, jsx: true }),
  JavaScript: () => javascript({ jsx: true }),
  Python: python,
  HTML: html,
  Vue: html,
  Svelte: html,
  CSS: css,
  C: legacy(clike.c),
  'C++': legacy(clike.cpp),
  'C#': legacy(clike.csharp),
  Java: legacy(clike.java),
  Kotlin: legacy(clike.kotlin),
  Scala: legacy(clike.scala),
  Dart: legacy(clike.dart),
  Go: legacy(go),
  Rust: legacy(rust),
  Swift: legacy(swift),
  Ruby: legacy(ruby),
  Shell: legacy(shell),
  SQL: legacy(standardSQL),
};

const colors = HighlightStyle.define([
  { tag: [tags.comment, tags.meta], color: '#8f9c98', fontStyle: 'italic' },
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], color: '#8fb8dc' },
  { tag: [tags.string, tags.regexp, tags.special(tags.string)], color: '#b9c98f' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: '#dba77c' },
  { tag: [tags.typeName, tags.className, tags.tagName], color: '#c3b0dc' },
  { tag: [tags.definition(tags.variableName), tags.function(tags.variableName)], color: '#f4efe4' },
]);

const theme = EditorView.theme(
  {
    '&': { height: '100%', fontSize: '0.8125rem' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': {
      fontFamily: 'var(--font-mono)',
      lineHeight: '1.55',
      fontVariantLigatures: 'none',
    },
    '.cm-gutters': { background: 'var(--color-surface)', color: '#7f8d8a', border: 'none' },
    '.cm-line': { borderLeft: '3px solid transparent', paddingLeft: '0.5rem' },
    '.cm-line.dependency': { borderLeftColor: 'var(--color-flow)' },
    '.cm-line.uncertain': { borderLeftStyle: 'dashed' },
    '.cm-line.target': { backgroundColor: '#e8b04a33' },
    '.cm-panels': { background: 'var(--color-ground)', color: 'var(--color-text)' },
    '.cm-textfield, .cm-button': { background: 'var(--color-surface)', color: 'inherit' },
  },
  { dark: true },
);

export interface Mark {
  readonly line: number;
  readonly label: string;
  readonly isCertain: boolean;
}

export interface CodeViewProps {
  readonly label: string;
  readonly text: string;
  readonly language: string;
  /** Lines that use other files, in order. */
  readonly marks: readonly Mark[];
  /** Highlighted and scrolled into view. */
  readonly line: number | undefined;
}

export default function CodeView({ label, text, language, marks, line }: CodeViewProps) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (container.current === null) return;
    const doc = Text.of(text.split(/\r\n?|\n/));
    const target = line !== undefined && line <= doc.lines ? doc.line(line).from : undefined;
    const decorations = marks
      .filter((mark) => mark.line <= doc.lines)
      .map((mark) =>
        Decoration.line({
          class: mark.isCertain ? 'dependency' : 'dependency uncertain',
          attributes: { title: mark.label },
        }).range(doc.line(mark.line).from),
      );
    if (target !== undefined) decorations.push(Decoration.line({ class: 'target' }).range(target));

    const view = new EditorView({
      parent: container.current,
      doc,
      ...(target === undefined
        ? {}
        : { scrollTo: EditorView.scrollIntoView(target, { y: 'center' }) }),
      extensions: [
        lineNumbers(),
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.contentAttributes.of({ tabindex: '0', role: 'textbox', 'aria-label': label }),
        EditorView.decorations.of(Decoration.set(decorations, true)),
        EditorState.phrases.of(messages.codeSearch),
        search({ top: true }),
        keymap.of(searchKeymap),
        LANGUAGES[language]?.() ?? [],
        syntaxHighlighting(colors),
        theme,
      ],
    });
    view.contentDOM.focus({ preventScroll: true });
    return () => {
      view.destroy();
    };
  }, [label, text, language, marks, line]);

  return <div ref={container} className="min-h-0 flex-1" />;
}
