import { createHash, randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import type { Db } from "@/server/db";
import { getDb, newId, nowIso, withTransaction } from "@/server/db";
import { ApiError } from "@/server/http";
import { isProduction } from "@/server/config";

export const SESSION_COOKIE = "aa_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const MAGIC_LINK_MAX_AGE_SECONDS = 60 * 15;

interface UserRow {
  id: string;
  email: string | null;
  display_name: string | null;
  is_guest: number;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string | null;
  displayName: string | null;
  isGuest: boolean;
  createdAt: string;
}

export function publicUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    isGuest: row.is_guest === 1,
    createdAt: row.created_at,
  };
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function getUserRow(db: Db, userId: string): UserRow | undefined {
  return db
    .prepare("SELECT id, email, display_name, is_guest, created_at FROM users WHERE id = ?")
    .get(userId) as UserRow | undefined;
}

export function createGuestUser(db: Db = getDb()): UserRow {
  const id = newId();
  db.prepare("INSERT INTO users (id, email, display_name, is_guest, created_at) VALUES (?, NULL, 'Guest', 1, ?)").run(
    id,
    nowIso(),
  );
  const user = getUserRow(db, id);
  if (!user) throw new Error("Guest user could not be created.");
  return user;
}

export function createSession(
  db: Db,
  userId: string,
): { token: string; expiresAt: string } {
  const token = generateToken();
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(createdAt);
  db.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(newId(), userId, hashToken(token), createdAt, expiresAt, createdAt);
  return { token, expiresAt };
}

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: 0,
  });
}

export function getSessionUser(request: NextRequest, db: Db = getDb()): AuthUser | null {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.is_guest, u.created_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(hashToken(token), nowIso()) as UserRow | undefined;
  if (!row) return null;
  db.prepare("UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?").run(nowIso(), hashToken(token));
  return publicUser(row);
}

export function requireUser(request: NextRequest, db: Db = getDb()): AuthUser {
  const user = getSessionUser(request, db);
  if (!user) throw new ApiError(401, "not_signed_in", "Start a project before using this action.");
  return user;
}

export function deleteSession(request: NextRequest, db: Db = getDb()): void {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return;
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

export function requestMagicLink(
  db: Db,
  email: string,
  requestIp: string | null,
): { token: string; expiresAt: string } {
  const normalized = normalizeEmail(email);
  const since = new Date(Date.now() - MAGIC_LINK_MAX_AGE_SECONDS * 1000).toISOString();

  const emailCount = db
    .prepare("SELECT COUNT(*) AS count FROM magic_links WHERE email = ? AND created_at > ?")
    .get(normalized, since) as { count: number };
  if (emailCount.count >= 5) {
    throw new ApiError(429, "rate_limited", "Too many sign-in emails requested. Wait 15 minutes and try again.");
  }
  if (requestIp) {
    const ipCount = db
      .prepare("SELECT COUNT(*) AS count FROM magic_links WHERE request_ip = ? AND created_at > ?")
      .get(requestIp, since) as { count: number };
    if (ipCount.count >= 20) {
      throw new ApiError(429, "rate_limited", "Too many sign-in emails requested from this network. Try again later.");
    }
  }

  const token = generateToken();
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + MAGIC_LINK_MAX_AGE_SECONDS * 1000).toISOString();
  db.prepare("DELETE FROM magic_links WHERE expires_at <= ?").run(createdAt);
  db.prepare(
    "INSERT INTO magic_links (id, email, token_hash, created_at, expires_at, used_at, request_ip) VALUES (?, ?, ?, ?, ?, NULL, ?)",
  ).run(newId(), normalized, hashToken(token), createdAt, expiresAt, requestIp);
  return { token, expiresAt };
}

export function consumeMagicLink(db: Db, token: string): string {
  const hash = hashToken(token);
  return withTransaction(db, () => {
    const row = db
      .prepare("SELECT id, email, expires_at, used_at FROM magic_links WHERE token_hash = ?")
      .get(hash) as { id: string; email: string; expires_at: string; used_at: string | null } | undefined;
    if (!row || row.used_at || row.expires_at <= nowIso()) {
      throw new ApiError(400, "invalid_link", "This sign-in link is invalid or has expired. Request a new one.");
    }
    const result = db
      .prepare("UPDATE magic_links SET used_at = ? WHERE id = ? AND used_at IS NULL")
      .run(nowIso(), row.id);
    if (Number(result.changes) !== 1) {
      throw new ApiError(400, "invalid_link", "This sign-in link has already been used. Request a new one.");
    }
    return row.email;
  });
}

function mergeGuestInto(db: Db, guestId: string, userId: string): void {
  if (guestId === userId) return;
  const timestamp = nowIso();
  db.prepare(
    `INSERT OR IGNORE INTO project_members (project_id, user_id, role, created_at)
     SELECT project_id, ?, role, created_at FROM project_members WHERE user_id = ?`,
  ).run(userId, guestId);
  db.prepare("UPDATE projects SET owner_id = ? WHERE owner_id = ?").run(userId, guestId);
  db.prepare(
    `INSERT OR IGNORE INTO project_members (project_id, user_id, role, created_at)
     SELECT id, ?, 'owner', ? FROM projects WHERE owner_id = ?`,
  ).run(userId, timestamp, userId);
  db.prepare("DELETE FROM project_members WHERE user_id = ?").run(guestId);
  db.prepare("DELETE FROM users WHERE id = ?").run(guestId);
}

export function signInWithEmail(
  db: Db,
  email: string,
  currentUserId: string | null,
): UserRow {
  const normalized = normalizeEmail(email);
  return withTransaction(db, () => {
    const existing = db
      .prepare("SELECT id, email, display_name, is_guest, created_at FROM users WHERE email = ?")
      .get(normalized) as UserRow | undefined;
    const current = currentUserId ? getUserRow(db, currentUserId) : undefined;

    if (existing) {
      if (current?.is_guest === 1 && current.id !== existing.id) {
        mergeGuestInto(db, current.id, existing.id);
      }
      return getUserRow(db, existing.id) as UserRow;
    }

    if (current?.is_guest === 1) {
      db.prepare("UPDATE users SET email = ?, is_guest = 0, claimed_at = ?, display_name = NULL WHERE id = ?").run(
        normalized,
        nowIso(),
        current.id,
      );
      return getUserRow(db, current.id) as UserRow;
    }

    const id = newId();
    db.prepare(
      "INSERT INTO users (id, email, display_name, is_guest, created_at, claimed_at) VALUES (?, ?, NULL, 0, ?, ?)",
    ).run(id, normalized, nowIso(), nowIso());
    return getUserRow(db, id) as UserRow;
  });
}
