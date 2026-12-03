import backPageUrl from "./assets/daily-chronicle-back.webp?url";
import { printFinalEdition } from "./finalEdition";
import { printAboutPage } from "./aboutPagePrint";

export const portfolio = document.querySelector<HTMLElement>("#portfolio")!;
const sheet = document.querySelector<HTMLButtonElement>("#newspaper-sheet")!;
const startNewspaper = document.querySelector<HTMLButtonElement>("#start-newspaper")!;
const beginJourney = document.querySelector<HTMLButtonElement>("#begin-journey")!;
export const newspaper = sheet.querySelector<HTMLImageElement>(".newspaper-front")!;
// The reverse artwork still appears on the folded paper in the scene.
export const reversePage = new Image();
const about = document.querySelector<HTMLButtonElement>("#about-button")!;
const dialog = document.querySelector<HTMLDialogElement>("#about-page")!;
let craneView: Promise<() => void> | undefined;
let drawCranes: (() => void) | undefined;
export async function showAbout(restoring = false) {
  if (!dialog.open) {
    dialog.classList.toggle("about-restoring", restoring);
    dialog.showModal();
  }
  try {
    craneView ??= import("./aboutCranes").then(module => module.createAboutCranes(dialog));
    drawCranes = await craneView;
    if (dialog.open) drawCranes();
  } catch (error) {
    craneView = undefined;
    console.warn("The hanging crane model could not be loaded.", error);
  }
}
about.addEventListener("click", () => { void showAbout(); });
dialog.addEventListener("cancel", event => {
  if (dialog.getAttribute("aria-busy") === "true") event.preventDefault();
});
void showAbout();
const finalEdition = sheet.querySelector<HTMLCanvasElement>(".newspaper-final")!;
reversePage.src = backPageUrl;
export function revealFinalEdition(frame: HTMLCanvasElement, completedAt: Date) {
  const { utc, cover } = printFinalEdition(finalEdition, frame, completedAt);
  sheet.setAttribute("aria-label", "Fold the newspaper. Final edition: Still Building, by Niklas. "
    + "Cover photograph taken at " + utc + ".");
  newspaper.hidden = true;
  finalEdition.hidden = false;
  return { canvas: finalEdition, cover };
}

export function resetNewspaper() {
  sheet.disabled = false;
  startNewspaper.hidden = startNewspaper.disabled = false;
  beginJourney.hidden = beginJourney.disabled = false;
  about.hidden = about.disabled = false;
  sheet.focus({ preventScroll: true });
}

export async function zoomOutFromCover(cover: ReturnType<typeof revealFinalEdition>["cover"]) {
  sheet.disabled = true;
  startNewspaper.hidden = startNewspaper.disabled = true;
  beginJourney.hidden = beginJourney.disabled = true;
  about.hidden = true;
  const page = sheet.getBoundingClientRect();
  const view = portfolio.getBoundingClientRect();
  const units = page.width / finalEdition.width;
  const scale = Math.max(view.width / (cover.width * units), view.height / (cover.height * units));
  const x = (finalEdition.width / 2 - cover.x - cover.width / 2) * units * scale;
  const y = (finalEdition.height / 2 - cover.y - cover.height / 2) * units * scale;
  portfolio.classList.add("revealing-edition");
  try {
    await sheet.animate([
      { transform: "translate(" + x + "px," + y + "px) scale(" + scale + ")" },
      { transform: "none" },
    ], { duration: 2700, easing: "cubic-bezier(.45,.15,.15,1)" }).finished.catch(() => {});
  } finally {
    portfolio.classList.remove("revealing-edition");
    resetNewspaper();
  }
}

export function captureAboutPage() {
  for (const animation of dialog.getAnimations({ subtree: true })) {
    if (animation instanceof CSSAnimation) animation.finish();
  }
  return printAboutPage(dialog, drawCranes);
}

export function finishAboutFold() {
  dialog.close();
  dialog.inert = false;
  dialog.removeAttribute("aria-busy");
}

export type PortfolioEntry = { source: "about" } | { source: "newspaper" };

export function waitForPortfolioClick(onActivate: () => void) {
  return new Promise<PortfolioEntry>((resolve) => {
    function finish(entry: PortfolioEntry) {
      portfolio.removeEventListener("click", activate);
      beginJourney.removeEventListener("click", activateAbout);
      sheet.disabled = startNewspaper.disabled = beginJourney.disabled = about.disabled = true;
      onActivate();
      resolve(entry);
    }
    function activate(event: MouseEvent) {
      const control = event.target instanceof Element ? event.target.closest("button, a") : null;
      if (control && control !== sheet && control !== startNewspaper) return;
      finish({ source: "newspaper" });
    }
    function activateAbout() {
      if (!dialog.open) return;
      dialog.setAttribute("aria-busy", "true");
      dialog.inert = true;
      finish({ source: "about" });
    }
    portfolio.addEventListener("click", activate);
    beginJourney.addEventListener("click", activateAbout);
  });
}
