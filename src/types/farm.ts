export interface PlantType {
  id: string;
  name: string;
  width: number;  // in meters
  height: number; // in meters
  color: string;
  icon: string;
}

export interface PlacedPlant {
  id: string;
  type: string;
  x: number; // grid position in meters
  y: number; // grid position in meters
}

export interface FieldConfig {
  width: number;  // in meters
  height: number; // in meters
  shape: 'rectangle' | 'custom';
  customShape: boolean[][]; // Grid of true/false for custom shapes
}

export const DEFAULT_FIELD_CONFIG: FieldConfig = {
  width: 80,
  height: 60,
  shape: 'rectangle',
  customShape: [],
};

export const PLANT_TYPES: Record<string, PlantType> = {
  olive: {
    id: 'olive',
    name: 'Olivier',
    width: 10,
    height: 10,
    color: '#556b2f',
    icon: '🫒',
  },
  apple: {
    id: 'apple',
    name: 'Pommier',
    width: 5,
    height: 5,
    color: '#ff6347',
    icon: '🍎',
  },
  orange: {
    id: 'orange',
    name: 'Oranger',
    width: 6,
    height: 6,
    color: '#ffa500',
    icon: '🍊',
  },
  grape: {
    id: 'grape',
    name: 'Vigne',
    width: 3,
    height: 3,
    color: '#722f37',
    icon: '🍇',
  },
  corn: {
    id: 'corn',
    name: 'Maïs',
    width: 2,
    height: 2,
    color: '#f4d03f',
    icon: '🌽',
  },
};
