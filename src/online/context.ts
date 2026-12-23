import type { TableView } from "@allin/shared/online/protocol";
import { createContext, useContext } from "react";
import type { Session } from "../session/session";
import type { OnlineTable } from "./OnlineTable";

// Set round a game's screen when it's being played at an online table.
export interface Online {
  table: TableView;
  link: OnlineTable;
  session: Session<unknown, unknown, unknown>;
  lost: boolean; // reconnecting
  said: { seat: number; what: number; k: number } | null;
}
export const OnlineContext = createContext<Online | null>(null);
export const useOnline = (): Online | null => useContext(OnlineContext);
