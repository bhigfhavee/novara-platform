import Link from "next/link";
import { ApplicationDirectory } from "./application-directory";

export default function HubOverviewPage() {
  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div>
          <p className="eyebrow">NOVARA HUB</p>
          <h1>Platform services</h1>
          <p className="page-description">Manage your workspaces and explore the NOVARA application ecosystem.</p>
        </div>
      </header>
      <ApplicationDirectory />
      <div className="hub-destination-grid">
        <Link className="hub-destination-card" href="/app/workspaces">
          <span className="hub-destination-index">01 / ORGANISATION</span>
          <h2>Workspaces</h2>
          <p>Create and manage the spaces where your projects and teams are organised.</p>
          <span className="hub-destination-action">Open workspaces <span aria-hidden="true">→</span></span>
        </Link>
        <Link className="hub-destination-card" href="/app/applications">
          <span className="hub-destination-index">02 / ECOSYSTEM</span>
          <h2>Applications</h2>
          <p>Explore NOVARA products, their intended capabilities, and current availability.</p>
          <span className="hub-destination-action">Browse applications <span aria-hidden="true">→</span></span>
        </Link>
      </div>
    </div>
  );
}
