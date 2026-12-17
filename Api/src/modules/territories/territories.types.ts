export interface TerritorySummary {
  id: string;
  ownerName: string;
  isOwn: boolean;
  color: string;
  coordinates: number[][];
  areaSquareMeters: number;
  capturedAt: Date;
}

export interface TerritoryMap {
  myColor: string;
  myAreaSquareMeters: number;
  territories: TerritorySummary[];
}
