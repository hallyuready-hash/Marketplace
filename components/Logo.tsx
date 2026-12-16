/** Logo : sceau rouge « 한류 » + nom */
export default function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`dojang flex-col ${big ? "h-11 w-11 text-[17px]" : "h-8 w-8 text-[12px]"}`} aria-hidden>
        <span>한</span>
        <span>류</span>
      </span>
      <span className="flex flex-col">
        <span className={`font-body font-extrabold leading-none tracking-[-0.045em] ${big ? "text-[26px]" : "text-[19px]"}`}>
          hallyu ready
        </span>
        {big && <span className="mt-1 hidden text-[11px] font-semibold leading-none tracking-normal text-stone sm:block">La marketplace 100 % Hallyu</span>}
      </span>
    </span>
  );
}
