import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type {
  GeoJSONSource,
  MapLayerMouseEvent,
  ExpressionSpecification,
} from "maplibre-gl";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { formatMw, parseMw, shortDiscoName } from "@/lib/format";
import type { Disco } from "@/types";
import { moveTo, type Target } from "./camera";
import {
  firstSymbolLayer,
  isRemoved,
  useGridMap,
  useLatestRef,
} from "./context";
import { boundsOf } from "./geometry";
import { HATCH_IMAGE } from "./hatch";
import {
  NO_SUPPLY_COLOR,
  fade,
  loadColor,
  loadStrength,
  type Shading,
} from "./scale";
import { createTooltip } from "./tooltip";

type CoverageProps = {
  disco: string;
  states: string[];
  approximate: boolean;
};

type Coverage = FeatureCollection<Geometry, CoverageProps>;

type Area = { mw: number; color: string };

const SOURCE = "disco-coverage";
const FILL = "disco-coverage-fill";
const HATCH = "disco-coverage-hatch";
const EXTRUSION = "disco-coverage-extrusion";
const OUTLINE = "disco-coverage-outline";
const INTERACTIVE = [FILL, HATCH, EXTRUSION];

const METERS_PER_MW = 160;

const emphasised: ExpressionSpecification = [
  "any",
  ["get", "selected"],
  ["boolean", ["feature-state", "hover"], false],
];

const useCoverage = () =>
  useQuery<Coverage>({
    queryKey: ["geo", "disco-coverage"],
    queryFn: async () => {
      const res = await fetch("/geo/disco-coverage.json");
      if (!res.ok) throw new Error(`Coverage request failed: ${res.status}`);
      return res.json();
    },
    staleTime: Infinity,
  });

const tooltipHtml = (
  { disco, states, approximate }: CoverageProps,
  area?: Area,
) =>
  `<div class="font-mono text-[11px] text-black"><strong>${shortDiscoName(disco)} DisCo</strong><br/>${
    area ? `${formatMw(area.mw)} MW` : "No reading"
  }<br/><span style="color:#6b7280">${states.join(", ")}${
    approximate ? "<br/>Edges approximate" : ""
  }</span></div>`;

const DiscoCoverage = ({
  discos,
  selected,
  shading,
}: {
  discos: Disco[];
  selected: string | null;
  shading: Shading;
}) => {
  const { map, tilted } = useGridMap();
  const router = useRouter();
  const { data: coverage } = useCoverage();

  const areas = useMemo(
    () =>
      new Map<string, Area>(
        discos.map((d) => [
          d.discoName,
          { mw: parseMw(d.load), color: d.color ?? NO_SUPPLY_COLOR },
        ]),
      ),
    [discos],
  );

  const peak = useMemo(
    () => Math.max(0, ...[...areas.values()].map((a) => a.mw)),
    [areas],
  );

  const selectedKey = selected?.toLowerCase() ?? null;

  const painted = useMemo<FeatureCollection | null>(() => {
    if (!coverage) return null;

    const paint = (area?: Area) => {
      if (!area) return { color: NO_SUPPLY_COLOR, opacity: 0.62 };
      if (area.mw <= 0) return { color: NO_SUPPLY_COLOR, opacity: 1 };
      return shading === "disco"
        ? { color: area.color, opacity: loadStrength(area.mw, peak) }
        : { color: loadColor(area.mw), opacity: 0.62 };
    };

    return {
      type: "FeatureCollection",
      features: coverage.features.map((feature) => {
        const { disco } = feature.properties;
        const area = areas.get(disco);
        const isSelected = disco.toLowerCase() === selectedKey;
        const dimmed = selectedKey !== null && !isSelected;
        const { color, opacity } = paint(area);

        return {
          type: "Feature",
          geometry: feature.geometry,
          properties: {
            disco,
            color,
            opacity: dimmed ? opacity * 0.4 : opacity,
            hatchOpacity: dimmed ? 0.4 : 1,
            extrusionColor: dimmed ? fade(color, 0.6) : color,
            height: area ? area.mw * METERS_PER_MW : 0,
            noSupply: area?.mw === 0,
            selected: isSelected,
          },
        } satisfies Feature;
      }),
    };
  }, [coverage, areas, peak, shading, selectedKey]);

  const target = useMemo<Target>(() => {
    const feature = coverage?.features.find(
      (f) => f.properties.disco.toLowerCase() === selectedKey,
    );
    return feature
      ? { kind: "bounds", bounds: boundsOf(feature.geometry) }
      : null;
  }, [coverage, selectedKey]);

  const lookup = useLatestRef({ coverage, areas, router });

  useEffect(() => {
    const before = firstSymbolLayer(map);

    map.addSource(SOURCE, {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
      promoteId: "disco",
    });
    map.addLayer(
      {
        id: FILL,
        type: "fill",
        source: SOURCE,
        filter: ["!", ["get", "noSupply"]],
        paint: {
          "fill-color": ["get", "color"],
          "fill-opacity": ["get", "opacity"],
        },
      },
      before,
    );
    map.addLayer(
      {
        id: HATCH,
        type: "fill",
        source: SOURCE,
        filter: ["get", "noSupply"],
        paint: {
          "fill-pattern": HATCH_IMAGE,
          "fill-opacity": ["get", "hatchOpacity"],
        },
      },
      before,
    );
    map.addLayer(
      {
        id: EXTRUSION,
        type: "fill-extrusion",
        source: SOURCE,
        filter: ["!", ["get", "noSupply"]],
        layout: { visibility: "none" },
        paint: {
          "fill-extrusion-color": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            ["get", "color"],
            ["get", "extrusionColor"],
          ],
          "fill-extrusion-height": ["get", "height"],
          "fill-extrusion-opacity": 0.88,
        },
      },
      before,
    );
    map.addLayer(
      {
        id: OUTLINE,
        type: "line",
        source: SOURCE,
        paint: {
          "line-color": ["case", emphasised, "#000000", "#ffffff"],
          "line-width": ["case", emphasised, 2.5, 1],
          "line-dasharray": [
            "case",
            ["get", "noSupply"],
            ["literal", [2, 2]],
            ["literal", [1, 0]],
          ],
        },
      },
      before,
    );

    const tooltip = createTooltip(map);
    let hovered: string | null = null;

    const setHover = (disco: string | null) => {
      if (hovered === disco) return;
      if (hovered)
        map.setFeatureState({ source: SOURCE, id: hovered }, { hover: false });
      if (disco)
        map.setFeatureState({ source: SOURCE, id: disco }, { hover: true });
      hovered = disco;
    };

    const onMove = (event: MapLayerMouseEvent) => {
      const disco = event.features?.[0]?.properties.disco as string | undefined;
      const props = lookup.current.coverage?.features.find(
        (f) => f.properties.disco === disco,
      )?.properties;
      if (!disco || !props) return;
      setHover(disco);
      map.getCanvas().style.cursor = "pointer";
      tooltip.show(
        event.lngLat,
        tooltipHtml(props, lookup.current.areas.get(disco)),
      );
    };

    const onLeave = () => {
      setHover(null);
      map.getCanvas().style.cursor = "";
      tooltip.hide();
    };

    const onClick = (event: MapLayerMouseEvent) => {
      const disco = event.features?.[0]?.properties.disco as string | undefined;
      if (disco) lookup.current.router.push(`/${encodeURIComponent(disco)}`);
    };

    for (const layer of INTERACTIVE) {
      map.on("mousemove", layer, onMove);
      map.on("mouseleave", layer, onLeave);
      map.on("click", layer, onClick);
    }

    return () => {
      for (const layer of INTERACTIVE) {
        map.off("mousemove", layer, onMove);
        map.off("mouseleave", layer, onLeave);
        map.off("click", layer, onClick);
      }
      tooltip.hide();
      if (isRemoved(map)) return;
      map.getCanvas().style.cursor = "";
      [OUTLINE, EXTRUSION, HATCH, FILL].forEach((id) => map.removeLayer(id));
      map.removeSource(SOURCE);
    };
  }, [map, lookup]);

  useEffect(() => {
    if (painted) map.getSource<GeoJSONSource>(SOURCE)?.setData(painted);
  }, [map, painted]);

  useEffect(() => {
    map.setLayoutProperty(FILL, "visibility", tilted ? "none" : "visible");
    map.setLayoutProperty(EXTRUSION, "visibility", tilted ? "visible" : "none");
  }, [map, tilted]);

  useEffect(() => {
    moveTo(map, target, tilted);
  }, [map, target, tilted]);

  return null;
};

export default DiscoCoverage;
