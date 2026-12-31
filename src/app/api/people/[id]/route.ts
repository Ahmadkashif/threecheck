import { changePerson, removePerson, sheetOf } from "@/product/homes";
import { ChangePerson } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws, params }) => sheetOf(ws, params.id));
export const PATCH = api(async ({ ws, params, body }) => ({ person: changePerson(ws, params.id, await body(ChangePerson)) }));
export const DELETE = api(({ ws, params }) => removePerson(ws, params.id), { owner: true });
