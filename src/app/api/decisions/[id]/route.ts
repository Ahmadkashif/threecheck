import { undo } from "@/product/homes";
import { api } from "@/server/api";
export const DELETE = api(({ ws, params }) => undo(ws, params.id));
