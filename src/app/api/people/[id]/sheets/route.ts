import { z } from "zod";
import { sign } from "@/product/homes";
import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => ({ sheet: sign(ws, params.id, (await body(z.object({ print: z.string().max(100) }))).print) }));
