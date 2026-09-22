import { redirect } from "next/navigation";

import { EVE_MESSAGE_PATH } from "@/lib/eve";

export default function EveAccountRedirectPage() {
  redirect(EVE_MESSAGE_PATH);
}
