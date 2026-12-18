// Fills an EMPTY database with made-up demo data so you can try the app.
// Usage: npm run seed-demo        (sign in as "demo-admin" / "demo-password")
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import postgres from "postgres";

const here = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile?.(path.join(here, "..", ".env"));
} catch {}

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = postgres(url, { max: 1, onnotice: () => {} });

const [{ n }] = await sql`SELECT count(*)::int AS n FROM users`;
if (n > 0) {
  console.error("✖ The database already has accounts. Demo data is only added to an empty database.");
  await sql.end();
  process.exit(1);
}

const day = (offset) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
const hash = await bcrypt.hash("demo-password", 12);

await sql.begin(async (tx) => {
  const users = await tx`
    INSERT INTO users (username, display_name, email, password_hash, role, status) VALUES
      ('demo-admin', 'Alex Rivera', 'alex@example.edu', ${hash}, 'admin', 'active'),
      ('sam', 'Sam Okafor', 'sam@example.edu', ${hash}, 'member', 'active'),
      ('lee', 'Lee Tanaka', 'lee@example.edu', ${hash}, 'member', 'active'),
      ('new-student', 'Jordan Blake', 'jordan@example.edu', ${hash}, 'member', 'pending')
    RETURNING id`;
  const [alex, sam, lee] = users.map((u) => u.id);
  const lines = await tx`
    INSERT INTO fish_lines (name, description, color) VALUES
      ('AB', 'Wild type', '#0891b2'),
      ('Casper', 'roy;nacre double mutant', '#7c3aed'),
      ('Tg(mpeg1:EGFP)', 'Macrophage reporter', '#16a34a')
    RETURNING id`;
  const tanks = [
    // line, label, stage, birth offset (days), breeding offsets [[days, outcome]]
    [0, "1", "adult", -340, [[-62, "yes"], [-31, "yes"], [-3, "few"]]],
    [0, "2", "adult", -340, [[-61, "no"], [-36, "few"]]],
    [0, "3", "adult", -520, [[-40, "yes"]]],
    [0, "Fry from 1", "fry", -85, []],
    [1, "1", "adult", -200, [[-29, "yes"]]],
    [1, "2", "adult", -200, [[-10, "no"]]],
    [2, "1", "adult", -420, [[-50, "few"], [-20, "yes"]]],
    [2, "big", "adult", -150, []],
  ];
  const ids = [];
  for (const [line, label, stage, born, events] of tanks) {
    const [t] = await tx`
      INSERT INTO tanks (line_id, label, stage, birth_date, created_by)
      VALUES (${lines[line].id}, ${label}, ${stage}, ${day(born)}, ${alex}) RETURNING id`;
    ids.push(t.id);
    for (const [i, [offset, outcome]] of events.entries()) {
      await tx`
        INSERT INTO breeding_events (tank_id, user_id, bred_on, outcome)
        VALUES (${t.id}, ${[alex, sam, lee][i % 3]}, ${day(offset)}, ${outcome})`;
    }
  }
  await tx`UPDATE tanks SET parent_tank_id = ${ids[0]} WHERE id = ${ids[3]}`;
  const [post] = await tx`
    INSERT INTO chat_messages (user_id, body) VALUES (${sam}, 'Setting up AB crosses tomorrow at 9am. Does anyone need embryos?') RETURNING id`;
  await tx`INSERT INTO chat_messages (user_id, parent_id, body) VALUES (${lee}, ${post.id}, 'Yes please! About 40 for injections.')`;
  await tx`INSERT INTO direct_messages (sender_id, recipient_id, body) VALUES (${lee}, ${alex}, 'Can I take two Casper adults for imaging next week?')`;
  await tx`
    INSERT INTO observations (user_id, category, severity, body) VALUES
      (${sam}, 'hose_cleanliness', 'normal', 'Rack B water-flow hoses have algae build-up.'),
      (${lee}, 'equipment', 'urgent', 'The heater on the quarantine rack is not turning on.')`;
});
await sql.end();
console.log('✔ Demo data added. Sign in as "demo-admin" with password "demo-password".');
