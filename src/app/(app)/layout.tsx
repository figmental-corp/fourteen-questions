import Link from "next/link";

const TABS = [
  { href: "/deck", label: "Deck" },
  { href: "/quests", label: "Quests" },
  { href: "/connections", label: "Connections" },
  { href: "/questions", label: "My questions" },
] as const;

export default function MemberLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <nav
        aria-label="Main"
        className="flex justify-center border-b sm:gap-2 border-black/10 px-2 dark:border-white/10"
      >
        {TABS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className="inline-flex min-h-11 items-center px-2.5 text-sm font-medium underline-offset-4 hover:underline"
          >
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
