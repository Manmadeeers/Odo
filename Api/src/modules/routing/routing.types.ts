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

export interface DestinationMatch {
  label: string;
  context: string;
  point: RouteLocation;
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

export type RouteProfile = 'fastest' | 'bike' | 'hybrid';

export interface RouteAlternative extends RoutePreview {
  profile: RouteProfile;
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
  status: 'planned' | 'completed';
  completedAt: Date | null;
  isShared: boolean;
  sharedAt: Date | null;
}

export interface SavedRouteDetail extends SavedRouteSummary {
  encodedPolylines: string[];
}

export interface SocialRouteSummary {
  id: string;
  name: string;
  distanceMeters: number;
  durationSeconds: number;
  waypointCount: number;
  encodedPolylines: string[];
  sharedAt: Date;
  authorName: string;
  isOwn: boolean;
}
