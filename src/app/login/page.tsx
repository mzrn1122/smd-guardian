import { redirect } from "next/navigation";

// The login UI now lives at "/" (src/app/page.tsx). This route only exists
// to keep old "/login" links/bookmarks working — it sends them home.
export default function LoginRedirect() {
  redirect("/");
}
