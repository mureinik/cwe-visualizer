/**
 * Pairs each item with a React key made from its content. MITRE's lists have
 * no ids, and its schema lets one repeat an entry, so a repeat also gets its
 * occurrence number, which keeps the keys unique.
 */
export function withKeys<T>(items: readonly T[]): { key: string; item: T }[] {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const content = JSON.stringify(item);
    const occurrence = (seen.get(content) ?? 0) + 1;
    seen.set(content, occurrence);
    return { key: `${occurrence}:${content}`, item };
  });
}
