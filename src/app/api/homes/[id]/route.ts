import { changeHome, getHome, listPeople, removeHome } from "@/product/homes";
import { NewHome } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws, params }) => ({ home: getHome(ws, params.id), people: listPeople(ws, params.id) }));
export const PATCH = api(async ({ ws, params, body }) => ({ home: changeHome(ws, params.id, await body(NewHome)) }));
export const DELETE = api(({ ws, params }) => removeHome(ws, params.id), { owner: true });
