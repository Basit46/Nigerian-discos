import type { IControl } from "maplibre-gl";

export class TiltControl implements IControl {
  private readonly container = document.createElement("div");
  private readonly button = document.createElement("button");

  constructor(onToggle: () => void) {
    this.container.className = "maplibregl-ctrl maplibregl-ctrl-group";
    this.button.type = "button";
    this.button.className = "font-mono text-[11px] font-semibold text-black";
    this.button.addEventListener("click", onToggle);
    this.container.append(this.button);
    this.setTilted(false);
  }

  onAdd() {
    return this.container;
  }

  onRemove() {
    this.container.remove();
  }

  setTilted(tilted: boolean) {
    this.button.textContent = tilted ? "2D" : "3D";
    this.button.title = tilted ? "Switch to flat map" : "Switch to 3D map";
    this.button.setAttribute("aria-pressed", String(tilted));
  }
}
