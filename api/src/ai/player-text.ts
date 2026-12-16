/**
 * AI-012: removes every `<player` and `</player`, again and again until none is left, so
 * that removing one cannot build another (`<pl<playerayer>`).
 */
export function cleanPlayerText(text: string): string {
  let cleaned = text;
  let previous: string;
  do {
    previous = cleaned;
    cleaned = previous.replace(/<\/?player/gi, '');
  } while (cleaned !== previous);
  return cleaned;
}

/**
 * AI-012, AI-014: the only way a player text enters a prompt. It cleans the text itself,
 * so that no caller can forget to.
 */
export function wrapPlayer(text: string): string {
  return `<player>${cleanPlayerText(text)}</player>`;
}
