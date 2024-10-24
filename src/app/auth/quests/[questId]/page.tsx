"use client";

import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ChevronRight,
  Home,
  PlusCircle,
  Upload,
  DownloadCloud,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { api } from "~/trpc/react";
import { LoadingComponent } from "~/components/ui/loading-component";
import type { Ion } from "~/references/ions";

export default function IonsPage() {
  const { questId } = useParams();
  const {
    data: ions,
    isLoading,
    isSuccess,
    isError,
  } = api.ion.getIonsByQuestId.useQuery({
    id: parseInt(questId as string),
  });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen bg-background p-4 text-foreground md:p-8"
    >
      {!isSuccess ? (
        <>
          {isLoading && <LoadingComponent />}
          {isError && (
            <div>Error loading quest. Please try refreshing the page.</div>
          )}
        </>
      ) : (
        <>
          <nav className="mb-6 flex items-center text-sm">
            <Link
              href="/auth/quests"
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <Home className="mr-2 inline-block h-4 w-4" />
              Quests
            </Link>
            <ChevronRight className="mx-2 h-4 w-4 text-muted-foreground" />
            <span className="font-medium">Quest Ions</span>
          </nav>

          <div className="space-y-4">
            {ions?.map((ion) => <IonItem key={ion.id} {...ion} />)}
          </div>
        </>
      )}
    </motion.div>
  );
}

function IonItem({ id, question, unreadCount, type }: Ion) {
  const isNew = type === "new";
  const outgoingQuestion = type === "outbound";
  const router = useRouter();

  const handleIonClick = () => {
    router.push(`/auth/ions/${id}`);
  };

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.3 }}
      className={`cursor-pointer rounded-lg p-4 shadow-md ${
        isNew ? "bg-blue-100" : "bg-card text-card-foreground"
      }`}
      onClick={handleIonClick}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          {isNew && (
            <PlusCircle className="mr-2 h-5 w-5 flex-shrink-0 text-blue-500" />
          )}
          <h2
            className={`text-lg font-semibold ${isNew ? "text-blue-700" : ""}`}
          >
            {question}
          </h2>
        </div>
        <div className="flex items-center">
          {unreadCount > 0 && (
            <span className="mr-2 rounded-full bg-blue-200 px-2.5 py-0.5 text-xs font-medium text-blue-800">
              {unreadCount}
            </span>
          )}
          <Button size="sm" variant="ghost">
            {outgoingQuestion ? (
              <Upload className="h-4 w-4" />
            ) : (
              <DownloadCloud className="h-4 w-4" />
            )}
            <span className="sr-only">View conversation</span>
          </Button>
        </div>
      </div>
      {isNew && (
        <p className="mt-2 text-sm font-medium text-blue-600">
          New question to answer
        </p>
      )}
    </motion.div>
  );
}
