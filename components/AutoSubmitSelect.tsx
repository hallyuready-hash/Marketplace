"use client";

/** Liste déroulante qui enregistre dès qu'on change la valeur */
export default function AutoSubmitSelect({ name, defaultValue, options, label }: { name: string; defaultValue: string; options: [string, string][]; label: string }) {
  return (
    <select
      name={name}
      defaultValue={defaultValue}
      aria-label={label}
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
      className={`rounded-[8px] border px-2 py-1.5 text-[13px] font-semibold ${defaultValue === "auto" ? "border-line bg-white" : defaultValue === "off" ? "border-jade/40 bg-jade/10 text-jade" : "border-ink bg-ink text-white"}`}
    >
      {options.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
}
