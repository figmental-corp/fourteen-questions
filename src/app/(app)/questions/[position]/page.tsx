import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { errorClass } from "~/app/onboarding/_lib/messages";
import {
  mixCategories,
  parsePosition,
  QUESTION_FIELD_ID,
  usedLibraryIds,
} from "~/app/onboarding/questions/[position]/logic";
import { QuestionForm } from "~/app/onboarding/questions/[position]/question-form";
import { REVIEW_REASONS } from "~/lib/review";
import { db } from "~/server/db";
import {
  currentQuestions,
  libraryQuestions,
} from "~/server/services/questions";
import { myQuestions } from "~/server/services/review";
import { requireMember } from "../../_member";

type Props = PageProps<"/questions/[position]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const position = parsePosition((await params).position);
  if (position === null) return {};
  return { title: `Edit question ${position} · Fourteen Questions` };
}

export default async function EditQuestionPage({ params }: Props) {
  const position = parsePosition((await params).position);
  if (position === null) notFound();
  const viewer = await requireMember();

  const [saved, mine, active] = await Promise.all([
    currentQuestions(db(), viewer.userId),
    myQuestions(db(), viewer.userId),
    libraryQuestions(db()),
  ]);
  const current = saved.find((q) => q.position === position);
  const reason = mine.find((q) => q.position === position)?.reason;
  const library = mixCategories(active);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">
        <label htmlFor={QUESTION_FIELD_ID}>Edit question {position}</label>
      </h1>
      {reason && (
        <p className={`mt-2 ${errorClass}`}>
          This needs a change. {REVIEW_REASONS[reason]}
        </p>
      )}
      <QuestionForm
        key={position}
        userId={viewer.userId}
        position={position}
        savedText={current?.text ?? ""}
        savedLibraryId={current?.libraryId ?? null}
        library={library}
        usedIds={usedLibraryIds(library, saved)}
        backHref="/questions"
        nextHref="/questions"
        saveLabel="Save"
      />
    </main>
  );
}
