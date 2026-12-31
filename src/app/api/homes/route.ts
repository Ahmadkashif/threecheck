import { addHome, listHomes } from "@/product/homes";
import { NewHome } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ homes: listHomes(ws) }));
export const POST = api(async ({ ws, body }) => ({ home: addHome(ws, await body(NewHome)) }));
