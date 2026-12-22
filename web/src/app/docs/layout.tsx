import { AppHeader } from "@/components/AppHeader";
import { Providers } from "@/components/Providers";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <Providers>
      <AppHeader />
      {children}
    </Providers>
  );
}
