import type { CweAlternateTerm } from '../lib/cwe-data';
import { withKeys } from '../lib/keys';
import { NuanceBlocks } from './TechnicalNuance';

/** MITRE's Alternate_Terms for a weakness, behind a disclosure that starts closed. */
export function AlternateTerms({ terms }: { terms: CweAlternateTerm[] }) {
  return (
    <details className="alternate-terms">
      <summary className="alternate-terms__summary">Alternate terms ({terms.length})</summary>
      <dl className="alternate-terms__list">
        {withKeys(terms).map(({ key, item: entry }) => (
          <div key={key}>
            <dt>{entry.term}</dt>
            {entry.description && (
              <dd>
                <NuanceBlocks blocks={entry.description} />
              </dd>
            )}
          </div>
        ))}
      </dl>
    </details>
  );
}
