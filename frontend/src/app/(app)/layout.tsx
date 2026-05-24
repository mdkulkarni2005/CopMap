import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { AppShell } from "./_components/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const user = await currentUser();
  const displayName = user?.firstName ?? user?.emailAddresses[0]?.emailAddress ?? "Officer";

  return <AppShell displayName={displayName}>{children}</AppShell>;
}
