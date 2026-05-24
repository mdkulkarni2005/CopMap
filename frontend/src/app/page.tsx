import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function Landing() {
  // If already signed in, jump straight to the dashboard.
  // auth() reads the Clerk session cookie set by the proxy/middleware.
  const { userId } = await auth();
  if (userId) redirect("/dashboard");

  return (
    <main className="min-h-screen flex flex-col items-center justify-center text-center px-6">
      <h1 className="text-5xl font-bold text-purple-600 mb-3">CopMap</h1>
      <p className="text-lg text-gray-600 max-w-md mb-8">
        Patrol &amp; Bandobast operations management for Indian police stations.
        Real-time officer tracking, audit-ready reports, instant notifications.
      </p>
      <div className="flex gap-3">
        <Link
          href="/sign-in"
          className="px-6 py-3 rounded-lg bg-purple-600 text-white hover:bg-purple-700"
        >
          Sign in
        </Link>
        <Link
          href="/sign-up"
          className="px-6 py-3 rounded-lg border border-purple-600 text-purple-600 hover:bg-purple-50"
        >
          Create account
        </Link>
      </div>
    </main>
  );
}
