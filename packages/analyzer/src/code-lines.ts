interface Range {
  readonly startIndex: number;
  readonly endIndex: number;
}

/** Counts lines with visible characters outside the given comment ranges. */
export function countCodeLines(source: string, comments: readonly Range[] = []): number {
  let code = source;
  if (comments.length > 0) {
    const parts: string[] = [];
    let position = 0;
    for (const { startIndex, endIndex } of comments) {
      parts.push(source.slice(position, startIndex));
      parts.push(source.slice(startIndex, endIndex).replace(/[^\n]/g, ' '));
      position = endIndex;
    }
    parts.push(source.slice(position));
    code = parts.join('');
  }
  return code.split('\n').filter((line) => line.trim() !== '').length;
}
