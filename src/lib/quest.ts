// Facts about a quest that both the browser and the server need. Pure.
import { QUESTION_COUNT } from "./question-rules";

/** Seven questions from each person (D-23). */
export const ION_COUNT = QUESTION_COUNT * 2;
export const MAX_OPEN_QUESTS = 5;

/** Questions alternate, starting with the host's: H1, G1, H2, G2 … */
export const askerOf = (ordinal: number): "host" | "guest" =>
  ordinal % 2 === 1 ? "host" : "guest";

/** Which of the asker's seven questions this is. */
export const positionOf = (ordinal: number): number => Math.ceil(ordinal / 2);

export const REPORT_REASONS = {
  harassment: "Cruel, threatening or hateful",
  sexual: "Sexual content I didn't want",
  scam: "A scam, or asking for money",
  underage: "I think they're under 18",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export const REPORT_REASON_KEYS = Object.keys(REPORT_REASONS) as [
  ReportReason,
  ...ReportReason[],
];

export const REPORT_DETAILS_MAX = 1000;
