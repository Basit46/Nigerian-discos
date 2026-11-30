"use client";

import React, { useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Analytics } from "@vercel/analytics/next";
import MapView from "./MapView";
import GencoMap from "./GencoMap";
import { splitDiscos, useGetDiscos, useLatest } from "@/lib/queries";
import { describeGenco } from "@/lib/gencos";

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

const DiscoLayer = () => {
  const { data = [] } = useGetDiscos();
  const { discos } = useMemo(() => splitDiscos(data), [data]);

  const zones = useMemo(() => {
    return discos.flatMap((disco) => {
      return disco?.zones?.map((zone) => ({
        zoneName: zone.zoneName,
        zoneCoordinates: zone.zoneCoordinates,
        discoName: disco.disco,
        color: disco.color,
      }));
    });
  }, [discos]);

  return <MapView data={discos} zones={zones as any} />;
};

const GencoLayer = () => {
  const { data } = useLatest("genco");

  const gencos = useMemo(
    () =>
      (data?.readings ?? []).map((r) => ({
        ...describeGenco(r.name),
        mw: r.loadMw,
      })),
    [data],
  );

  return <GencoMap gencos={gencos} />;
};

const Content = ({ children }: { children: React.ReactNode }) => {
  const isGencos = usePathname().startsWith("/gencos");

  return (
    <div className="h-fit lg:h-dvh w-full p-4 md:p-5 flex flex-col lg:flex-row gap-3">
      {children}

      <div className="scrollbar-hide flex-1 overflow-auto ">
        {isGencos ? <GencoLayer /> : <DiscoLayer />}
      </div>
    </div>
  );
};
