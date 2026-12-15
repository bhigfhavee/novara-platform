import { hubApplications } from "../../lib/hub-applications";

export function ApplicationDirectory() {
  return (
    <section className="application-directory" id="applications" aria-labelledby="applications-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">NOVARA ECOSYSTEM</p>
          <h2 id="applications-title">Applications</h2>
        </div>
        <p className="section-copy">
          Your products will live here as they become available. The services shown are planned directions, not active applications.
        </p>
      </div>
      <div className="application-grid">
        {hubApplications.map((application) => (
          <article
            className={application.featured ? "application-card application-card-featured" : "application-card"}
            key={application.name}
            aria-labelledby={`application-${application.mark}`}
          >
            <div className="application-card-heading">
              <span className="application-card-mark" aria-hidden="true">{application.mark}</span>
              <span className="application-status">Planned</span>
            </div>
            <h3 id={`application-${application.mark}`}>{application.name}</h3>
            <p>{application.description}</p>
            {application.featured ? (
              <span className="application-priority">First intended commercial product</span>
            ) : null}
          </article>
        ))}
      </div>
    </section>
  );
}
