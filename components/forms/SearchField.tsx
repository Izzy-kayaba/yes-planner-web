"use client";
// Purpose: implements components/forms/SearchField.tsx for the Yes Planner web application.

import { Search } from "lucide-react";
import { useId, useRef } from "react";
import { useLanguage } from "@/components/providers/LanguageProvider";

export function SearchField({
  value,
  onChange,
  placeholder = "Search",
  id: suppliedId,
  name,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  name?: string;
}) {
  const { text } = useLanguage();
  const generatedId = `search-${useId().replaceAll(":", "")}`;
  const id = suppliedId ?? generatedId;
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="table-search">
      <input
        id={id}
        name={name ?? id}
        ref={inputRef}
        aria-label={text(placeholder)}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={text(placeholder)}
        type="search"
      />
      <button aria-label={text("Search")} className="table-search-button" type="button" onClick={() => inputRef.current?.focus()}>
        <Search size={15} aria-hidden="true" />
      </button>
    </div>
  );
}
