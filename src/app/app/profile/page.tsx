import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { socialProfilesEnabled } from "@/lib/social/profile";
import { createSocialProfile, updateSocialProfile, deleteSocialProfile } from "./actions";

export const dynamic = "force-dynamic";
const errors: Record<string, string> = {
  "invalid-username": "Choose an available username using 3–24 letters, numbers or underscores, starting with a letter.",
  "unavailable-username": "This username is unavailable or you already have a profile.",
  "invalid-details": "Use a display name of 2–48 characters and a bio of up to 280 characters.",
  "save-failed": "Your profile could not be saved. Please try again.",
  "confirm-delete": "Confirm that you want to delete your social profile.",
};
const notices: Record<string, string> = { created: "Your private profile has been created.", updated: "Your profile has been updated.", deleted: "Your social profile has been deleted." };

export default async function SocialProfilePage({ searchParams }: { searchParams: Promise<{error?: string; notice?: string}> }) {
  if (!socialProfilesEnabled()) notFound();
  const supabase = await createClient();
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError || !data.user) redirect("/login?next=%2Fapp%2Fprofile");
  const [{ data: profile, error }, query] = await Promise.all([
    supabase.from("social_profiles").select("username,display_name,bio").eq("user_id", data.user.id).maybeSingle(),
    searchParams,
  ]);

  return <div className="dashboard-content account-page">
    <header className="page-heading"><div><h1>Your social profile</h1><p className="page-description">Choose how you identify yourself on NOVARA. Creating a profile is optional.</p></div></header>
    {query.error && errors[query.error] ? <p role="alert" className="form-message form-error">{errors[query.error]}</p> : null}
    {query.notice && notices[query.notice] ? <p role="status" className="form-message">{notices[query.notice]}</p> : null}
    {error ? <section className="account-panel"><p role="alert">Profile information is temporarily unavailable. Please try again later.</p></section> :
      <>
        <section className="account-panel">
          <h2>{profile ? "Edit profile" : "Create a profile"}</h2>
          <p>Private: only you can view this profile. Your sign-in email is never part of your social profile.</p>
          <form className="account-form" action={profile ? updateSocialProfile : createSocialProfile}>
            <div className="account-field">
              <label htmlFor="username">Username</label>
              <input id="username" name="username" autoComplete="username" pattern="[A-Za-z][A-Za-z0-9_]{2,23}" minLength={3} maxLength={24} defaultValue={profile?.username ?? ""} readOnly={!!profile} required />
              <small>3–24 characters. Your username cannot be changed in this version.</small>
            </div>
            <div className="account-field"><label htmlFor="displayName">Display name</label><input id="displayName" name="displayName" autoComplete="nickname" minLength={2} maxLength={48} defaultValue={profile?.display_name ?? ""} required /></div>
            <div className="account-field"><label htmlFor="bio">Bio (optional)</label><textarea id="bio" name="bio" rows={4} maxLength={280} defaultValue={profile?.bio ?? ""} /></div>
            <button className="primary-button" type="submit">{profile ? "Save changes" : "Create profile"}</button>
          </form>
        </section>
        {profile ? <section className="account-panel"><h2>Delete social profile</h2><p>This removes your social profile and releases its username. Your NOVARA account, chats and workspaces remain unchanged.</p><form action={deleteSocialProfile} className="account-form"><label><input type="checkbox" name="confirm" value="yes" required /> Confirm deletion</label><button type="submit" className="secondary-button">Delete profile</button></form></section> : null}
      </>}
    <Link href="/home">Back to Home</Link>
  </div>;
}
