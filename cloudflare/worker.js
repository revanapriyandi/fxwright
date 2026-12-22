// Cloudflare attaches its builds to a Worker. This one only leads visitors to the project.
export default {
  fetch: () => Response.redirect('https://github.com/revanapriyandi/fxwright', 302),
};
