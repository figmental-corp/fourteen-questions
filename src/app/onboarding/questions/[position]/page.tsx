import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { QUESTION_COUNT } from "~/lib/question-rules";
import { db } from "~/server/db";
import {
  currentQuestions,
  libraryQuestions,
} from "~/server/services/questions";
import { requireStep } from "../../_lib/guard";
import {
  backPath,
  mixCategories,
  nextPaths,
  parsePosition,
  QUESTION_FIELD_ID,
  usedLibraryIds,
} from "./logic";
import { QuestionForm } from "./question-form";
import { mutedClass } from "./styles";

type Props = PageProps<"/onboarding/questions/[position]">;

const PROMPT = "What would you ask someone to really get to know them?";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const position = parsePosition((await params).position);
  if (position === null) return {};
  return {
    title: `Question ${position} of ${QUESTION_COUNT} · Fourteen Questions`,
  };
}

export default async function QuestionPage({ params }: Props) {
  const position = parsePosition((await params).position);
  if (position === null) notFound();
  const viewer = await requireStep("questions", position);

  const [saved, active] = await Promise.all([
    currentQuestions(db(), viewer.userId),
    libraryQuestions(db()),
  ]);
  const current = saved.find((q) => q.position === position);
  const library = mixCategories(active);
  const isFinal = position === QUESTION_COUNT;

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <p className={`text-sm ${mutedClass}`}>
          Question {position} of {QUESTION_COUNT}
        </p>
        <ProgressDots position={position} />
      </div>

      {isFinal ? (
        <>
          <h1 className="mt-4 text-2xl font-bold">Your final question</h1>
          <p className={`mt-2 ${mutedClass}`}>
            This is the last thing you&apos;ll ask. It&apos;s a good place for
            something that matters to you.
          </p>
          <label
            htmlFor={QUESTION_FIELD_ID}
            className="mt-4 block text-lg font-medium"
          >
            {PROMPT}
          </label>
        </>
      ) : (
        <h1 className="mt-4 text-2xl font-bold">
          <label htmlFor={QUESTION_FIELD_ID}>{PROMPT}</label>
        </h1>
      )}
      {position === 1 && (
        <p className={`mt-2 ${mutedClass}`}>
          This is the only question people see before they answer, so make it
          one you&apos;d love to read answers to.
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
        backHref={backPath(position)}
        nextHrefs={nextPaths(
          position,
          saved.map((q) => q.position),
        )}
      />
    </main>
  );
}

function ProgressDots({ position }: { position: number }) {
  return (
    <div aria-hidden="true" className="flex gap-1.5">
      {Array.from({ length: QUESTION_COUNT }, (_, i) => i + 1).map((dot) => (
        <span
          key={dot}
          className={`size-2 rounded-full ${dot <= position ? "bg-foreground" : "bg-black/20 dark:bg-white/20"}`}
        />
      ))}
    </div>
  );
}
