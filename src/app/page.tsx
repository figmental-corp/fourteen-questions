import Link from "next/link";

import { LatestPost } from "~/app/_components/post";
import { api, HydrateClient } from "~/trpc/server";

export default async function Home() {
  const hello = await api.user.hello({ text: "from tRPC" });

  void api.user.getLatest.prefetch();

  return (
    <HydrateClient>
      <main className="flex min-h-screen flex-col items-center justify-center text-black">
        <div className="container flex flex-col items-center justify-center gap-12 px-4 py-16">
          <h1 className="text-5xl font-extrabold tracking-tight sm:text-[5rem]">
            Fourteen Questions
          </h1>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-8">
            <Link
              className="flex max-w-xs flex-col gap-4 rounded-xl bg-white/10 p-4 hover:bg-white/20"
              href="https://create.t3.gg/en/usage/first-steps"
              target="_blank"
            >
              <h3 className="text-2xl font-bold">No Picture, No Profile</h3>
              <div className="text-lg">
                Find a question that interests you and answer it to start a
                connecting. Add questions about your interests for people to
                discover you. If you create your own or use one of our
                suggestions, the questions effortlessly keep the conversation
                moving forward so you can create an actual connection.
              </div>
            </Link>
            <Link
              className="flex max-w-xs flex-col gap-4 rounded-xl bg-white/10 p-4 hover:bg-white/20"
              href="https://create.t3.gg/en/introduction"
              target="_blank"
            >
              <h3 className="text-2xl font-bold">Make a Connection</h3>
              <div className="text-lg">
                We handle the hard parts, you just write and be yourself. If
                doesn't feel like a connection, we take care of safely, politely
                disconnecting you. We exchange your contact information after
                you feel you have made a connection. Find a friend with similar
                interests, an activity partner for adventures, or a penpal
                dealing with similar challenges. All you need is 14 questions.
              </div>
            </Link>
          </div>
        </div>
      </main>
    </HydrateClient>
  );
}
