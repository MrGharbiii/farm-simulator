'use client';

import { useState, useCallback } from 'react';
import PlantSidebar from './PlantSidebar';
import FarmCanvas from './FarmCanvas';
import FieldConfigPanel from './FieldConfigPanel';
import AutofillPanel from './AutofillPanel';
import { PlacedPlant, FieldConfig, DEFAULT_FIELD_CONFIG, PLANT_TYPES } from '@/types/farm';

export default function FarmDesigner() {
  const [placedPlants, setPlacedPlants] = useState<PlacedPlant[]>([]);
  const [draggingPlant, setDraggingPlant] = useState<string | null>(null);
  const [fieldConfig, setFieldConfig] = useState<FieldConfig>({
    ...DEFAULT_FIELD_CONFIG,
    customShape: Array(Math.ceil(DEFAULT_FIELD_CONFIG.height / 5)).fill(null).map(() => 
      Array(Math.ceil(DEFAULT_FIELD_CONFIG.width / 5)).fill(true)
    ),
  });
  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [showAutofillPanel, setShowAutofillPanel] = useState(false);

  const SHAPE_CELL_SIZE = 5; // Must match FarmCanvas

  // Check if a position is within the field shape
  const isInFieldShape = useCallback((gridX: number, gridY: number, width: number, height: number): boolean => {
    if (fieldConfig.shape === 'rectangle') {
      return true;
    }
    
    const startCellX = Math.floor(gridX / SHAPE_CELL_SIZE);
    const startCellY = Math.floor(gridY / SHAPE_CELL_SIZE);
    const endCellX = Math.ceil((gridX + width) / SHAPE_CELL_SIZE);
    const endCellY = Math.ceil((gridY + height) / SHAPE_CELL_SIZE);
    
    for (let cellY = startCellY; cellY < endCellY; cellY++) {
      for (let cellX = startCellX; cellX < endCellX; cellX++) {
        if (!fieldConfig.customShape?.[cellY]?.[cellX]) {
          return false;
        }
      }
    }
    return true;
  }, [fieldConfig]);

  // Check if a plant can be placed at position
  const checkCanPlace = useCallback((gridX: number, gridY: number, width: number, height: number, existingPlants: PlacedPlant[]): boolean => {
    if (gridX < 0 || gridY < 0 || 
        gridX + width > fieldConfig.width || 
        gridY + height > fieldConfig.height) {
      return false;
    }

    if (!isInFieldShape(gridX, gridY, width, height)) {
      return false;
    }

    return !existingPlants.some((p) => {
      const pDef = PLANT_TYPES[p.type];
      if (!pDef) return false;
      
      return (
        gridX < p.x + pDef.width &&
        gridX + width > p.x &&
        gridY < p.y + pDef.height &&
        gridY + height > p.y
      );
    });
  }, [fieldConfig, isInFieldShape]);

  // Autofill algorithm
  const handleAutofill = useCallback((quantities: Record<string, number>) => {
    const newPlants: PlacedPlant[] = [];
    
    // Sort plants by size (largest first) for better packing
    const plantOrder = Object.entries(quantities)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => ({
        type,
        count,
        area: PLANT_TYPES[type].width * PLANT_TYPES[type].height
      }))
      .sort((a, b) => b.area - a.area);

    for (const { type, count } of plantOrder) {
      const plant = PLANT_TYPES[type];
      let placed = 0;
      
      // Scan the field to find valid positions
      for (let y = 0; y <= fieldConfig.height - plant.height && placed < count; y += 1) {
        for (let x = 0; x <= fieldConfig.width - plant.width && placed < count; x += 1) {
          if (checkCanPlace(x, y, plant.width, plant.height, newPlants)) {
            newPlants.push({
              id: `${type}-${Date.now()}-${placed}-${Math.random().toString(36).substr(2, 9)}`,
              type,
              x,
              y
            });
            placed++;
            // Skip ahead by plant width to avoid overlap checking on next iteration
            x += plant.width - 1;
          }
        }
      }
    }

    setPlacedPlants(newPlants);
    setShowAutofillPanel(false);
  }, [fieldConfig, checkCanPlace]);

  const handlePlacePlant = (plant: PlacedPlant) => {
    setPlacedPlants((prev) => [...prev, plant]);
    setDraggingPlant(null);
  };

  const handleRemovePlant = (plantId: string) => {
    setPlacedPlants((prev) => prev.filter((p) => p.id !== plantId));
  };

  const handleMovePlant = (plantId: string, newX: number, newY: number) => {
    setPlacedPlants((prev) => 
      prev.map((p) => p.id === plantId ? { ...p, x: newX, y: newY } : p)
    );
  };

  const handleDragStart = (plantType: string) => {
    setDraggingPlant(plantType);
  };

  const handleClearField = () => {
    setPlacedPlants([]);
  };

  const handleFieldConfigChange = (newConfig: FieldConfig) => {
    setFieldConfig(newConfig);
    // Remove plants that are now outside the field or in excluded areas
    setPlacedPlants((prev) => prev.filter((plant) => {
      // Basic boundary check
      if (plant.x < 0 || plant.y < 0) return false;
      // More detailed checks would go here based on plant size
      return true;
    }));
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <PlantSidebar onDragStart={handleDragStart} />
      
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="bg-amber-800 text-white px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold">🌾 Concepteur de Champ Agricole</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-amber-200">
              Total plantes: {placedPlants.length}
            </span>
            <button
              onClick={() => setShowAutofillPanel(true)}
              className="bg-green-600 hover:bg-green-500 px-4 py-2 rounded-lg 
                         font-semibold transition-colors duration-200"
            >
              🪄 Remplissage auto
            </button>
            <button
              onClick={() => setShowConfigPanel(true)}
              className="bg-amber-600 hover:bg-amber-500 px-4 py-2 rounded-lg 
                         font-semibold transition-colors duration-200"
            >
              ⚙️ Paramètres
            </button>
            <button
              onClick={handleClearField}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg 
                         font-semibold transition-colors duration-200"
            >
              🗑️ Vider le champ
            </button>
          </div>
        </div>
        
        <FarmCanvas
          placedPlants={placedPlants}
          onPlacePlant={handlePlacePlant}
          onRemovePlant={handleRemovePlant}
          onMovePlant={handleMovePlant}
          draggingPlant={draggingPlant}
          fieldConfig={fieldConfig}
        />
      </div>

      {showConfigPanel && (
        <FieldConfigPanel
          config={fieldConfig}
          onConfigChange={handleFieldConfigChange}
          onClose={() => setShowConfigPanel(false)}
        />
      )}

      {showAutofillPanel && (
        <AutofillPanel
          fieldWidth={fieldConfig.width}
          fieldHeight={fieldConfig.height}
          onAutofill={handleAutofill}
          onClose={() => setShowAutofillPanel(false)}
        />
      )}
    </div>
  );
}
