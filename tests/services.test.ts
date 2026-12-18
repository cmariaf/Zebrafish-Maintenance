import { afterAll, beforeAll, describe, expect, it } from "vitest";

const enabled = !!process.env.TEST_DATABASE_URL;

describe.skipIf(!enabled)("services (database)", async () => {
  const { sql } = await import("@/lib/db");
  const users = await import("@/lib/services/users");
  const tanks = await import("@/lib/services/tanks");
  const breeding = await import("@/lib/services/breeding");
  const messages = await import("@/lib/services/messages");
  const observations = await import("@/lib/services/observations");
  const importer = await import("@/lib/services/import");
  const { bellFor } = await import("@/lib/services/alerts");
  const { UserError } = await import("@/lib/errors");
  const push = await import("@/lib/services/push");

  let admin: { id: number; role: string };
  let member: { id: number; role: string };
  let lineId: number;

  beforeAll(async () => {
    await sql`TRUNCATE users, fish_lines RESTART IDENTITY CASCADE`;
  });
  afterAll(async () => {
    await sql.end();
  });

  describe("accounts", () => {
    it("makes the first account an active admin, later ones pending members", async () => {
      const a = await users.registerUser({ username: "alex", displayName: "Alex R", email: "Alex@Uni.edu", password: "password-1" });
      expect(a).toMatchObject({ role: "admin", status: "active", email: "alex@uni.edu" });
      const b = await users.registerUser({ username: "joao", displayName: "Joao", email: "joao@uni.edu", password: "password-2" });
      expect(b).toMatchObject({ role: "member", status: "pending" });
      admin = a;
      member = b;
    });

    it("rejects duplicate usernames and emails regardless of case", async () => {
      await expect(users.registerUser({ username: "ALEX", displayName: "x", email: "x@uni.edu", password: "password-1" })).rejects.toThrow(
        "username is already taken",
      );
      await expect(users.registerUser({ username: "other", displayName: "x", email: "JOAO@uni.edu", password: "password-1" })).rejects.toThrow(
        "email already exists",
      );
    });

    it("authenticates by username or email and blocks pending accounts", async () => {
      expect(await users.authenticate("alex", "password-1")).toMatchObject({ ok: true });
      expect(await users.authenticate("ALEX@uni.edu", "password-1")).toMatchObject({ ok: true });
      expect(await users.authenticate("alex", "wrong")).toEqual({ ok: false, reason: "invalid" });
      expect(await users.authenticate("nobody", "password-1")).toEqual({ ok: false, reason: "invalid" });
      expect(await users.authenticate("joao", "password-2")).toEqual({ ok: false, reason: "pending" });
      await users.setStatus(member.id, "active");
      expect(await users.authenticate("joao", "password-2")).toMatchObject({ ok: true });
    });

    it("never removes the last admin", async () => {
      await expect(users.setRole(admin.id, "member")).rejects.toBeInstanceOf(UserError);
      await expect(users.setStatus(admin.id, "disabled")).rejects.toBeInstanceOf(UserError);
      await users.setRole(member.id, "admin");
      await users.setRole(admin.id, "member");
      await users.setRole(admin.id, "admin");
      await users.setRole(member.id, "member");
    });

    it("resets passwords to a temporary one that must be changed", async () => {
      const temp = await users.resetPassword(member.id);
      const res = await users.authenticate("joao", temp);
      expect(res).toMatchObject({ ok: true, user: { mustChangePassword: true } });
      await users.changePassword(member.id, temp, "brand-new-pass");
      expect(await users.authenticate("joao", "brand-new-pass")).toMatchObject({ ok: true, user: { mustChangePassword: false } });
      await expect(users.changePassword(member.id, "bad", "another-pass")).rejects.toThrow("not correct");
    });
  });

  describe("tanks and breeding", () => {
    let tankA: number;
    let tankB: number;
    let fry: number;

    it("creates lines and tanks", async () => {
      lineId = await tanks.createLine({ name: "AB", description: "", color: "#0891b2" });
      await expect(tanks.createLine({ name: "ab", description: "", color: "#000000" })).rejects.toThrow("already exists");
      tankA = await tanks.createTank({ lineId, label: "1", stage: "adult", birthDate: "2026-01-06", parentTankId: null, notes: "" }, admin.id);
      tankB = await tanks.createTank({ lineId, label: "2", stage: "adult", birthDate: "2026-01-06", parentTankId: null, notes: "" }, admin.id);
      fry = await tanks.createTank({ lineId, label: "Fry", stage: "fry", birthDate: "2026-10-07", parentTankId: tankA, notes: "" }, admin.id);
      const list = await tanks.listTanks();
      expect(list.map((t) => t.label)).toEqual(["1", "2", "Fry"]);
      expect(list[2]).toMatchObject({ parentTankId: tankA, parentLabel: "1" });
    });

    it("logs a breeding session for several tanks", async () => {
      await breeding.logBreeding(member.id, "2026-11-02", [{ tankId: tankA, outcome: "no", notes: "" }]);
      const n = await breeding.logBreeding(member.id, "2026-12-02", [
        { tankId: tankA, outcome: "yes", notes: "great clutch" },
        { tankId: tankB, outcome: "few", notes: "" },
      ]);
      expect(n).toBe(2);
      const [a] = await tanks.listTanks({ ids: [tankA] });
      expect(a).toMatchObject({ lastBredOn: "2026-12-02", lastOutcome: "yes", recentOutcomes: ["yes", "no"], breedCount: 2 });
    });

    it("refuses invalid breeding entries", async () => {
      await expect(breeding.logBreeding(member.id, "2026-12-02", [])).rejects.toThrow("at least one");
      await expect(breeding.logBreeding(member.id, "2026-12-02", [{ tankId: fry, outcome: "yes", notes: "" }])).rejects.toThrow("Fry tanks");
      await expect(breeding.logBreeding(member.id, "2025-01-01", [{ tankId: tankA, outcome: "yes", notes: "" }])).rejects.toThrow("before");
      await expect(
        breeding.logBreeding(member.id, "2026-12-02", [
          { tankId: tankA, outcome: "yes", notes: "" },
          { tankId: tankA, outcome: "no", notes: "" },
        ]),
      ).rejects.toThrow("only be listed once");
      await expect(breeding.logBreeding(member.id, "2026-12-02", [{ tankId: 99999, outcome: "yes", notes: "" }])).rejects.toThrow("no longer exists");
    });

    it("only lets the author or an admin delete an entry", async () => {
      const [entry] = await breeding.tankHistory(tankB);
      const stranger = await users.registerUser({ username: "x1", displayName: "X", email: "x1@uni.edu", password: "password-x" });
      await expect(breeding.deleteBreedingEvent(entry.id, stranger)).rejects.toThrow("your own");
      await breeding.deleteBreedingEvent(entry.id, admin);
      expect(await breeding.tankHistory(tankB)).toEqual([]);
    });

    it("moves fry to the adult side and ends tanks", async () => {
      await tanks.moveToAdult(fry, "2026-12-18");
      await expect(tanks.moveToAdult(fry, "2026-12-18")).rejects.toThrow("Only active fry");
      await tanks.endTank(tankB, "sacrificed", "2026-12-18");
      expect((await tanks.listTanks()).map((t) => t.id)).not.toContain(tankB);
      expect((await tanks.listTanks({ status: "ended" })).map((t) => t.id)).toEqual([tankB]);
      await tanks.reactivateTank(tankB);
    });

    it("shows overdue tanks in the bell", async () => {
      await breeding.logBreeding(admin.id, "2026-01-10", [{ tankId: tankB, outcome: "yes", notes: "" }]);
      const bell = await bellFor(admin);
      expect(bell.items.some((i) => i.id === `tank-${tankB}-breed` && i.level === "overdue")).toBe(true);
      expect(bell.overdue).toBeGreaterThan(0);
    });
  });

  describe("import", () => {
    it("imports a sheet once and skips duplicates the second time", async () => {
      const plan = importer.parseSheet([
        [null, "Sox-10"],
        [null, "Adult"],
        [1, new Date("2025-11-05T00:00:00Z"), new Date("2026-12-09T00:00:00Z"), null, null, "Few", new Date("2026-11-01T00:00:00Z")],
        [null, "ab"],
        [7, new Date("2026-05-22T00:00:00Z")],
      ]);
      const first = await importer.applyImport(plan, admin.id);
      expect(first).toEqual({ linesCreated: 1, tanksCreated: 2, fryCreated: 1, skipped: 0 });
      const second = await importer.applyImport(plan, admin.id);
      expect(second).toEqual({ linesCreated: 0, tanksCreated: 0, fryCreated: 0, skipped: 2 });
      const sox = (await tanks.listTanks()).filter((t) => t.lineName === "Sox-10");
      expect(sox.map((t) => [t.label, t.stage, t.lastBredOn, t.lastOutcome])).toEqual([
        ["1", "adult", "2026-12-09", "few"],
        ["Fry from 1", "fry", null, null],
      ]);
    });
  });

  describe("chat, messages and observations", () => {
    it("keeps replies one level deep and hides deleted text", async () => {
      const top = await messages.postChat(admin.id, "Breeding AB tomorrow, anyone need embryos?", null);
      const reply = await messages.postChat(member.id, "Yes please!", top);
      await messages.postChat(admin.id, "Great", reply);
      const replies = await messages.listReplies(top);
      expect(replies.map((r) => r.body)).toEqual(["Yes please!", "Great"]);
      await expect(messages.deleteChat(top, member)).rejects.toThrow("your own");
      await messages.deleteChat(top, admin);
      const [post] = (await messages.listChat()).filter((m) => m.id === top);
      expect(post).toMatchObject({ deleted: true, body: "", replyCount: 2 });
      expect(post.createdAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    });

    it("sends direct messages and tracks unread", async () => {
      await messages.sendDirect(member.id, admin.id, "Can I have 20 embryos?");
      await expect(messages.sendDirect(admin.id, admin.id, "me")).rejects.toThrow("yourself");
      expect(await messages.unreadDirectCount(admin.id)).toBe(1);
      const [conv] = await messages.listConversations(admin.id);
      expect(conv).toMatchObject({ username: "joao", unread: 1, lastFromMe: false });
      await messages.markRead(admin.id, member.id);
      expect(await messages.unreadDirectCount(admin.id)).toBe(0);
    });

    it("records and resolves facility observations", async () => {
      const id = await observations.createObservation(member.id, { category: "hose_cleanliness", severity: "urgent", body: "Rack B hoses" });
      expect(await observations.openObservationCount()).toEqual({ total: 1, urgent: 1 });
      await observations.resolveObservation(id, admin.id, "Cleaned");
      await expect(observations.resolveObservation(id, admin.id, "")).rejects.toThrow("already resolved");
      const [o] = await observations.listObservations("resolved");
      expect(o).toMatchObject({ status: "resolved", resolvedByName: "Alex R", resolutionNote: "Cleaned" });
      expect(await observations.openObservationCount()).toEqual({ total: 0, urgent: 0 });
    });
  });

  describe("push notification keys", () => {
    it("creates a key pair once, keeps it, and uses the first admin as contact", async () => {
      delete process.env.VAPID_PUBLIC_KEY;
      delete process.env.VAPID_PRIVATE_KEY;
      delete process.env.VAPID_SUBJECT;
      const first = await push.getVapidKeys();
      expect(first.publicKey).toMatch(/^[A-Za-z0-9_-]{80,}$/);
      expect(first.subject).toBe("mailto:alex@uni.edu");
      const again = await push.getVapidKeys();
      expect(again).toEqual(first);
    });

    it("prefers keys from environment variables", async () => {
      process.env.VAPID_PUBLIC_KEY = "env-public";
      process.env.VAPID_PRIVATE_KEY = "env-private";
      process.env.VAPID_SUBJECT = "mailto:fish@uni.edu";
      expect(await push.getVapidKeys()).toEqual({ publicKey: "env-public", privateKey: "env-private", subject: "mailto:fish@uni.edu" });
      delete process.env.VAPID_PUBLIC_KEY;
      delete process.env.VAPID_PRIVATE_KEY;
      delete process.env.VAPID_SUBJECT;
    });
  });
});
