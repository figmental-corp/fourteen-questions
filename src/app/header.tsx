import Link from "next/link";
import { SignedIn, SignedOut, UserButton, SignInButton } from "@clerk/nextjs";
import { Button } from "~/components/ui/button";
import { MessageCircle } from "lucide-react";

export default function Header() {
  return (
    <header className="border-b px-6 py-4 lg:px-8">
      <div className="container mx-auto flex items-center justify-between">
        <Link className="flex items-center justify-center" href="/">
          <MessageCircle className="mr-2 h-8 w-8" />
          <span className="text-xl font-bold">Fourteen Questions</span>
        </Link>
        <nav className="flex items-center gap-6">
          <Link
            className="text-base font-medium underline-offset-4 hover:underline"
            href="#how-it-works"
          >
            How It Works
          </Link>
          <Link
            className="text-base font-medium underline-offset-4 hover:underline"
            href="#features"
          >
            Features
          </Link>
          <Link
            className="text-base font-medium underline-offset-4 hover:underline"
            href="#about"
          >
            About
          </Link>
          <SignedIn>
            <UserButton afterSignOutUrl="/" />
          </SignedIn>
          <SignedOut>
            <SignInButton mode="modal">
              <Button
                variant="ghost"
                size="sm"
                className="text-base font-medium"
              >
                Log In
              </Button>
            </SignInButton>
          </SignedOut>
        </nav>
      </div>
    </header>
  );
}
