import Link from "next/link";
import { hubApplications } from "../../lib/hub-applications";

export function ApplicationDirectory() {
  return (
    <section className="application-directory" aria-labelledby="applications-title">
      <div className="section-heading">
        <div>
          <h2 id="applications-title">Explore applications</h2>
        </div>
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
              {application.name === "NOVARA Intelligent" ? <Link className="secondary-button" href="/app/intelligent">Open</Link> : <span className="application-sequence">0{index + 1}</span>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
