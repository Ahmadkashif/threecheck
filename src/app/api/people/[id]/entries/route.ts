import { addEntries } from "@/product/homes";
import { NewEntries } from "@/product/types";
import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => addEntries(ws, params.id, await body(NewEntries)));
