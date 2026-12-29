import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { useEffect } from "react";
import { AuthProvider } from "@/lib/auth/provider";
import appCss from "../styles.css?url";

const APP_NAME = "Moon Squad";

/** Whether somebody's getting about with a keyboard. The outline round whatever's picked is for them; on a phone it's just a green box round the X. */
function useKeys() {
  useEffect(() => {
    const el = document.documentElement, off = new AbortController(), key = (e: KeyboardEvent) => { if (e.key === "Tab" || e.key.startsWith("Arrow")) el.dataset.keys = ""; };
    addEventListener("keydown", key, { capture: true, signal: off.signal });
    addEventListener("pointerdown", () => { delete el.dataset.keys; }, { capture: true, passive: true, signal: off.signal });
    return () => off.abort();
  }, []);
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: APP_NAME },
      { name: "apple-mobile-web-app-title", content: APP_NAME },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "theme-color", content: "#0a1636" },
      { name: "description", content: "Good people and one very odd robot. The home of Brent's Moon Squad." },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preload", as: "font", type: "font/woff", href: "/fonts/boldonse.woff", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
    ],
  }),
  component: function Root() {
    useKeys();
    return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
    );
  },
});
