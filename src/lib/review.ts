/** Why a question needs a change, in the words its author sees. */
export const REVIEW_REASONS = {
  identity: "It asks for details that could identify someone.",
  unkind: "It could come across as hurtful.",
  sexual: "It's too sexual for people who haven't met.",
  unclear: "It's hard to tell what it's asking.",
  other: "It doesn't fit our guidelines.",
} as const;

export type ReviewReason = keyof typeof REVIEW_REASONS;

export const REASON_KEYS = Object.keys(REVIEW_REASONS) as [
  ReviewReason,
  ...ReviewReason[],
];

export const isReviewReason = (value: unknown): value is ReviewReason =>
  typeof value === "string" && Object.hasOwn(REVIEW_REASONS, value);
