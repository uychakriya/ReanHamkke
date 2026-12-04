import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-app-gradient px-4 py-12">
      <ThemeToggle className="fixed top-4 right-4" />
      {children}
    </main>
  );
}
