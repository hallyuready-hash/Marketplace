import { updateSenderAddress } from "@/app/actions";
import type { ShipAddress } from "@/lib/schema";

/** Adresse d'expédition du vendeur (imprimée comme expéditeur sur l'étiquette) */
export default function SenderAddressForm({ value, retour, compact = false }: { value?: ShipAddress | null; retour: string; compact?: boolean }) {
  const f = (label: string, name: keyof ShipAddress, ac: string, full = false, max = 60) => (
    <label className={`block ${full ? "sm:col-span-2" : ""}`}>
      <span className="text-[13px] font-semibold">{label}</span>
      <input name={name} defaultValue={(value?.[name] as string) ?? ""} autoComplete={ac} maxLength={max} required={name !== "line2"} className="field mt-1" />
    </label>
  );
  return (
    <form action={updateSenderAddress} className={compact ? "mt-3 space-y-3" : "space-y-4"}>
      <input type="hidden" name="retour" value={retour} />
      <div className="grid gap-3 sm:grid-cols-2">
        {f("Prénom", "firstName", "given-name")}
        {f("Nom", "lastName", "family-name")}
        {f("Adresse", "line1", "address-line1", true, 32)}
        {f("Complément (facultatif)", "line2", "address-line2", true, 32)}
        {f("Code postal", "zip", "postal-code", false, 5)}
        {f("Ville", "city", "address-level2", false, 26)}
        {f("Téléphone mobile", "phone", "tel", true, 20)}
      </div>
      <button className="btn">Enregistrer{compact ? " et éditer l'étiquette" : ""}</button>
    </form>
  );
}
