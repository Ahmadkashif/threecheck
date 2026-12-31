import { decide } from "@/product/homes";
import { NewDecision } from "@/product/types";
import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => ({ decision: decide(ws, params.id, await body(NewDecision)) }));
