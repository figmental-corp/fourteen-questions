"use client";

import { useEffect, useId, useRef, useState } from "react";
import { secondaryButtonClass } from "../../_lib/messages";
import {
  CATEGORIES,
  DEPTHS,
  filterLibrary,
  isOwnWriting,
  type LibraryItem,
} from "./logic";
import { disclosureClass, mutedClass } from "./styles";

const PAGE_SIZE = 8;

export function LibraryPicker({
  library,
  usedIds,
  currentText,
  disabled,
  onChoose,
}: {
  library: LibraryItem[];
  usedIds: string[];
  currentText: string;
  disabled: boolean;
  onChoose: (item: LibraryItem) => void;
}) {
  const panelId = useId();
  const confirmId = useId();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [depth, setDepth] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [confirming, setConfirming] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  // Index of the idea to focus once "Show more" has drawn it.
  const focusIndex = useRef<number | null>(null);

  useEffect(() => {
    if (focusIndex.current === null || shown === PAGE_SIZE) return;
    itemButton(listRef.current, focusIndex.current)?.focus();
    focusIndex.current = null;
  }, [shown]);

  useEffect(() => {
    if (confirming) keepRef.current?.focus();
  }, [confirming]);

  const matches = filterLibrary(library, usedIds, category, depth);

  function applyFilters(nextCategory: string | null, nextDepth: number | null) {
    setCategory(nextCategory);
    setDepth(nextDepth);
    setShown(PAGE_SIZE);
    setConfirming(null);
  }

  function choose(item: LibraryItem) {
    setConfirming(null);
    setOpen(false);
    onChoose(item);
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className={`${disclosureClass} cursor-pointer`}
        onClick={() => {
          setOpen(!open);
          setConfirming(null);
        }}
      >
        <span
          aria-hidden="true"
          className={`transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
        >
          ▸
        </span>
        Browse ideas
      </button>

      {open && (
        <div id={panelId} className="pb-4">
          <p className={`text-sm ${mutedClass}`}>
            Use one as it is, or make it your own.
          </p>
          <FilterGroup
            legend="Category"
            options={CATEGORIES}
            selected={category}
            onSelect={(value) => applyFilters(value, depth)}
          />
          <FilterGroup
            legend="Depth"
            options={DEPTHS}
            selected={depth}
            onSelect={(value) => applyFilters(category, value)}
          />

          <p aria-live="polite" className={`mt-4 text-sm ${mutedClass}`}>
            {matches.length === 0
              ? "No ideas left here. Try another category or depth."
              : `${matches.length} ${matches.length === 1 ? "idea" : "ideas"}`}
          </p>

          <ul
            ref={listRef}
            className="mt-2 divide-y divide-black/10 dark:divide-white/10"
          >
            {matches.slice(0, shown).map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={disabled}
                  className="min-h-11 w-full cursor-pointer rounded-lg px-2 py-3 text-left hover:bg-black/5 dark:hover:bg-white/10"
                  onClick={() => {
                    if (isOwnWriting(currentText, library)) {
                      setConfirming(item.id);
                    } else {
                      choose(item);
                    }
                  }}
                >
                  <span className="block">{item.text}</span>
                  <span className={`mt-1 block text-sm ${mutedClass}`}>
                    {labelFor(CATEGORIES, item.category)} ·{" "}
                    {labelFor(DEPTHS, item.depth)}
                  </span>
                </button>
                {confirming === item.id && (
                  <div className="px-2 pb-4">
                    <p id={confirmId} className="font-medium">
                      Replace what you&apos;ve written?
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={disabled}
                        aria-describedby={confirmId}
                        className={secondaryButtonClass}
                        onClick={() => choose(item)}
                      >
                        Replace
                      </button>
                      <button
                        ref={keepRef}
                        type="button"
                        aria-describedby={confirmId}
                        className={secondaryButtonClass}
                        onClick={() => {
                          setConfirming(null);
                          itemButton(listRef.current, index)?.focus();
                        }}
                      >
                        Keep mine
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {matches.length > shown && (
            <button
              type="button"
              className={`${secondaryButtonClass} mt-3`}
              onClick={() => {
                focusIndex.current = shown;
                setShown(shown + PAGE_SIZE);
              }}
            >
              Show more
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function itemButton(list: HTMLUListElement | null, index: number) {
  return list?.children[index]?.querySelector("button");
}

function labelFor<T>(options: { value: T; label: string }[], value: T) {
  return options.find((option) => option.value === value)?.label;
}

/** Toggle buttons where at most one is on. Pressing it again shows everything. */
function FilterGroup<T extends string | number>({
  legend,
  options,
  selected,
  onSelect,
}: {
  legend: string;
  options: { value: T; label: string }[];
  selected: T | null;
  onSelect: (value: T | null) => void;
}) {
  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={selected === value}
            className="min-h-11 cursor-pointer rounded-full border border-black/20 px-4 text-sm aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background dark:border-white/20"
            onClick={() => onSelect(selected === value ? null : value)}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
