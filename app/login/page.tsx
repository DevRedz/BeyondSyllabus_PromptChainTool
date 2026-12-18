import SignInButton from "@/components/sign-in-button";
import Flash from "@/components/flash";
import { getViewer } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const viewer = await getViewer();
  if (viewer?.isSuperadmin) redirect("/");

  return (
    <section className="card login">
      <h1>Superadmin sign in</h1>
      {viewer ? (
        <>
          <Flash error={`${viewer.user.email} is not a superadmin.`} />
          <form action="/auth/sign-out" method="post">
            <button>Sign out</button>
          </form>
        </>
      ) : (
        <>
          <p>Only accounts marked as superadmin can use this tool.</p>
          <SignInButton />
        </>
      )}
    </section>
  );
}
