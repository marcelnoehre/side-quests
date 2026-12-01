function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  // Fallback for non-secure contexts (e.g. opening the dev server via a LAN IP).
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export const newProjectId = () => uuid();

/** Short id for sections and steps; unique enough within one project. */
export const newId = () => uuid().replace(/-/g, "").slice(0, 10);
