import Link from "next/link";
import { ApplicationDirectory } from "@/app/app/application-directory";

export default function ApplicationsPage() {
  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div>
          <p className="eyebrow">THE NOVARA ECOSYSTEM</p>
          <h1>Applications</h1>
          <p className="page-description">Open the Noxaya development preview or discover planned NOVARA products.</p>
        </div>
      </header>
      <ApplicationDirectory />
      <p className="page-back-link"><Link href="/home">Back to Hub overview</Link></p>
    </div>
  );
}
