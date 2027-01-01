import { disclosureClass } from "./styles";

const EXAMPLES = [
  { label: "Bad", text: "Do you like to read?" },
  { label: "Good", text: "What is your favorite book?" },
  { label: "Better", text: "What is your favorite book and why?" },
  {
    label: "Best",
    text: "Books have been a huge influence in my life; what impact have your favorite books had on who you are today?",
  },
];

/** The four examples are the founder's wording: only spelling and spacing may change. */
export function Guide({ open }: { open: boolean }) {
  return (
    <details open={open} className="group">
      <summary
        className={`${disclosureClass} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
      >
        <span
          aria-hidden="true"
          className="transition-transform group-open:rotate-90 motion-reduce:transition-none"
        >
          ▸
        </span>
        What makes a question great?
      </summary>
      <dl className="space-y-3 pb-4 pl-5">
        {EXAMPLES.map(({ label, text }) => (
          <div key={label}>
            <dt className="text-sm font-semibold">{label}</dt>
            <dd className="text-black/70 dark:text-white/70">{text}</dd>
          </div>
        ))}
      </dl>
      <p className="pb-4 pl-5">
        Hoping to find someone to do something with? Name it. &ldquo;What was
        your favorite D&amp;D campaign?&rdquo; quickly finds the people who
        play.
      </p>
    </details>
  );
}
