// Every page's script: the header turns solid once the page has moved, and the menu closes on a choice or Escape.
// No script runs while the page scrolls: an IntersectionObserver reports when a marker over the first 24 px leaves
// the window, and the reading bar follows the scroll in CSS where the browser supports scroll timelines.
document.body.classList.toggle("scrolled", scrollY > 24);
const mark = document.createElement("span");
mark.className = "scroll-mark";
mark.setAttribute("aria-hidden", "true");
document.body.append(mark);
// One call may carry several crossings of the marker, oldest first; the last is where the page is now.
new IntersectionObserver((entries) => document.body.classList.toggle("scrolled", !entries[entries.length - 1].isIntersecting)).observe(mark);

const menu = document.querySelector(".menu");
if (menu) {
  addEventListener("click", (event) => {
    if (menu.open && (!menu.contains(event.target) || event.target.closest("a"))) menu.open = false;
  });
  addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !menu.open) return;
    menu.open = false;
    menu.querySelector("summary").focus();
  });
}
