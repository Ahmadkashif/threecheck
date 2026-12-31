import { addPerson } from "@/product/homes";
import { NewPerson } from "@/product/types";
import { api } from "@/server/api";
export const POST = api(async ({ ws, body }) => ({ person: addPerson(ws, await body(NewPerson)) }));
