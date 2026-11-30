import type * as Cesium from "cesium";

declare global {
  interface Window {
    Cesium?: typeof Cesium;
    CESIUM_BASE_URL?: string;
  }
}

export type CesiumModule = typeof Cesium;

const BASE_URL = "/cesium/";

let pending: Promise<CesiumModule> | null = null;

export const loadCesium = () => {
  pending ??= new Promise<CesiumModule>((resolve, reject) => {
    if (window.Cesium) return resolve(window.Cesium);

    window.CESIUM_BASE_URL = BASE_URL;

    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = `${BASE_URL}Widgets/widgets.css`;
    document.head.append(stylesheet);

    const script = document.createElement("script");
    script.src = `${BASE_URL}Cesium.js`;
    script.async = true;
    script.onload = () =>
      window.Cesium
        ? resolve(window.Cesium)
        : reject(new Error("Cesium did not initialise"));
    script.onerror = () => {
      pending = null;
      script.remove();
      reject(new Error("Cesium failed to load"));
    };
    document.head.append(script);
  });
  return pending;
};
