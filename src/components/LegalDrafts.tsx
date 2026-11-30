import conditions from '../data/legal-drafts/kullanim-kosullari.txt?raw';
import distanceSale from '../data/legal-drafts/mesafeli-satis.txt?raw';
import privacyNotice from '../data/legal-drafts/aydinlatma-metni.txt?raw';
import privacyPolicy from '../data/legal-drafts/gizlilik-politikasi.txt?raw';
import refundPolicy from '../data/legal-drafts/iptal-iade-politikasi.txt?raw';
import commercialConsent from '../data/legal-drafts/ticari-ileti-onayi.txt?raw';
import cookies from '../data/legal-drafts/cerez-aydinlatma.txt?raw';
import type { LangCode, LegalDocKey } from '../types';

const drafts: Record<LegalDocKey, string[]> = {
  terms: [conditions, distanceSale],
  kvkk: [privacyNotice, privacyPolicy],
  refund: [refundPolicy],
  commercial: [commercialConsent],
  cookies: [cookies],
};

const draftLabels: Record<LangCode, string> = {
  TR: 'Taslak. Resmî bilgiler ve yayın tarihi teyit edildikten sonra yürürlüğe alınacaktır.',
  EN: 'Turkish draft. The official details and publication date remain to be confirmed.',
  RU: 'Проект на турецком языке. Официальные реквизиты и дату публикации предстоит подтвердить.',
  KK: 'Түрік тіліндегі жоба. Ресми деректер мен жариялау күні әлі расталуы керек.',
};

export function LegalDrafts({ activeDoc, lang }: { activeDoc: LegalDocKey; lang: LangCode }) {
  return (
    <>
      <p className="service-copy-note" role="note">{draftLabels[lang]}</p>
      {drafts[activeDoc].map((draft, index) => {
        const [title, ...blocks] = draft.trim().split(/\r?\n\r?\n+/);
        return (
          <details key={title} className="service-legal-draft" lang="tr" open={index === 0}>
            <summary><h2>{title}</h2></summary>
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
