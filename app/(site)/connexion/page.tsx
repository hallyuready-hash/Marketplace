import Link from "next/link";
import type { Metadata } from "next";
import { login } from "@/app/actions";
import Flash from "@/components/Flash";

export const metadata: Metadata = { title: "Connexion" };
type SP = Promise<Record<string, string | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="stamp text-[26px]">Connexion</h1>
      <p className="mb-6 mt-1 text-sm text-stone">Content de te revoir.</p>
      <Flash erreur={sp.erreur} />
      <form action={login} className="panel space-y-4 p-5">
        <input type="hidden" name="suite" value={sp.suite ?? "/"} />
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="field" />
        </div>
        <div>
          <label className="label" htmlFor="password">Mot de passe</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className="field" />
        </div>
        <button className="btn-ink w-full">Se connecter</button>
      </form>
      <p className="mt-5 text-center text-sm">
        Pas encore de compte ?{" "}
        <Link href={`/inscription${sp.suite ? `?suite=${encodeURIComponent(sp.suite)}` : ""}`} className="font-extrabold underline decoration-seal decoration-2">
          Créer un compte
        </Link>
      </p>
    </div>
  );
}
