import Link from "next/link";

const capabilities = [
  {
    title: "Research and reasoning",
    description: "Explore questions, compare information, and work through complex topics.",
  },
  {
    title: "Writing and creation",
    description: "Develop drafts, refine ideas, and turn rough notes into structured work.",
  },
  {
    title: "Analysis and problem solving",
    description: "Break down problems, interpret information, and plan practical next steps.",
  },
];

export default function IntelligentPage() {
  return (
    <div className="dashboard-content intelligent-page">
      <div className="breadcrumb">
        <Link href="/app">NOVARA Hub</Link>
        <span aria-hidden="true"> / </span>
        <span>NOVARA Intelligent</span>
      </div>

      <header className="page-heading intelligent-heading">
        <div>
          <p className="eyebrow">NOVARA APPLICATION</p>
          <h1>NOVARA Intelligent</h1>
          <p className="page-description">
            A focused workspace for research, reasoning, creation, and everyday problem solving.
          </p>
        </div>
        <span className="intelligent-status" role="status">
          Provider setup pending
        </span>
      </header>

      <section className="intelligent-connection" aria-labelledby="connection-title">
        <div className="intelligent-connection-mark" aria-hidden="true">NI</div>
        <div>
          <p className="eyebrow">PRIVATE DEVELOPMENT</p>
          <h2 id="connection-title">Your intelligent workspace is being prepared.</h2>
          <p>
            The application foundation is in place. AI generation will become available after
            the Google provider credentials, model configuration, and usage safeguards are approved.
          </p>
        </div>
      </section>

      <section className="intelligent-capabilities" aria-labelledby="capabilities-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PLANNED CAPABILITIES</p>
            <h2 id="capabilities-title">What this workspace is being built to do</h2>
          </div>
          <p className="section-copy">
            These describe the intended product direction, not features currently available.
          </p>
        </div>
        <div className="intelligent-capability-grid">
          {capabilities.map((capability, index) => (
            <article className="intelligent-capability-card" key={capability.title}>
              <span className="intelligent-capability-index">0{index + 1}</span>
              <h3>{capability.title}</h3>
              <p>{capability.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="intelligent-next" aria-labelledby="next-title">
        <p className="eyebrow">NEXT ENGINEERING MILESTONES</p>
        <h2 id="next-title">From foundation to first response</h2>
        <ol>
          <li>Complete provider configuration and owner approval.</li>
          <li>Implement authenticated request handling and conversation storage.</li>
          <li>Enforce tenant-aware quotas, rate limits, and cost attribution.</li>
          <li>Run private end-to-end tests before enabling generation.</li>
        </ol>
      </section>
    </div>
  );
}
