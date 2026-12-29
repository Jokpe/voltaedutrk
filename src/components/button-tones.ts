export type ButtonTone = "grape" | "sunshine" | "bubblegum" | "mint" | "sky" | "ink" | "white";

export const buttonTones: Record<ButtonTone, string> = {
  grape: "bg-grape text-white hover:bg-grape/90",
  sunshine: "bg-sunshine text-ink hover:bg-sunshine/85",
  bubblegum: "bg-bubblegum text-white hover:bg-bubblegum/90",
  mint: "bg-mint text-white hover:bg-mint/90",
  sky: "bg-sky text-ink hover:bg-sky/85",
  ink: "bg-ink text-white hover:bg-ink/90",
  white: "bg-white text-ink hover:bg-cream",
};
