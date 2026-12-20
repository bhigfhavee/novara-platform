import Link from "next/link";
import { ApplicationDirectory } from "./application-directory";

export default function HubOverviewPage() {
  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div>
          <p className="eyebrow">NOVARA HUB</p>
          <h1>Welcome to NOVARA</h1>
          <p className="page-description">What would you like to do today?</p>
        </div>
      </header>
      <ApplicationDirectory />
      <div className="hub-destination-grid">
        <Link className="hub-destination-card" href="/app/workspaces">
          <h2>Workspaces</h2>
          <p>Keep related projects and team work together.</p>
          <span className="hub-destination-action">Open workspaces <span aria-hidden="true">→</span></span>
        </Link>
        <Link className="hub-destination-card" href="/app/applications">
          <h2>Applications</h2>
          <p>Find applications for your next task.</p>
          <span className="hub-destination-action">Browse applications <span aria-hidden="true">→</span></span>
        </Link>
      </div>
    </div>
  );
}
