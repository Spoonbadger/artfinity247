import { cookies } from "next/headers";
import { AI_ART_COOKIE } from "./aiUse";

/** The visitor turned on "Show AI art" this session (browse and search include AI-generated pieces). */
export const showAiArt = async () => (await cookies()).get(AI_ART_COOKIE)?.value === "1";
