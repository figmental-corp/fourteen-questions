import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoReveal } from "~/app/(app)/_lib/photo-reveal";
import { mutedClass } from "~/app/onboarding/_lib/messages";
import { REPORT_REASONS, type ReportReason } from "~/lib/quest";
import { isAdmin } from "~/server/admin";
import { db } from "~/server/db";
import { openReports } from "~/server/services/reports";
import { Decide } from "./decide";

export const metadata: Metadata = { title: "Reports · Fourteen Questions" };

export default async function ReportsPage() {
  if (!(await isAdmin())) notFound();
  const reports = await openReports(db());

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">Reports</h1>
      <p className={`mt-2 ${mutedClass}`}>
        {reports.length === 0
          ? "No reports to look at."
          : "Most urgent first. The two people are already separated."}
      </p>
      <ul className="mt-6 space-y-6">
        {reports.map((report) => (
          <li
            key={report.id}
            className="rounded-xl border border-black/10 p-4 dark:border-white/10"
          >
            <h2 className="font-semibold">
              {REPORT_REASONS[report.reason as ReportReason] ?? report.reason}
            </h2>
            {report.total > 1 && (
              <p className={`text-sm ${mutedClass}`}>
                This person has been reported {report.total} times.
              </p>
            )}
            {report.details && (
              <p className="mt-2 whitespace-pre-wrap wrap-anywhere">
                “{report.details}”
              </p>
            )}
            {report.evidence.question && (
              <p className="mt-3 rounded-lg bg-black/5 p-3 wrap-anywhere dark:bg-white/10">
                Their question: {report.evidence.question}
              </p>
            )}
            {report.evidence.connected && (
              <div className="mt-3 space-y-3">
                {report.evidence.connected.bio && (
                  <p className="whitespace-pre-wrap rounded-lg bg-black/5 p-3 wrap-anywhere dark:bg-white/10">
                    Their bio: {report.evidence.connected.bio}
                  </p>
                )}
                <PhotoReveal
                  src={`/admin/reports/${report.id}/photo`}
                  alt="The reported person's current profile"
                />
              </div>
            )}
            {report.evidence.ions && (
              <details className="mt-3">
                <summary className="min-h-11 cursor-pointer py-2 font-medium">
                  Read the conversation
                </summary>
                {report.evidence.ions.map((ion) => (
                  <div key={ion.ordinal} className="mt-3">
                    <p className="font-medium wrap-anywhere">
                      {ion.ordinal}. {ion.question}
                    </p>
                    {ion.messages.map((m, i) => (
                      <p
                        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed copy, never reordered
                        key={i}
                        className="mt-1 whitespace-pre-wrap wrap-anywhere"
                      >
                        <span className={mutedClass}>
                          {m.from === "reported"
                            ? "Reported person: "
                            : "Reporter: "}
                        </span>
                        {m.body}
                      </p>
                    ))}
                  </div>
                ))}
              </details>
            )}
            <Decide reportId={report.id} />
          </li>
        ))}
      </ul>
      <Link
        href="/admin/review"
        className="mt-6 inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Questions to look at
      </Link>
    </main>
  );
}
