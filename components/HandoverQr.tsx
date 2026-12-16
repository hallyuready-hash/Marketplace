import QRCode from "qrcode";
import { siteUrl } from "@/lib/format";
import { enterHandoverCode } from "@/app/actions";

/** QR code de remise en main propre + saisie du code de l'autre partie */
export default async function HandoverQr({ code, role, orderId }: { code: string; role: "acheteur" | "vendeur"; orderId: number }) {
  const url = `${siteUrl()}/remise/${code}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#111114", light: "#ffffff" } });
  const otherRole = role === "acheteur" ? "le vendeur" : "l'acheteur";
  return (
    <section className="rounded-[12px] border-2 border-ink p-4">
      <p className="font-extrabold">Remise en main propre</p>
      <p className="mt-1 text-[14px] text-stone">
        Au rendez-vous, {role === "acheteur" ? "vérifie l'article, puis " : ""}l&apos;un de vous deux scanne le QR code de l&apos;autre avec
        l&apos;appareil photo de son téléphone. Le paiement est débloqué immédiatement.
      </p>
      <div className="mt-4 grid items-center gap-4 sm:grid-cols-[200px_1fr]">
        <div className="mx-auto w-[200px] rounded-[10px] border border-line p-2" dangerouslySetInnerHTML={{ __html: svg }} aria-label={`QR code de remise : ${code}`} />
        <div>
          <p className="text-[13px] font-semibold text-stone">Mon code {role === "acheteur" ? "acheteur" : "vendeur"}</p>
          <p className="font-mono text-[28px] font-bold tracking-[0.18em]">{code.slice(0, 4)} {code.slice(4)}</p>
          <p className="mt-1 text-[12px] text-stone">À montrer uniquement à {otherRole}, au moment de la remise.</p>
          <form action={enterHandoverCode} className="mt-4">
            <input type="hidden" name="retour" value={`/commande/${orderId}`} />
            <label className="text-[13px] font-semibold" htmlFor="code-autre">Pas de caméra ? Saisis le code de {otherRole}</label>
            <div className="mt-1 flex gap-2">
              <input id="code-autre" name="code" maxLength={9} autoComplete="off" placeholder="ABCD 2345" className="field font-mono uppercase" />
              <button className="btn shrink-0">Valider</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
