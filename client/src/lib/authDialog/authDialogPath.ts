// The destination for "log in, then take me to <page>" (the interview pages
// use it) is stored in sessionStorage, and anything stored can be tampered
// with - so before it's ever handed to router.push it has to be a plain
// internal path. Rejects absolute URLs, protocol-relative ones ("//evil.com")
// and anything with a backslash or a control character in it, so a crafted
// value can't send someone to another site right after they sign in.
export const isSafeInternalPath = (path: unknown): path is string =>
  typeof path === "string" &&
  path.startsWith("/") &&
  !path.startsWith("//") &&
  !path.includes("\\") &&
  !/[\u0000-\u001f\u007f]/.test(path);
