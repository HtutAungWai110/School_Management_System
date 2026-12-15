import { createClient } from "@/lib/supabase/server.client";
import ProfileStoreSync from "@/components/profile/profile-store-sync.component";
import { RouteProgress } from "@/components/navigation/route-progress.component";
import { UniversalFooter } from "@/components/navigation/universal-footer.component";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
  }) {

  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user?.id).single();

  console.log(user)

  return (
    <main className="flex min-h-screen flex-col">
      <RouteProgress />
      <ProfileStoreSync profile={profile} />
      {/* flex-1 pushes the universal footer to the viewport bottom on short
          pages like Settings, instead of leaving it mid-screen. */}
      <div className="flex-1">{children}</div>
      <UniversalFooter />
    </main>
  )
}
