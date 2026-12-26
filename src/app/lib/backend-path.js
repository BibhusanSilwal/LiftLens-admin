// Joins path parts from the browser into a backend path. encodeURIComponent leaves "." and ".."
// alone and fetch() then resolves them, so "/api/v1/../users" would leave the prefix a route is
// meant to stay under. Those (and empty parts) are refused.
export function safePath(parts) {
  const list = [].concat(parts ?? []).map(String);
  if (list.length === 0 || list.some((part) => /^\.{0,2}$/.test(part) || /[\\/]/.test(part))) return null;
  return list.map(encodeURIComponent).join('/');
}

export const badPath = () => Response.json({ code: 'not_found', message: 'Not found.' }, { status: 404 });
