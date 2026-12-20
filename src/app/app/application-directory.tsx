import Link from "next/link";
import { hubApplications } from "../../lib/hub-applications";

export function ApplicationDirectory() {
  return (
    <section className="application-directory" aria-labelledby="applications-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">THE NOVARA ECOSYSTEM</p>
          <h2 id="applications-title">One platform. Purpose-built products.</h2>
        </div>
        <p className="section-copy">
          A growing collection of connected services. Each product will become available as it is built, tested, and released.
        </p>
      </div>
      <div className="application-grid">
        {hubApplications.map((application, index) => (
          <article
            className={application.featured ? "application-card application-card-featured" : "application-card"}
            key={application.name}
            aria-labelledby={`application-${application.mark}`}
          >
            <div className="application-card-heading">
              <span className="application-card-mark" aria-hidden="true">{application.mark}</span>
              <span className={application.featured ? "application-status application-status-featured" : "application-status"}>
                {application.stage}
              </span>
            </div>
            <div className="application-card-copy">
              <p className="application-category">{application.category}</p>
              <h3 id={`application-${application.mark}`}>{application.name}</h3>
              <p className="application-description">{application.description}</p>
            </div>
            <div className="application-card-footer">
              <span className="application-audience">{application.audience}</span>
              {application.featured ? (
                <Link className="application-open-link" href="/intelligent">Open product <span aria-hidden="true">→</span></Link>
              ) : (
                <span className="application-sequence">0{index + 1}</span>
              )}
            </div>
          </article>
        ))}
      </div>
      <p className="application-footnote">
        NOVARA Intelligent is available in private preview. Other product descriptions communicate intended direction and are not yet available for use.
      </p>
    </section>
  );
}
