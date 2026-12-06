import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";

// Verifies Firebase sign-in tokens without any extra libraries or secrets,
// using Google's published public certificates.

const CERT_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

export type CertFetcher = () => Promise<Record<string, string>>;

let certCache: { certs: Record<string, string>; expires: number } | null = null;

export const fetchGoogleCerts: CertFetcher = async () => {
  if (certCache && certCache.expires > Date.now()) return certCache.certs;
  const res = await fetch(CERT_URL);
  if (!res.ok) throw new Error(`Could not load Google certificates (${res.status})`);
  const certs = (await res.json()) as Record<string, string>;
  certCache = { certs, expires: Date.now() + 60 * 60 * 1000 };
  return certs;
};

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export async function verifyFirebaseToken(
  token: string,
  projectId: string,
  getCerts: CertFetcher = fetchGoogleCerts
): Promise<VerifiedUser | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  let header: any;
  let payload: any;
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string") return null;

  const certs = await getCerts();
  const cert = certs[header.kid];
  if (!cert) return null;

  const signatureOk = crypto
    .createVerify("RSA-SHA256")
    .update(`${parts[0]}.${parts[1]}`)
    .verify(cert, Buffer.from(parts[2], "base64url"));
  if (!signatureOk) return null;

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= now) return null;
  if (typeof payload.iat === "number" && payload.iat > now + 300) return null;
  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (typeof payload.sub !== "string" || !payload.sub) return null;
  if (typeof payload.email !== "string" || !payload.email) return null;

  return {
    uid: payload.sub,
    email: payload.email.toLowerCase(),
    emailVerified: payload.email_verified === true,
  };
}

// Only lets the listed Google accounts use /api/ai/*. If no accounts are listed,
// the check is off and the app behaves as before.
export function makeAiAuthMiddleware(
  allowedEmails: string[],
  projectId: string,
  getCerts: CertFetcher = fetchGoogleCerts
) {
  const allowed = allowedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean);
  return async (req: Request, res: Response, next: NextFunction) => {
    if (allowed.length === 0) return next();
    const header = String(req.headers.authorization || "");
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    let user: VerifiedUser | null = null;
    if (token) {
      try {
        user = await verifyFirebaseToken(token, projectId, getCerts);
      } catch {
        user = null;
      }
    }
    if (!user || !user.emailVerified || !allowed.includes(user.email)) {
      res.status(401).json({
        error: "Please tap Sync and sign in with your Google account to use the AI.",
      });
      return;
    }
    next();
  };
}
