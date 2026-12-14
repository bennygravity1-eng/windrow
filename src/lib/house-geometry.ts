import type { Opening, Wall } from "@/lib/scene";

export function wallLength(wall: Wall): number {
  return Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
}

export function wallAngle(wall: Wall): number {
  return Math.atan2(wall.end[1] - wall.start[1], wall.end[0] - wall.start[0]);
}

export function openingIntervals(wall: Wall, openings: Opening[]): Array<[number, number]> {
  const length = wallLength(wall);
  const relevant = openings
    .filter((opening) => opening.hostWallId === wall.id)
    .map((opening) => ({
      start: Math.max(0, opening.positionAlongWallMm - opening.widthMm / 2),
      end: Math.min(length, opening.positionAlongWallMm + opening.widthMm / 2),
    }))
    .sort((a, b) => a.start - b.start);

  const intervals: Array<[number, number]> = [];
  let cursor = 0;
  for (const opening of relevant) {
    if (opening.start > cursor) intervals.push([cursor, opening.start]);
    cursor = Math.max(cursor, opening.end);
  }
  if (cursor < length) intervals.push([cursor, length]);
  return intervals.filter(([start, end]) => end - start > 1);
}
