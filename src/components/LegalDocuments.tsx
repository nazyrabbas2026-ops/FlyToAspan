import conditions from '../data/legal/kullanim-kosullari.txt?raw';
import distanceSale from '../data/legal/mesafeli-satis.txt?raw';
import privacyNotice from '../data/legal/aydinlatma-metni.txt?raw';
import privacyPolicy from '../data/legal/gizlilik-politikasi.txt?raw';
import refundPolicy from '../data/legal/iptal-iade-politikasi.txt?raw';
import commercialConsent from '../data/legal/ticari-ileti-onayi.txt?raw';
import cookies from '../data/legal/cerez-aydinlatma.txt?raw';
import flightDisclosure from '../data/legal/ucus-on-bilgilendirme.txt?raw';
import agencyRules from '../data/legal/acente-kurallari.txt?raw';
import fareRules from '../data/legal/bilet-kurallari.txt?raw';
import type { LegalDocKey } from '../types';

const documents: Record<LegalDocKey, string[]> = {
  terms: [conditions, distanceSale],
  kvkk: [privacyNotice, privacyPolicy],
  refund: [refundPolicy],
  commercial: [commercialConsent],
  cookies: [cookies],
  'flight-sales': [flightDisclosure, agencyRules, fareRules],
};

export function LegalDocuments({ activeDoc }: { activeDoc: LegalDocKey }) {
  return (
    <>
      {documents[activeDoc].map((document, index) => {
        const [title, ...blocks] = document.trim().split(/\r?\n\r?\n+/);
        return (
          <details key={title} className="service-legal-document" lang="tr" open={index === 0}>
            <summary><h2>{title}</h2></summary>
            {document === distanceSale && <p className="service-copy-note">Sözleşme şablonu. Müşteri bilgileri ilgili işlemde doldurulur.</p>}
            {blocks.map((block, blockIndex) => {
              if (/^(?:MADDE \d+\s+|\d+(?:\.\d+)*\.?\s+\p{L})/u.test(block) && !block.includes('\n')) {
                return <h3 key={blockIndex}>{block}</h3>;
              }
              const lines = block.split(/\r?\n/);
              if (lines.every((line) => line.startsWith('- '))) {
                return <ul key={blockIndex}>{lines.map((line) => <li key={line}>{line.slice(2)}</li>)}</ul>;
              }
              return <p key={blockIndex} className="service-legal-paragraph">{block}</p>;
            })}
          </details>
        );
      })}
    </>
  );
}
