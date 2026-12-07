/** The maturity ladder's tabs: one level's capabilities at a time, all views stacked in one box from the build. */
import { switchViews } from "./_tabs";

export default function ladder(el: HTMLElement) {
  switchViews(el);
}
