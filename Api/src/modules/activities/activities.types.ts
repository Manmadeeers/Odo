export interface TrackedPoint {
  lat: number;
  lon: number;
  recordedAt: string;
  accuracyMeters: number;
  altitudeMeters: number | null;
  speedMetersPerSecond: number | null;
}

export interface ActivitySummary {
  id: string;
  clientId: string;
  plannedRouteId: string | null;
  plannedRouteName: string | null;
  startedAt: Date;
  finishedAt: Date;
  durationSeconds: number;
  distanceMeters: number;
  pointCount: number;
  createdAt: Date;
  status: 'completed';
  mode: 'ride' | 'territory';
  territoryCaptured: boolean;
}
