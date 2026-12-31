import { changeEntry } from "@/product/homes";
import { ChangeEntry } from "@/product/types";
import { api } from "@/server/api";
export const PATCH = api(async ({ ws, params, body }) => ({ entry: changeEntry(ws, params.id, await body(ChangeEntry)) }));
