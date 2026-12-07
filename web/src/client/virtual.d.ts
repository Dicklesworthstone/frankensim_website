declare module "virtual:figures" {
  /** Every module in src/figures/, by name: each default-exports the function that starts its figure. */
  export const figures: Record<string, () => Promise<{ default: (el: HTMLElement) => void | Promise<void> }>>;
}
