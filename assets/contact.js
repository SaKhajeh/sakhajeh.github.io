/* Opens a chat on click. The address is put together only then,
   so it does not appear in the page or its links. */
(() => {
  const id = () => [...atob("NzE4MzU3MjExOTg5")].reverse().join("");
  const open = { telegram: () => "https://t.me/+" + id(), whatsapp: () => "https://wa.me/" + id() };
  document.querySelectorAll("[data-chat]").forEach(b =>
    b.addEventListener("click", () => window.open(open[b.dataset.chat](), "_blank", "noopener")));
})();
