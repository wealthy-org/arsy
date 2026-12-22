import { AppHeader } from "@/components/AppHeader";
import { Providers } from "@/components/Providers";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <AppHeader />
      <main className="app">{children}</main>
    </Providers>
  );
}
