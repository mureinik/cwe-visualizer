import type { NuanceBlock, NuanceLine } from '../lib/cwe-data';
import { withKeys } from '../lib/keys';

function Line({ line }: { line: NuanceLine }) {
  return (
    <span className="technical-nuance__line">
      {withKeys(line).map(({ key, item: run }) => (run.bold ? <strong key={key}>{run.text}</strong> : run.text))}
    </span>
  );
}

function Lines({ lines }: { lines: NuanceLine[] }) {
  return withKeys(lines).map(({ key, item: line }) => <Line key={key} line={line} />);
}

/** Paragraphs and bullet lists, as MITRE writes them in a Technical_Nuance or an alternate term's description. */
export function NuanceBlocks({ blocks }: { blocks: NuanceBlock[] }) {
  return withKeys(blocks).map(({ key, item: block }) =>
    block.kind === 'paragraph' ? (
      <p key={key} className="technical-nuance__paragraph">
        <Lines lines={block.lines} />
      </p>
    ) : (
      <ul key={key} className="technical-nuance__list">
        {withKeys(block.items).map(({ key: itemKey, item }) => (
          <li key={itemKey}>
            <Lines lines={item} />
          </li>
        ))}
      </ul>
    ));
}

/** MITRE's Technical_Nuance, behind a disclosure that starts closed. */
export function TechnicalNuance({ blocks }: { blocks: NuanceBlock[] }) {
  return (
    <details className="technical-nuance">
      <summary className="technical-nuance__summary">Technical nuance</summary>
      <NuanceBlocks blocks={blocks} />
    </details>
  );
}
