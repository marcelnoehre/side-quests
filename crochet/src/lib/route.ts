import { useSyncExternalStore } from "react";

export type Route =
  | { name: "library" }
  | { name: "follow"; id: string }
  | { name: "new" }
  | { name: "edit"; id: string };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, "").replace(/^\/+/, "").replace(/\/+$/, "");
  const [head, ...rest] = path.split("/");
  const id = rest.length ? decodeURIComponent(rest.join("/")) : "";
  if (head === "p" && id) return { name: "follow", id };
  if (head === "edit" && id) return { name: "edit", id };
  if (head === "new") return { name: "new" };
  return { name: "library" };
}

export function href(route: Route): string {
  switch (route.name) {
    case "library":
      return "#/";
    case "new":
      return "#/new";
    case "follow":
      return `#/p/${encodeURIComponent(route.id)}`;
    case "edit":
      return `#/edit/${encodeURIComponent(route.id)}`;
  }
}

export function navigate(route: Route): void {
  window.location.hash = href(route);
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseHash(hash);
}
