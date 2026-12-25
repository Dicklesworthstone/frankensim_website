// A Workers route cannot match a query on the bare path without a trailing wildcard.
// Static assets are tried first. Delegate misses, including similarly named pages,
// to the normal site so its redirects and 404 page still apply.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/robot-muscles") {
      url.pathname += "/";
      return Response.redirect(url.href, 307);
    }
    return env.SITE.fetch(request);
  },
};
