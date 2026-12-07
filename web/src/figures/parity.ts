/**
 * Native against WebAssembly: the tabs switch between the oscillator's and the drum's checks. Both views are in the
 * page from the build, stacked in one box, so a switch changes nothing but which one is seen.
 *
 * Package F3 adds the live check here: running forced_oscillator.fsim in this tab and filling the cells marked
 * `data-live` with the bits it computes, in the same boxes.
 */
import { switchViews } from "./_tabs";

export default function parity(el: HTMLElement) {
  switchViews(el);
}
