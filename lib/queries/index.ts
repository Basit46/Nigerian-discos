import { Disco } from "@/types";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import axios from "axios";
import type {
  EntityKind,
  HistoryRange,
  HistoryResponse,
  HistorySeriesResponse,
  LatestReading,
} from "@/lib/history-shared";

const LIVE_REFETCH_MS = 5 * 60 * 1000;

export const splitDiscos = (rows: Disco[]) => ({
  discos: rows.filter((d) => d.disco),
  summary: rows.find((d) => !d.disco),
});

export const useGetDiscos = () => {
  return useQuery<Disco[]>({
    queryKey: ["discos"],
    queryFn: async () => {
      const res = await axios.get<Disco[]>("/api");
      return res.data;
    },
    refetchInterval: LIVE_REFETCH_MS,
  });
};

export const useGetDisco = (discoId: string) => {
  return useQuery<Disco[], Error, Disco | undefined>({
    queryKey: ["discos"],
    queryFn: async () => {
      const res = await axios.get<Disco[]>("/api");
      return res.data;
    },
    select: (rows) =>
      rows.find((d) => d.discoName.toLowerCase() === discoId.toLowerCase()),
    refetchInterval: LIVE_REFETCH_MS,
  });
};

export const useHistory = (
  kind: EntityKind,
  name: string,
  range: HistoryRange,
) => {
  return useQuery<HistoryResponse>({
    queryKey: ["history", kind, name.toLowerCase(), range],
    queryFn: async () => {
      const res = await axios.get<HistoryResponse>(
        `/api/history/${kind}/${encodeURIComponent(name)}`,
        { params: { range } },
      );
      return res.data;
    },
    enabled: name.length > 0,
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_REFETCH_MS,
  });
};

export const useHistorySeries = (kind: EntityKind, range: HistoryRange) => {
  return useQuery<HistorySeriesResponse>({
    queryKey: ["history", kind, "all", range],
    queryFn: async () => {
      const res = await axios.get<HistorySeriesResponse>(
        `/api/history/${kind}`,
        { params: { range } },
      );
      return res.data;
    },
    refetchInterval: LIVE_REFETCH_MS,
  });
};

export const useLatest = (kind: EntityKind) => {
  return useQuery<{ kind: EntityKind; readings: LatestReading[] }>({
    queryKey: ["latest", kind],
    queryFn: async () => {
      const res = await axios.get(`/api/latest/${kind}`);
      return res.data;
    },
    refetchInterval: LIVE_REFETCH_MS,
  });
};
