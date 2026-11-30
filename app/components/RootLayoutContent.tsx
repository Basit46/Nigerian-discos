"use client";

import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo } from "react";
import MapView from "./MapView";
import { splitDiscos, useGetDiscos } from "@/lib/queries";
import { Analytics } from "@vercel/analytics/next";

const RootLayoutContent = ({ children }: { children: React.ReactNode }) => {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <Analytics />
      <Content children={children} />
    </QueryClientProvider>
  );
};

export default RootLayoutContent;

const Content = ({ children }: { children: React.ReactNode }) => {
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

  return (
    <div className="h-fit lg:h-dvh w-full p-4 md:p-5 flex flex-col lg:flex-row gap-3">
      {children}

      <div className="scrollbar-hide flex-1 overflow-auto ">
        <MapView data={discos} zones={zones as any} />
      </div>
    </div>
  );
};
