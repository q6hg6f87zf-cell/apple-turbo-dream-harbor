/** Who to open straight away, when they came to Messages from somebody's lantern or page. */
let straight = "";
export const writeTo = (u: string, go: (p: string) => void) => { straight = u; go("letters"); };
export const takeTo = () => { const u = straight; straight = ""; return u; };
