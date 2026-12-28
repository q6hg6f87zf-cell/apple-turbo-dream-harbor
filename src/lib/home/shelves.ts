/** Whose story it is. The Stories app sorts by these. */
export const SHELVES = ["tyrone", "georgie", "squad"] as const;
export type Shelf = (typeof SHELVES)[number];
export const SHELF_NAME: Record<Shelf, string> = { tyrone: "Tyrone", georgie: "Georgie", squad: "The squad" };
