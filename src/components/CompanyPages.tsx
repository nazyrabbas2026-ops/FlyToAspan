import { useEffect } from 'react';
import { BRAND_LINE, BRAND_NAME, COMPANY_COPY, type CopySection } from '../i18n/companyCopy';
import type { LangCode, SearchTab } from '../types';

export function BrandSignature() {
  return <p className="service-copy-signature"><strong>{BRAND_NAME}</strong><br />{BRAND_LINE}</p>;
}

export function CopyBlock({ section, id }: { section: CopySection; id?: string }) {
  return (
    <section className="panel-card service-copy-card" id={id}>
      <h2>{section.title}</h2>
      {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      {section.items && (
        <dl>
          {section.items.map(([name, description]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      )}
      {section.closing && <p>{section.closing}</p>}
    </section>
  );
}

interface CompanyPagesProps {
  page: 'about' | 'services';
  lang: LangCode;
  preview: boolean;
  onSearch: (tab: SearchTab) => void;
}

const searchTabs: SearchTab[] = ['flight', 'flight', 'hotel', 'tour'];

export function CompanyPages({ page, lang, preview, onSearch }: CompanyPagesProps) {
  const copy = COMPANY_COPY[lang];
  const isAbout = page === 'about';

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (page === 'services' && id) document.getElementById(id)?.scrollIntoView();
  }, [page]);

  return (
    <>
      <div className="inner-hero">
        <div className="container">
          <h1 className="inner-h1">{copy[page].title}</h1>
          {isAbout ? <p className="service-copy-intro">{BRAND_NAME}</p> : (
            <nav className="route-pills service-copy-nav" aria-label={copy.services.title}>
              {copy.services.sections.map(({ id, title }) => (
                <a key={id} href={`#${id}`} className="dest-toggle-btn">{title}</a>
              ))}
            </nav>
          )}
        </div>
      </div>
      <div className="results-workspace">
        <div className="container service-copy-layout">
          {isAbout ? (
            <>
              <div className="panel-card service-copy-card">
                {copy.about.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              </div>
              {copy.about.sections.map((section) => <CopyBlock key={section.title} section={section} />)}
              <a href="/hizmetler" className="gold-underline-link">{copy.services.title}</a>
            </>
          ) : (
            <>
              {preview && <p className="service-copy-note">{copy.preview}</p>}
              {copy.services.sections.map((section, index) => (
                <div key={section.id} className="service-copy-entry">
                  <CopyBlock section={section} id={section.id} />
                  <button type="button" className="gold-underline-link" onClick={() => onSearch(searchTabs[index])}>
                    {copy.services.search[index]}
                  </button>
                </div>
              ))}
            </>
          )}
          <BrandSignature />
        </div>
      </div>
    </>
  );
}
