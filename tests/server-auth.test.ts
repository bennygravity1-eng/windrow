import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createGuestUser,
  createSession,
  generateToken,
  hashToken,
  normalizeEmail,
  requestMagicLink,
  consumeMagicLink,
  signInWithEmail,
} from "@/server/auth";
import { createDatabase } from "@/server/db";
import type { Db } from "@/server/db";
import { createProject, getProjectState } from "@/server/projects";

let db: Db;

beforeEach(() => {
  db = createDatabase(":memory:");
});

afterEach(() => {
  db.close();
});

describe("sessions", () => {
  it("stores only a hash of the session token", () => {
    const guest = createGuestUser(db);
    const session = createSession(db, guest.id);
    const rows = db.prepare("SELECT token_hash FROM sessions").all() as Array<{ token_hash: string }>;

    expect(rows).toHaveLength(1);
    expect(rows[0].token_hash).toBe(hashToken(session.token));
    expect(rows[0].token_hash).not.toBe(session.token);
  });
});

describe("magic links", () => {
  it("stores a hash and normalizes the email", () => {
    const { token } = requestMagicLink(db, "  Homeowner@Example.COM ", null);
    const row = db.prepare("SELECT email, token_hash FROM magic_links").get() as {
      email: string;
      token_hash: string;
    };

    expect(row.email).toBe("homeowner@example.com");
    expect(row.token_hash).toBe(hashToken(token));
    expect(row.token_hash).not.toContain(token);
    expect(normalizeEmail(" A@B.CO ")).toBe("a@b.co");
  });

  it("consumes a link exactly once", () => {
    const { token } = requestMagicLink(db, "once@example.com", null);
    expect(consumeMagicLink(db, token)).toBe("once@example.com");
    expect(() => consumeMagicLink(db, token)).toThrow("invalid or has expired");
  });

  it("rejects expired links", () => {
    const { token } = requestMagicLink(db, "late@example.com", null);
    db.prepare("UPDATE magic_links SET expires_at = ? WHERE email = ?").run(
      new Date(Date.now() - 1000).toISOString(),
      "late@example.com",
    );
    expect(() => consumeMagicLink(db, token)).toThrow("invalid or has expired");
  });

  it("rate limits by email and by network", () => {
    for (let index = 0; index < 5; index += 1) {
      requestMagicLink(db, "limit@example.com", null);
    }
    expect(() => requestMagicLink(db, "limit@example.com", null)).toThrow("Too many sign-in emails");

    for (let index = 0; index < 20; index += 1) {
      requestMagicLink(db, `ip-${index}@example.com`, "203.0.113.7");
    }
    expect(() => requestMagicLink(db, "ip-limit@example.com", "203.0.113.7")).toThrow(
      "Too many sign-in emails requested from this network",
    );
  });

  it("does not consume a token that was never issued", () => {
    expect(() => consumeMagicLink(db, generateToken())).toThrow("invalid or has expired");
  });
});

describe("email accounts", () => {
  it("claims a guest account and keeps its projects", () => {
    const guest = createGuestUser(db);
    const project = createProject(db, guest.id, "Guest house");

    const user = signInWithEmail(db, "owner@example.com", guest.id);
    const claimed = getProjectState(db, user.id, project.project.id);

    expect(user.email).toBe("owner@example.com");
    expect(user.is_guest).toBe(0);
    expect(user.id).toBe(guest.id);
    expect(claimed.project.id).toBe(project.project.id);
    expect(claimed.project.name).toBe("Guest house");
    expect(db.prepare("SELECT email, is_guest FROM users WHERE id = ?").get(guest.id)).toEqual({
      email: "owner@example.com",
      is_guest: 0,
    });
    const membership = db
      .prepare("SELECT role FROM project_members WHERE project_id = ? AND user_id = ?")
      .get(project.project.id, user.id) as { role: string } | undefined;
    expect(membership?.role).toBe("owner");
  });

  it("merges a guest workspace into an existing account without losing either project", () => {
    const account = signInWithEmail(db, "returning@example.com", null);
    const accountProject = createProject(db, account.id, "Account house");
    const guest = createGuestUser(db);
    const guestProject = createProject(db, guest.id, "Guest house");

    const merged = signInWithEmail(db, "returning@example.com ", guest.id);

    expect(merged.id).toBe(account.id);
    expect(getProjectState(db, merged.id, accountProject.project.id).project.name).toBe("Account house");
    expect(getProjectState(db, merged.id, guestProject.project.id).project.name).toBe("Guest house");
    expect(db.prepare("SELECT id FROM users WHERE id = ?").get(guest.id)).toBeUndefined();
  });

  it("keeps account identity stable on repeated sign-ins", () => {
    const first = signInWithEmail(db, "stable@example.com", null);
    const second = signInWithEmail(db, "STABLE@example.com", null);
    expect(second.id).toBe(first.id);
    expect(db.prepare("SELECT COUNT(*) AS count FROM users WHERE email = ?").get("stable@example.com")).toEqual({
      count: 1,
    });
  });
});
