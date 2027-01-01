import { ClerkProvider, Show, SignInButton, UserButton } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Fourteen Questions",
  description:
    "Get to know someone before you know who they are. Trade fourteen questions with someone nearby, then decide together whether to meet.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signUpFallbackRedirectUrl="/onboarding"
      signInFallbackRedirectUrl="/deck"
    >
      <html
        lang="en"
        className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      >
        <body className="flex min-h-full flex-col">
          <header className="flex items-center justify-between border-b border-black/10 px-4 py-3 dark:border-white/10">
            <Link href="/" className="font-semibold tracking-tight">
              Fourteen Questions
            </Link>
            <Show when="signed-out">
              <SignInButton>
                <button
                  type="button"
                  className="text-sm underline underline-offset-4"
                >
                  Sign in
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <UserButton />
            </Show>
          </header>
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
