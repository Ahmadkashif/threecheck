import type { ReactNode } from "react";
import { Brand } from "@/client/brand";
export default function Layout({ children }: { children: ReactNode }) { return <div className="door"><a href="/" aria-label="Threecheck home"><Brand /></a>{children}</div>; }
