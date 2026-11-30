"use client";

import dynamic from "next/dynamic";

const GridMap = dynamic(() => import("./GridMap"), {
  ssr: false,
  loading: () => <div className="size-full bg-neutral-200" />,
});

export type { MapFocus, MappedGenco } from "./GridMap";
export default GridMap;
