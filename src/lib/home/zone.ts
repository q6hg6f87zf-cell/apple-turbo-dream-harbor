/**
 * Brent's clock. Alberta stopped changing its clocks on 1 November 2026 and stays six hours behind UTC all year. Not every
 * machine has heard, so from that night on it's said outright instead of looked up. (The sign on Etc zones is backwards.)
 */
const STAYED = Date.UTC(2026, 10, 1, 8);
export const homeZone = (now: number = Date.now()) => (now >= STAYED ? "Etc/GMT+6" : "America/Edmonton");
/** The day it is where Brent is, as "2027-04-10". */
export const homeDay = (now: number = Date.now()) => new Intl.DateTimeFormat("en-CA", { timeZone: homeZone(now), year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
