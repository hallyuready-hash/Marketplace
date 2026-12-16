import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "./db";
import { users, type User } from "./schema";

const COOKIE = "hr_session";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET manquant ou trop court");
  return new TextEncoder().encode(s);
}

export async function createSession(userId: number) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const uid = Number(payload.uid);
    if (!uid) return null;
    const u = await db.query.users.findFirst({ where: eq(users.id, uid) });
    return u ?? null;
  } catch {
    return null;
  }
}

export async function requireUser(next?: string): Promise<User> {
  const u = await currentUser();
  if (!u) redirect(`/connexion${next ? `?suite=${encodeURIComponent(next)}` : ""}`);
  return u;
}

export function isAdmin(u: User | null) {
  const admin = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  return !!u && !!admin && u.email.toLowerCase() === admin;
}
