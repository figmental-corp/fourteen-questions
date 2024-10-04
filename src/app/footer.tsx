import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t py-6 md:py-8">
      <div className="container mx-auto flex flex-col items-center justify-between px-6 md:flex-row lg:px-8">
        <p className="mb-4 text-sm text-gray-600 md:mb-0 md:text-base">
          © 2024 Figmental Corp. All rights reserved.
        </p>
        <nav className="flex gap-6">
          <Link
            className="text-sm font-medium underline-offset-4 hover:underline md:text-base"
            href="#"
          >
            Terms of Service
          </Link>
          <Link
            className="text-sm font-medium underline-offset-4 hover:underline md:text-base"
            href="#"
          >
            Privacy Policy
          </Link>
        </nav>
      </div>
    </footer>
  );
}
