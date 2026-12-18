export interface TerritorySummary {
  id: string;
  ownerName: string;
  isOwn: boolean;
  color: string;
  coordinates: number[][];
  areaSquareMeters: number;
  capturedAt: Date;
}

export interface TerritoryLeaderboardEntry {
  rank: number;
  ownerName: string;
  isOwn: boolean;
  color: string;
  zonesCaptured: number;
  areaSquareMeters: number;
}

export interface TerritoryMap {
  myColor: string;
  myAreaSquareMeters: number;
  territories: TerritorySummary[];
  leaderboard: TerritoryLeaderboardEntry[];
}
