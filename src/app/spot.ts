import { useEffect } from "react";

/** Which part of an app somebody's looking at, so the ? can open the right page of the manual. */
let at = "";
export const spotIn = (app: string) => (at.split(".")[0] === app ? at : app);
export const setSpot = (spot: string) => { at = spot; };
export function useSpot(spot: string) { useEffect(() => { at = spot; return () => { if (at === spot) at = ""; }; }, [spot]); }
