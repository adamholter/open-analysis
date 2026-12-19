"use client";
import { Radar } from "./Radar";

export function ModelRadar({ axes, id, name, labId, values, median }: {
  axes: { id: string; name: string }[];
  id: string;
  name: string;
  labId: string;
  values: Record<string, number>;
  median?: Record<string, number>;
}) {
  const series = [
    ...(median && Object.keys(median).length >= 3 ? [{ key: "median", name: "Field median", labId: "other", values: median, dashed: true, neutral: true }] : []),
    { key: id, name, labId, values },
  ];
  return <Radar axes={axes} series={series} size={310} />;
}
