import { addLists } from "@/product/homes";
import { Lists } from "@/product/types";
import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => addLists(ws, params.id, await body(Lists)));
