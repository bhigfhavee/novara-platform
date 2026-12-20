import Link from "next/link";

const activities = [
  { title: "Explore ideas", description: "Start a conversation with your AI assistant.", href: "/app/intelligent", action: "Start chatting" },
  { title: "Make it yours", description: "Set your display name and personalise your account.", href: "/account", action: "Edit account" },
  { title: "Start a project", description: "Keep related work organised in an optional workspace.", href: "/app/workspaces", action: "Open workspaces" },
] as const;

export default function WelcomePage() {
  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div><p className="eyebrow">NOVARA · OFFICIAL</p><h1>Welcome to NOVARA</h1><p className="page-description">Create, discover and make NOVARA your own.</p></div>
      </header>
      <section className="application-grid" aria-label="Get started">
        {activities.map(activity => <article className="hub-welcome-note" key={activity.href}><h2>{activity.title}</h2><p>{activity.description}</p><Link className="secondary-button" href={activity.href}>{activity.action}</Link></article>)}
      </section>
      <Link className="page-back-link" href="/home">Back to Home</Link>
    </div>
  );
}
