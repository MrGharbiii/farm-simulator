'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { PlacedPlant, PLANT_TYPES, FieldConfig } from '@/types/farm';

interface FarmCanvasProps {
  placedPlants: PlacedPlant[];
  onPlacePlant: (plant: PlacedPlant) => void;
  onRemovePlant: (plantId: string) => void;
  onMovePlant: (plantId: string, newX: number, newY: number) => void;
  draggingPlant: string | null;
  fieldConfig: FieldConfig;
}

interface ContextMenu {
  x: number;
  y: number;
  plant: PlacedPlant;
}

const SCALE = 10; // 10 pixels = 1 meter
const SHAPE_CELL_SIZE = 5; // Custom shape cells are 5x5 meters (matches FieldConfigPanel)

export default function FarmCanvas({ 
  placedPlants, 
  onPlacePlant, 
  onRemovePlant,
  onMovePlant,
  draggingPlant,
  fieldConfig
}: FarmCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);
  const [movingPlant, setMovingPlant] = useState<PlacedPlant | null>(null);
  const [zoom, setZoom] = useState(1);

  const MIN_ZOOM = 0.1;
  const MAX_ZOOM = 3;
  const ZOOM_STEP = 0.1;

  // Zoom handlers
  const handleZoomIn = () => {
    setZoom(prev => Math.min(MAX_ZOOM, prev + ZOOM_STEP));
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(MIN_ZOOM, prev - ZOOM_STEP));
  };

  const handleResetZoom = () => {
    setZoom(1);
  };

  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
      setZoom(prev => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev + delta)));
    }
  }, []);

  // Check if a position is within the field shape
  const isInFieldShape = useCallback((gridX: number, gridY: number, width: number, height: number): boolean => {
    if (fieldConfig.shape === 'rectangle') {
      return true;
    }
    
    // For custom shapes, check if all cells the plant would occupy are in the shape
    const startCellX = Math.floor(gridX / SHAPE_CELL_SIZE);
    const startCellY = Math.floor(gridY / SHAPE_CELL_SIZE);
    const endCellX = Math.ceil((gridX + width) / SHAPE_CELL_SIZE);
    const endCellY = Math.ceil((gridY + height) / SHAPE_CELL_SIZE);
    
    for (let cellY = startCellY; cellY < endCellY; cellY++) {
      for (let cellX = startCellX; cellX < endCellX; cellX++) {
        if (!fieldConfig.customShape[cellY]?.[cellX]) {
          return false;
        }
      }
    }
    return true;
  }, [fieldConfig]);

  const checkCanPlace = useCallback((gridX: number, gridY: number, width: number, height: number, excludePlantId?: string): boolean => {
    // Check boundaries
    if (gridX < 0 || gridY < 0 || 
        gridX + width > fieldConfig.width || 
        gridY + height > fieldConfig.height) {
      return false;
    }

    // Check if within custom shape
    if (!isInFieldShape(gridX, gridY, width, height)) {
      return false;
    }

    // Check collisions (exclude the plant being moved)
    return !placedPlants.some((p) => {
      if (excludePlantId && p.id === excludePlantId) return false;
      const pDef = PLANT_TYPES[p.type];
      if (!pDef) return false;
      
      return (
        gridX < p.x + pDef.width &&
        gridX + width > p.x &&
        gridY < p.y + pDef.height &&
        gridY + height > p.y
      );
    });
  }, [placedPlants, fieldConfig, isInFieldShape]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Update canvas size based on field config
    canvas.width = fieldConfig.width * SCALE;
    canvas.height = fieldConfig.height * SCALE;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw background (non-farmable area)
    ctx.fillStyle = '#a1887f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw farmable area based on shape
    if (fieldConfig.shape === 'rectangle') {
      ctx.fillStyle = '#7cb342';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      // Draw custom shape
      ctx.fillStyle = '#7cb342';
      fieldConfig.customShape.forEach((row, rowIndex) => {
        row.forEach((cell, colIndex) => {
          if (cell) {
            ctx.fillRect(
              colIndex * SHAPE_CELL_SIZE * SCALE,
              rowIndex * SHAPE_CELL_SIZE * SCALE,
              SHAPE_CELL_SIZE * SCALE,
              SHAPE_CELL_SIZE * SCALE
            );
          }
        });
      });
    }

    // Draw grid
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.lineWidth = 1;
    
    for (let x = 0; x <= canvas.width; x += SCALE) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    
    for (let y = 0; y <= canvas.height; y += SCALE) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Draw placed plants
    placedPlants.forEach((plant) => {
      const plantDef = PLANT_TYPES[plant.type];
      if (!plantDef) return;

      const x = plant.x * SCALE;
      const y = plant.y * SCALE;
      const width = plantDef.width * SCALE;
      const height = plantDef.height * SCALE;

      // Make plant semi-transparent if it's being moved
      const isBeingMoved = movingPlant?.id === plant.id;
      
      // Draw plant area
      ctx.fillStyle = isBeingMoved ? `${plantDef.color}66` : plantDef.color;
      ctx.fillRect(x, y, width, height);

      // Draw border
      ctx.strokeStyle = isBeingMoved ? '#ffa500' : '#fff';
      ctx.lineWidth = isBeingMoved ? 3 : 2;
      ctx.strokeRect(x, y, width, height);

      // Draw plant icon in center
      ctx.font = `${Math.min(width, height) * 0.6}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = isBeingMoved ? 0.5 : 1;
      ctx.fillText(plantDef.icon, x + width / 2, y + height / 2);
      ctx.globalAlpha = 1;
    });

    // Draw hover preview for new plant
    if (hoverPos && draggingPlant) {
      const plantDef = PLANT_TYPES[draggingPlant];
      if (plantDef) {
        const gridX = Math.floor(hoverPos.x / SCALE);
        const gridY = Math.floor(hoverPos.y / SCALE);
        
        const canPlace = checkCanPlace(gridX, gridY, plantDef.width, plantDef.height);
        
        ctx.fillStyle = canPlace ? 'rgba(76, 175, 80, 0.5)' : 'rgba(244, 67, 54, 0.5)';
        ctx.fillRect(
          gridX * SCALE, 
          gridY * SCALE, 
          plantDef.width * SCALE, 
          plantDef.height * SCALE
        );
        
        ctx.strokeStyle = canPlace ? '#4caf50' : '#f44336';
        ctx.lineWidth = 3;
        ctx.strokeRect(
          gridX * SCALE, 
          gridY * SCALE, 
          plantDef.width * SCALE, 
          plantDef.height * SCALE
        );
      }
    }

    // Draw hover preview for moving plant
    if (hoverPos && movingPlant) {
      const plantDef = PLANT_TYPES[movingPlant.type];
      if (plantDef) {
        const gridX = Math.floor(hoverPos.x / SCALE);
        const gridY = Math.floor(hoverPos.y / SCALE);
        
        const canPlace = checkCanPlace(gridX, gridY, plantDef.width, plantDef.height, movingPlant.id);
        
        ctx.fillStyle = canPlace ? 'rgba(76, 175, 80, 0.5)' : 'rgba(244, 67, 54, 0.5)';
        ctx.fillRect(
          gridX * SCALE, 
          gridY * SCALE, 
          plantDef.width * SCALE, 
          plantDef.height * SCALE
        );
        
        ctx.strokeStyle = canPlace ? '#4caf50' : '#f44336';
        ctx.lineWidth = 3;
        ctx.strokeRect(
          gridX * SCALE, 
          gridY * SCALE, 
          plantDef.width * SCALE, 
          plantDef.height * SCALE
        );

        // Draw icon preview
        ctx.font = `${Math.min(plantDef.width, plantDef.height) * SCALE * 0.6}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = 0.7;
        ctx.fillText(plantDef.icon, gridX * SCALE + (plantDef.width * SCALE) / 2, gridY * SCALE + (plantDef.height * SCALE) / 2);
        ctx.globalAlpha = 1;
      }
    }
  }, [placedPlants, hoverPos, draggingPlant, movingPlant, checkCanPlace, fieldConfig]);

  useEffect(() => {
    draw();
  }, [draw]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    setHoverPos({
      x: (e.clientX - rect.left) / zoom,
      y: (e.clientY - rect.top) / zoom,
    });
  };

  const handleDragLeave = () => {
    setHoverPos(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setHoverPos(null);

    const plantType = e.dataTransfer.getData('plantType');
    if (!plantType) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = (e.clientX - rect.left) / zoom;
    const mouseY = (e.clientY - rect.top) / zoom;

    const gridX = Math.floor(mouseX / SCALE);
    const gridY = Math.floor(mouseY / SCALE);

    const plantDef = PLANT_TYPES[plantType];
    if (!plantDef) return;

    if (checkCanPlace(gridX, gridY, plantDef.width, plantDef.height)) {
      onPlacePlant({
        id: `${plantType}-${Date.now()}`,
        type: plantType,
        x: gridX,
        y: gridY,
      });
    }
  };

  const findPlantAtPosition = (mouseX: number, mouseY: number): PlacedPlant | undefined => {
    // mouseX and mouseY should already be zoom-adjusted
    const gridX = mouseX / SCALE;
    const gridY = mouseY / SCALE;

    return placedPlants.find((plant) => {
      const plantDef = PLANT_TYPES[plant.type];
      if (!plantDef) return false;
      
      return (
        gridX >= plant.x &&
        gridX <= plant.x + plantDef.width &&
        gridY >= plant.y &&
        gridY <= plant.y + plantDef.height
      );
    });
  };

  const handleClick = (e: React.MouseEvent) => {
    // Close context menu if open
    if (contextMenu) {
      setContextMenu(null);
      return;
    }

    // If we're moving a plant, place it here
    if (movingPlant) {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const mouseX = (e.clientX - rect.left) / zoom;
      const mouseY = (e.clientY - rect.top) / zoom;

      const gridX = Math.floor(mouseX / SCALE);
      const gridY = Math.floor(mouseY / SCALE);

      const plantDef = PLANT_TYPES[movingPlant.type];
      if (plantDef && checkCanPlace(gridX, gridY, plantDef.width, plantDef.height, movingPlant.id)) {
        onMovePlant(movingPlant.id, gridX, gridY);
      }
      
      setMovingPlant(null);
      setHoverPos(null);
      return;
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = (e.clientX - rect.left) / zoom;
    const mouseY = (e.clientY - rect.top) / zoom;

    const clickedPlant = findPlantAtPosition(mouseX, mouseY);

    if (clickedPlant) {
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        plant: clickedPlant,
      });
    } else {
      setContextMenu(null);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (movingPlant) {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      setHoverPos({
        x: (e.clientX - rect.left) / zoom,
        y: (e.clientY - rect.top) / zoom,
      });
    }
  };

  const handleMove = () => {
    if (contextMenu) {
      setMovingPlant(contextMenu.plant);
      setContextMenu(null);
    }
  };

  const handleDelete = () => {
    if (contextMenu) {
      onRemovePlant(contextMenu.plant.id);
      setContextMenu(null);
    }
  };

  const handleCancelMove = () => {
    setMovingPlant(null);
    setHoverPos(null);
  };

  // Close context menu when clicking outside
  useEffect(() => {
    const handleClickOutside = () => {
      setContextMenu(null);
    };
    
    if (contextMenu) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [contextMenu]);

  return (
    <div 
      className="flex-1 flex flex-col bg-stone-200 relative min-h-0" 
      ref={containerRef}
    >
      {/* Fixed Header with Zoom Controls */}
      <div className="flex-shrink-0 p-4 pb-2 bg-stone-200 border-b border-stone-300">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-2xl font-bold text-stone-800">🚜 Votre Champ</h1>
            <p className="text-stone-600">
              Taille du champ: {fieldConfig.width}m × {fieldConfig.height}m | 
              Plantes placées: {placedPlants.length}
              {fieldConfig.shape === 'custom' && ' | Forme personnalisée'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Zoom Controls */}
            <div className="flex items-center gap-2 bg-white rounded-lg shadow px-3 py-1.5 border border-stone-200">
              <button
                onClick={handleZoomOut}
                disabled={zoom <= MIN_ZOOM}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed text-stone-700 font-bold"
                title="Zoom out"
              >
              −
            </button>
            <button
              onClick={handleResetZoom}
              className="px-2 py-0.5 text-sm text-stone-600 hover:bg-stone-100 rounded min-w-[50px]"
              title="Reset zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              onClick={handleZoomIn}
              disabled={zoom >= MAX_ZOOM}
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed text-stone-700 font-bold"
              title="Zoom in"
            >
              +
            </button>
          </div>
          
          {movingPlant && (
            <>
              <span className="text-amber-700 font-medium">
                📍 Cliquez pour placer {PLANT_TYPES[movingPlant.type]?.name}
              </span>
              <button
                onClick={handleCancelMove}
                className="bg-stone-500 hover:bg-stone-600 text-white px-3 py-1 rounded-lg text-sm"
              >
                Annuler
              </button>
            </>
          )}
        </div>
        </div>
        <p className="text-xs text-stone-500 mt-2">💡 Maintenez Ctrl + molette pour zoomer</p>
      </div>

      {/* Scrollable Canvas Area */}
      <div 
        className="flex-1 overflow-auto p-6 pt-4 min-h-0"
        onWheel={handleWheel}
      >
        <div 
          className="inline-block shadow-2xl rounded-lg overflow-hidden border-4 border-amber-800"
          style={{ 
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
        >
          <canvas
            ref={canvasRef}
            width={fieldConfig.width * SCALE}
            height={fieldConfig.height * SCALE}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={handleClick}
            onContextMenu={handleContextMenu}
            onMouseMove={handleMouseMove}
            className={movingPlant ? "cursor-move" : "cursor-crosshair"}
          />
        </div>
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <div
          className="fixed bg-white rounded-lg shadow-xl border border-stone-200 py-2 z-50 min-w-[150px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-2 border-b border-stone-100">
            <span className="text-sm font-semibold text-stone-700">
              {PLANT_TYPES[contextMenu.plant.type]?.icon} {PLANT_TYPES[contextMenu.plant.type]?.name}
            </span>
          </div>
          <button
            onClick={handleMove}
            className="w-full px-3 py-2 text-left hover:bg-amber-50 flex items-center gap-2 text-stone-700"
          >
            <span>↔️</span> Déplacer
          </button>
          <button
            onClick={handleDelete}
            className="w-full px-3 py-2 text-left hover:bg-red-50 flex items-center gap-2 text-red-600"
          >
            <span>🗑️</span> Supprimer
          </button>
        </div>
      )}
    </div>
  );
}
