import { withUser } from "@/lib/api";
import { bellFor } from "@/lib/services/alerts";

export async function GET() {
  return withUser((user) => bellFor(user));
}
