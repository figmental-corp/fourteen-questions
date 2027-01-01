// The choice after fourteen questions. Pure: shared by the browser and the server.

/** What people are offered, in this order. Romance comes after the beta (D-02). */
export const CONNECTION_TYPES = {
  penpal: { label: "Penpals", about: "Keep writing. No meeting expected." },
  activity_partner: {
    label: "Activity partners",
    about: "Someone to do things with.",
  },
  platonic: { label: "Friends", about: "Let's meet up as friends." },
} as const;

export type ConnectionType = keyof typeof CONNECTION_TYPES;

export const CONNECTION_TYPE_KEYS = Object.keys(CONNECTION_TYPES) as [
  ConnectionType,
  ...ConnectionType[],
];

export const CONTACT_MAX = 200;

/** "Penpals and friends", for the types two people both chose. */
export function describeTypes(types: readonly string[]): string {
  const labels = CONNECTION_TYPE_KEYS.filter((t) => types.includes(t)).map(
    (t) => CONNECTION_TYPES[t].label.toLowerCase(),
  );
  const text = new Intl.ListFormat("en-US").format(labels);
  return text.charAt(0).toUpperCase() + text.slice(1);
}
