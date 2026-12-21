// This flag lets the Vercel Chatbot surface take ownership of /space before
// the legacy factory renderer runs. The legacy pages keep their old shell.
if (location.pathname === "/space") {
  window.__JBR_REACT_SPACE__ = true;
  document.documentElement.classList.add("jbr-space-app");
}
