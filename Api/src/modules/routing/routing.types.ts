export interface RouteManeuver {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
  beginShapeIndex: number;
  endShapeIndex: number;
  type: number;
}

export interface RouteLocation {
  lat: number;
  lon: number;
}

export interface RouteLeg {
  distanceMeters: number;
  durationSeconds: number;
  encodedPolyline: string;
  maneuvers: RouteManeuver[];
}

export interface RoutePreview {
  distanceMeters: number;
  durationSeconds: number;
  polylinePrecision: 6;
  legs: RouteLeg[];
}

export interface GpxRouteExport {
  content: string;
  contentType: 'application/gpx+xml; charset=utf-8';
  filename: string;
}

export interface SavedRouteSummary {
  id: string;
  name: string;
  distanceMeters: number;
  durationSeconds: number;
  waypointCount: number;
  createdAt: Date;
  isShared: boolean;
  sharedAt: Date | null;
}

export interface SocialRouteSummary {
  id: string;
  name: string;
  distanceMeters: number;
  durationSeconds: number;
  waypointCount: number;
  sharedAt: Date;
  authorName: string;
  isOwn: boolean;
}
