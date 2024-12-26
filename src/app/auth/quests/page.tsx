"use client";

import { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronRight, Edit2 } from "lucide-react";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import { api } from "~/trpc/react";
import Link from "next/link";
import { LoadingComponent } from "~/components/ui/loading-component";
// Updated mock data to include answeredQuestions

export default function QuestsPage() {
  //TODO: Add user ID to query
  const { data: quests = [], isLoading } =
    api.quest.getQuestsByUserId.useQuery();

  const handleLabelEdit = (id: number, newLabel: string) => {
    // Placeholder for label edit logic
    console.log(`Editing label for quest ${id}: ${newLabel}`);
  };

  const handleConnect = (id: number) => {
    // Placeholder for connection logic
    console.log(`Initiating connection for quest ${id}`);
  };

  return (
    <LoadingComponent isLoading={isLoading}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="min-h-screen bg-background p-4 text-foreground md:p-8"
      >
        <h1 className="mb-6 text-3xl font-bold">Your Quests</h1>
        <div className="space-y-4">
          {quests.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center"
              id="discover"
            >
              <p className="p-16 text-center text-muted-foreground">
                No quests found. <br></br>Answer a question to start a
                connection quest with someone new.
              </p>
              <Link href="/auth/discovery">
                <Button>Discover People</Button>
              </Link>
            </div>
          ) : (
            quests.map((quest) => (
              <QuestItem
                key={quest.id}
                quest={quest}
                onLabelEdit={handleLabelEdit}
                onConnect={handleConnect}
              />
            ))
          )}
        </div>
      </motion.div>
    </LoadingComponent>
  );
}

interface QuestItemProps {
  quest: {
    id: number;
    firstQuestion: string;
    unreadCount: number;
    customLabel: string;
    answeredQuestions: number;
  };
  onLabelEdit: (id: number, newLabel: string) => void;
  onConnect: (id: number) => void;
}

function QuestItem({ quest, onLabelEdit, onConnect }: QuestItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedLabel, setEditedLabel] = useState(quest.customLabel);
  const router = useRouter();

  const handleEditSave = () => {
    onLabelEdit(quest.id, editedLabel);
    setIsEditing(false);
  };

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Prevent navigation if clicking on buttons or input
    if (
      e.target instanceof HTMLButtonElement ||
      e.target instanceof HTMLInputElement ||
      (e.target instanceof HTMLElement && e.target.closest("button"))
    ) {
      return;
    }
    router.push(`/auth/quests/${quest.id}`);
  };

  const displayLabel =
    quest.customLabel || quest.firstQuestion.substring(0, 30) + "...";
  const isCompleted = quest.answeredQuestions === 14;

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="cursor-pointer rounded-lg bg-card p-4 text-card-foreground shadow-md"
      exit={{ y: -20, opacity: 0 }}
      onClick={handleCardClick}
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex-grow">
          {isEditing ? (
            <Input
              value={editedLabel}
              onChange={(e) => setEditedLabel(e.target.value)}
              className="w-full"
              placeholder="Enter custom label"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <h2 className="text-lg font-semibold">{displayLabel}</h2>
          )}
        </div>
        <div className="flex items-center">
          {isEditing ? (
            <Button onClick={handleEditSave} size="sm" variant="ghost">
              Save
            </Button>
          ) : isCompleted ? (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                onConnect(quest.id);
              }}
              size="sm"
              className="bg-green-500 text-white hover:bg-green-600"
            >
              Connect
            </Button>
          ) : (
            <Button
              onClick={(e) => {
                e.stopPropagation();
                setIsEditing(true);
              }}
              size="sm"
              variant="ghost"
            >
              <Edit2 className="h-4 w-4" />
              <span className="sr-only">Edit label</span>
            </Button>
          )}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center">
          {quest.unreadCount > 0 && (
            <>
              <span className="mr-2 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
                {quest.unreadCount}
              </span>
              <span className="text-sm text-muted-foreground transition-colors group-hover:text-foreground">
                View new messages
              </span>
              <ChevronRight className="ml-1 h-5 w-5 text-muted-foreground transition-colors group-hover:text-foreground" />
            </>
          )}
        </div>
        <span className="text-xs text-muted-foreground">
          {quest.answeredQuestions}/14 answered
        </span>
      </div>
    </motion.div>
  );
}
