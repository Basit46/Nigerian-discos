"use client";

import React, { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Analytics } from "@vercel/analytics/next";
import GridMap, { type MapFocus } from "./map";
import { splitDiscos, useGetDiscos, useLatest } from "@/lib/queries";
import { describeGenco, findStation } from "@/lib/gencos";

const RootLayoutContent = ({ children }: { children: React.ReactNode }) => {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <Analytics />
      <Content>{children}</Content>
    </QueryClientProvider>
  );
};

export default RootLayoutContent;

const segmentAfter = (pathname: string, prefix: string) =>
  decodeURIComponent(pathname.slice(prefix.length).split("/")[0] ?? "");

const DiscoLayer = ({ pathname }: { pathname: string }) => {
  const { data = [] } = useGetDiscos();
  const discos = useMemo(() => splitDiscos(data).discos, [data]);

  const focus = useMemo<MapFocus>(() => {
    const name = segmentAfter(pathname, "/").toLowerCase();
    const disco = name
      ? discos.find((d) => d.discoName.toLowerCase() === name)
      : undefined;
    return disco ? { center: disco.coordinates, zoom: 7 } : null;
  }, [discos, pathname]);

  return <GridMap mode="disco" discos={discos} focus={focus} />;
};

const GencoLayer = ({ pathname }: { pathname: string }) => {
  const { data } = useLatest("genco");

  const gencos = useMemo(
    () =>
      (data?.readings ?? []).map((r) => ({
        ...describeGenco(r.name),
        mw: r.loadMw,
      })),
    [data],
  );

  const focus = useMemo<MapFocus>(() => {
    const station = findStation(segmentAfter(pathname, "/gencos/"));
    return pathname.startsWith("/gencos/") && station
      ? { center: station.coordinates, zoom: 10 }
      : null;
  }, [pathname]);

  return <GridMap mode="genco" gencos={gencos} focus={focus} />;
};

const Content = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  const isGencos = pathname.startsWith("/gencos");

  return (
    <div className="relative flex flex-col lg:h-dvh">
      <div className="relative z-10 flex p-4 md:p-5 lg:h-dvh lg:pointer-events-none">
        {children}
      </div>

      <div className="isolate z-0 h-[70vh] px-4 pb-4 md:px-5 md:pb-5 lg:fixed lg:inset-0 lg:h-auto lg:p-0">
        {isGencos ? (
          <GencoLayer pathname={pathname} />
        ) : (
          <DiscoLayer pathname={pathname} />
        )}
      </div>
    </div>
  );
};
