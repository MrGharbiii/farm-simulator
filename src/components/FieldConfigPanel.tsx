'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { FieldConfig } from '@/types/farm';

interface FieldConfigPanelProps {
  config: FieldConfig;
  onConfigChange: (config: FieldConfig) => void;
  onClose: () => void;
}

interface Point {
  x: number;
  y: number;
}

type DrawingTool = 'polygon' | 'freehand' | 'rectangle' | 'ellipse';

export default function FieldConfigPanel({ config, onConfigChange, onClose }: FieldConfigPanelProps) {
  const [width, setWidth] = useState(config.width);
  const [height, setHeight] = useState(config.height);
  const [shape, setShape] = useState<'rectangle' | 'custom'>(config.shape);
  
  // Drawing state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState<DrawingTool>('freehand');
  const [currentPath, setCurrentPath] = useState<Point[]>([]);
  const [polygonPoints, setPolygonPoints] = useState<Point[]>([]);
  const [shapes, setShapes] = useState<Point[][]>([]);
  const [startPoint, setStartPoint] = useState<Point | null>(null);
  const [mousePos, setMousePos] = useState<Point | null>(null);
  const [showDimensions, setShowDimensions] = useState(true);
  
  const CANVAS_SCALE = 1; // pixels per meter for the drawing canvas (1:1 for 1000m canvas)
  const CELL_SIZE = 5; // Each grid cell represents 5x5 meters (for performance)
  const RULER_SIZE = 30; // pixels for ruler
  const EDITOR_SIZE = 1000; // Fixed editor canvas size in meters

  // Editor canvas is always 1000x1000, but final field size is determined by drawn shapes
  const canvasWidth = EDITOR_SIZE * CANVAS_SCALE;
  const canvasHeight = EDITOR_SIZE * CANVAS_SCALE;

  // Convert shapes to grid
  const shapesToGrid = useCallback((shapesList: Point[][]): boolean[][] => {
    const rows = Math.ceil(EDITOR_SIZE / CELL_SIZE);
    const cols = Math.ceil(EDITOR_SIZE / CELL_SIZE);
    const grid: boolean[][] = Array(rows).fill(null).map(() => Array(cols).fill(false));

    if (shapesList.length === 0) {
      return grid;
    }

    // Create an offscreen canvas to check which cells are inside shapes
    const offCanvas = document.createElement('canvas');
    offCanvas.width = canvasWidth;
    offCanvas.height = canvasHeight;
    const offCtx = offCanvas.getContext('2d');
    if (!offCtx) return grid;

    // Draw all shapes filled
    offCtx.fillStyle = '#000';
    shapesList.forEach(shapePoints => {
      if (shapePoints.length < 3) return;
      offCtx.beginPath();
      offCtx.moveTo(shapePoints[0].x, shapePoints[0].y);
      shapePoints.forEach(p => offCtx.lineTo(p.x, p.y));
      offCtx.closePath();
      offCtx.fill();
    });

    // Check each grid cell center
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const centerX = (col * CELL_SIZE + CELL_SIZE / 2) * CANVAS_SCALE;
        const centerY = (row * CELL_SIZE + CELL_SIZE / 2) * CANVAS_SCALE;
        const pixel = offCtx.getImageData(Math.floor(centerX), Math.floor(centerY), 1, 1).data;
        grid[row][col] = pixel[3] > 0; // Check alpha channel
      }
    }

    return grid;
  }, [canvasWidth, canvasHeight]);

  // Get plantable grid (shapes or full field if no shapes)
  const getPlantableGrid = useCallback((): boolean[][] => {
    if (shapes.length === 0) {
      const rows = Math.ceil(EDITOR_SIZE / CELL_SIZE);
      const cols = Math.ceil(EDITOR_SIZE / CELL_SIZE);
      return Array(rows).fill(null).map(() => Array(cols).fill(true));
    }
    return shapesToGrid(shapes);
  }, [shapes, shapesToGrid]);

  // Helper to get bounding box of a shape
  const getShapeBounds = (points: Point[]): { x: number; y: number; width: number; height: number } => {
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  };

  // Draw the canvas
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalWidth = canvasWidth + RULER_SIZE;
    const totalHeight = canvasHeight + RULER_SIZE;

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw rulers background
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(0, 0, totalWidth, RULER_SIZE);
    ctx.fillRect(0, 0, RULER_SIZE, totalHeight);
    ctx.fillStyle = '#e0e0e0';
    ctx.fillRect(0, 0, RULER_SIZE, RULER_SIZE);

    // Draw ruler markings - horizontal (every 50m for large canvas, labels every 100m)
    ctx.fillStyle = '#666';
    ctx.font = '10px Arial';
    ctx.textAlign = 'center';
    for (let m = 0; m <= EDITOR_SIZE; m += 50) {
      const x = RULER_SIZE + m * CANVAS_SCALE;
      ctx.beginPath();
      ctx.moveTo(x, RULER_SIZE - 8);
      ctx.lineTo(x, RULER_SIZE);
      ctx.strokeStyle = '#999';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (m % 100 === 0) {
        ctx.fillText(`${m}`, x, RULER_SIZE - 10);
      }
    }

    // Draw ruler markings - vertical
    ctx.textAlign = 'right';
    for (let m = 0; m <= EDITOR_SIZE; m += 50) {
      const y = RULER_SIZE + m * CANVAS_SCALE;
      ctx.beginPath();
      ctx.moveTo(RULER_SIZE - 8, y);
      ctx.lineTo(RULER_SIZE, y);
      ctx.strokeStyle = '#999';
      ctx.stroke();
      if (m % 100 === 0) {
        ctx.save();
        ctx.translate(RULER_SIZE - 10, y);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillText(`${m}`, 0, 0);
        ctx.restore();
      }
    }

    // Offset for drawing area
    ctx.save();
    ctx.translate(RULER_SIZE, RULER_SIZE);

    // Background
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // Draw grid lines - major lines every 100m, minor every 50m
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvasWidth; x += 50 * CANVAS_SCALE) {
      ctx.strokeStyle = x % (100 * CANVAS_SCALE) === 0 ? 'rgba(0, 0, 0, 0.15)' : 'rgba(0, 0, 0, 0.05)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvasHeight);
      ctx.stroke();
    }
    for (let y = 0; y <= canvasHeight; y += 50 * CANVAS_SCALE) {
      ctx.strokeStyle = y % (100 * CANVAS_SCALE) === 0 ? 'rgba(0, 0, 0, 0.15)' : 'rgba(0, 0, 0, 0.05)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvasWidth, y);
      ctx.stroke();
    }

    // Draw completed plantable shapes
    shapes.forEach((shapePoints) => {
      if (shapePoints.length < 2) return;
      ctx.fillStyle = 'rgba(124, 179, 66, 0.6)';
      ctx.strokeStyle = '#558b2f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shapePoints[0].x, shapePoints[0].y);
      shapePoints.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Show shape dimensions if enabled
      if (showDimensions && shapePoints.length >= 3) {
        const bounds = getShapeBounds(shapePoints);
        const shapeWidthM = Math.round(bounds.width / CANVAS_SCALE);
        const shapeHeightM = Math.round(bounds.height / CANVAS_SCALE);
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${shapeWidthM}m × ${shapeHeightM}m`,
          bounds.x + bounds.width / 2,
          bounds.y + bounds.height / 2
        );
      }
    });

    // Drawing colors for plantable areas
    const fillColor = 'rgba(124, 179, 66, 0.4)';
    const strokeColor = '#7cb342';
    const pointColor = '#7cb342';

    // Draw current freehand path
    if (tool === 'freehand' && currentPath.length > 1) {
      ctx.fillStyle = fillColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(currentPath[0].x, currentPath[0].y);
      currentPath.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Draw polygon points
    if (tool === 'polygon' && polygonPoints.length > 0) {
      ctx.fillStyle = fillColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(polygonPoints[0].x, polygonPoints[0].y);
      polygonPoints.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.stroke();

      // Draw points
      polygonPoints.forEach((p, i) => {
        ctx.fillStyle = i === 0 ? '#f44336' : pointColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }

    // Draw rectangle/ellipse preview with dimensions
    if ((tool === 'rectangle' || tool === 'ellipse') && startPoint && isDrawing && currentPath.length > 0) {
      ctx.fillStyle = fillColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;

      const endPoint = currentPath[currentPath.length - 1];
      const drawWidth = Math.abs(endPoint.x - startPoint.x);
      const drawHeight = Math.abs(endPoint.y - startPoint.y);
      const widthM = Math.round(drawWidth / CANVAS_SCALE);
      const heightM = Math.round(drawHeight / CANVAS_SCALE);

      if (tool === 'rectangle') {
        const w = endPoint.x - startPoint.x;
        const h = endPoint.y - startPoint.y;
        ctx.fillRect(startPoint.x, startPoint.y, w, h);
        ctx.strokeRect(startPoint.x, startPoint.y, w, h);
        
        // Show dimensions while drawing
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${widthM}m × ${heightM}m`,
          startPoint.x + w / 2,
          startPoint.y + h / 2
        );
      } else if (tool === 'ellipse') {
        const centerX = (startPoint.x + endPoint.x) / 2;
        const centerY = (startPoint.y + endPoint.y) / 2;
        const radiusX = Math.abs(endPoint.x - startPoint.x) / 2;
        const radiusY = Math.abs(endPoint.y - startPoint.y) / 2;
        ctx.beginPath();
        ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Show dimensions while drawing
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`${widthM}m × ${heightM}m`, centerX, centerY);
      }
    }

    // Draw mouse position crosshair and coordinates
    if (mousePos && !isDrawing) {
      const posX = mousePos.x;
      const posY = mousePos.y;
      
      // Crosshair lines
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(posX, 0);
      ctx.lineTo(posX, canvasHeight);
      ctx.moveTo(0, posY);
      ctx.lineTo(canvasWidth, posY);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    // Draw mouse position indicator on rulers
    if (mousePos) {
      const meterX = Math.round(mousePos.x / CANVAS_SCALE);
      const meterY = Math.round(mousePos.y / CANVAS_SCALE);
      
      // Highlight on horizontal ruler
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(RULER_SIZE + mousePos.x - 1, 0, 2, RULER_SIZE);
      
      // Highlight on vertical ruler
      ctx.fillRect(0, RULER_SIZE + mousePos.y - 1, RULER_SIZE, 2);
      
      // Position label
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 10px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(`${meterX}`, RULER_SIZE + mousePos.x, RULER_SIZE - 2);
      
      ctx.save();
      ctx.translate(RULER_SIZE - 2, RULER_SIZE + mousePos.y);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(`${meterY}`, 0, 0);
      ctx.restore();
    }
  }, [shapes, currentPath, polygonPoints, tool, startPoint, isDrawing, mousePos, showDimensions, canvasWidth, canvasHeight]);

  useEffect(() => {
    draw();
  }, [draw]);

  const getCanvasPoint = (e: React.MouseEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(canvasWidth, e.clientX - rect.left - RULER_SIZE)),
      y: Math.max(0, Math.min(canvasHeight, e.clientY - rect.top - RULER_SIZE)),
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const point = getCanvasPoint(e);
    setMousePos(point);
    
    if (!isDrawing) return;

    if (tool === 'freehand') {
      setCurrentPath([...currentPath, point]);
    } else if (tool === 'rectangle' || tool === 'ellipse') {
      setCurrentPath([point]);
    }
  };

  const handleMouseLeave = () => {
    setMousePos(null);
    if (isDrawing && tool !== 'polygon') {
      handleMouseUp();
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const point = getCanvasPoint(e);

    if (tool === 'freehand') {
      setIsDrawing(true);
      setCurrentPath([point]);
    } else if (tool === 'polygon') {
      // Check if clicking near the first point to close
      if (polygonPoints.length >= 3) {
        const first = polygonPoints[0];
        const dist = Math.sqrt((point.x - first.x) ** 2 + (point.y - first.y) ** 2);
        if (dist < 15) {
          // Close the polygon
          setShapes([...shapes, [...polygonPoints]]);
          setPolygonPoints([]);
          return;
        }
      }
      setPolygonPoints([...polygonPoints, point]);
    } else if (tool === 'rectangle' || tool === 'ellipse') {
      setIsDrawing(true);
      setStartPoint(point);
      setCurrentPath([point]);
    }
  };

  const handleMouseUp = () => {
    if (!isDrawing) return;

    if (tool === 'freehand' && currentPath.length > 2) {
      setShapes([...shapes, [...currentPath]]);
    } else if ((tool === 'rectangle' || tool === 'ellipse') && startPoint && currentPath.length > 0) {
      const endPoint = currentPath[currentPath.length - 1];
      let newShapePoints: Point[] = [];

      if (tool === 'rectangle') {
        newShapePoints = [
          { x: startPoint.x, y: startPoint.y },
          { x: endPoint.x, y: startPoint.y },
          { x: endPoint.x, y: endPoint.y },
          { x: startPoint.x, y: endPoint.y },
        ];
      } else if (tool === 'ellipse') {
        // Approximate ellipse with polygon
        const centerX = (startPoint.x + endPoint.x) / 2;
        const centerY = (startPoint.y + endPoint.y) / 2;
        const radiusX = Math.abs(endPoint.x - startPoint.x) / 2;
        const radiusY = Math.abs(endPoint.y - startPoint.y) / 2;
        const segments = 32;
        for (let i = 0; i < segments; i++) {
          const angle = (i / segments) * Math.PI * 2;
          newShapePoints.push({
            x: centerX + Math.cos(angle) * radiusX,
            y: centerY + Math.sin(angle) * radiusY,
          });
        }
      }

      if (newShapePoints.length >= 3) {
        setShapes([...shapes, newShapePoints]);
      }
    }

    setIsDrawing(false);
    setCurrentPath([]);
    setStartPoint(null);
  };

  // Calculate the bounding box of all shapes in meters
  const getShapesBoundingBox = (): { minX: number; minY: number; maxX: number; maxY: number } => {
    let minX = Infinity, minY = Infinity, maxX = 0, maxY = 0;
    
    if (shapes.length === 0) {
      return { minX: 0, minY: 0, maxX: width, maxY: height };
    }

    shapes.forEach(shapePoints => {
      shapePoints.forEach(p => {
        const meterX = p.x / CANVAS_SCALE;
        const meterY = p.y / CANVAS_SCALE;
        minX = Math.min(minX, meterX);
        minY = Math.min(minY, meterY);
        maxX = Math.max(maxX, meterX);
        maxY = Math.max(maxY, meterY);
      });
    });

    // Round to nearest meter and add small padding
    return {
      minX: Math.floor(minX),
      minY: Math.floor(minY),
      maxX: Math.ceil(maxX),
      maxY: Math.ceil(maxY),
    };
  };

  const handleApply = () => {
    let finalWidth = width;
    let finalHeight = height;
    let finalCustomShape: boolean[][];
    
    if (shape === 'rectangle') {
      finalCustomShape = Array(Math.ceil(height / CELL_SIZE)).fill(null).map(() => 
        Array(Math.ceil(width / CELL_SIZE)).fill(true)
      );
    } else {
      // For custom shapes, resize field to fit the drawn shapes
      const bounds = getShapesBoundingBox();
      finalWidth = bounds.maxX;
      finalHeight = bounds.maxY;
      
      // Recalculate grids with the new dimensions based on actual shape bounds
      // We need to offset shapes if they don't start at origin
      if (bounds.minX > 0 || bounds.minY > 0) {
        // Shift all shapes to start from origin
        const offsetX = bounds.minX * CANVAS_SCALE;
        const offsetY = bounds.minY * CANVAS_SCALE;
        
        const shiftedShapes = shapes.map(shapePoints => 
          shapePoints.map(p => ({ x: p.x - offsetX, y: p.y - offsetY }))
        );
        
        // Calculate grids with shifted shapes
        finalCustomShape = calculateGridFromShapes(shiftedShapes, finalWidth, finalHeight);
      } else {
        finalCustomShape = getPlantableGrid();
        
        // Trim the grids to match the actual bounds
        finalCustomShape = finalCustomShape.slice(0, Math.ceil(finalHeight / CELL_SIZE)).map(row => 
          row.slice(0, Math.ceil(finalWidth / CELL_SIZE))
        );
      }
    }

    onConfigChange({
      width: finalWidth,
      height: finalHeight,
      shape,
      customShape: finalCustomShape,
    });
    onClose();
  };

  // Helper to calculate grid from specific shapes
  const calculateGridFromShapes = (shapesList: Point[][], gridWidth: number, gridHeight: number): boolean[][] => {
    const rows = Math.ceil(gridHeight / CELL_SIZE);
    const cols = Math.ceil(gridWidth / CELL_SIZE);
    const grid: boolean[][] = Array(rows).fill(null).map(() => Array(cols).fill(false));

    if (shapesList.length === 0) {
      return grid;
    }

    const tempCanvasWidth = gridWidth * CANVAS_SCALE;
    const tempCanvasHeight = gridHeight * CANVAS_SCALE;

    const offCanvas = document.createElement('canvas');
    offCanvas.width = tempCanvasWidth;
    offCanvas.height = tempCanvasHeight;
    const offCtx = offCanvas.getContext('2d');
    if (!offCtx) return grid;

    offCtx.fillStyle = '#000';
    shapesList.forEach(shapePoints => {
      if (shapePoints.length < 3) return;
      offCtx.beginPath();
      offCtx.moveTo(shapePoints[0].x, shapePoints[0].y);
      shapePoints.forEach(p => offCtx.lineTo(p.x, p.y));
      offCtx.closePath();
      offCtx.fill();
    });

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const centerX = (col * CELL_SIZE + CELL_SIZE / 2) * CANVAS_SCALE;
        const centerY = (row * CELL_SIZE + CELL_SIZE / 2) * CANVAS_SCALE;
        if (centerX < tempCanvasWidth && centerY < tempCanvasHeight) {
          const pixel = offCtx.getImageData(Math.floor(centerX), Math.floor(centerY), 1, 1).data;
          grid[row][col] = pixel[3] > 0;
        }
      }
    }

    return grid;
  };

  const clearShapes = () => {
    setShapes([]);
    setCurrentPath([]);
    setPolygonPoints([]);
  };

  const undoLastShape = () => {
    if (shapes.length > 0) {
      setShapes(shapes.slice(0, -1));
    } else if (polygonPoints.length > 0) {
      setPolygonPoints([]);
    }
  };

  const fillEntireField = () => {
    const padding = 10;
    setShapes([[
      { x: padding, y: padding },
      { x: canvasWidth - padding, y: padding },
      { x: canvasWidth - padding, y: canvasHeight - padding },
      { x: padding, y: canvasHeight - padding },
    ]]);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div 
        className="bg-white rounded-xl shadow-2xl max-w-5xl w-full mx-4 max-h-[95vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="bg-amber-800 text-white px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">⚙️ Configuration du Champ</h2>
          <button
            onClick={onClose}
            className="text-white hover:bg-amber-700 rounded-lg p-2 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {/* Shape Selection */}
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-stone-800 mb-3">🔷 Forme du champ</h3>
            <div className="flex gap-4">
              <button
                onClick={() => setShape('rectangle')}
                className={`px-4 py-3 rounded-lg border-2 transition-all ${
                  shape === 'rectangle' 
                    ? 'border-amber-500 bg-amber-50 text-amber-800' 
                    : 'border-stone-200 hover:border-stone-300 text-stone-600'
                }`}
              >
                <span className="text-2xl block mb-1">⬜</span>
                <span className="text-sm font-medium">Rectangle</span>
              </button>
              <button
                onClick={() => setShape('custom')}
                className={`px-4 py-3 rounded-lg border-2 transition-all ${
                  shape === 'custom' 
                    ? 'border-amber-500 bg-amber-50 text-amber-800' 
                    : 'border-stone-200 hover:border-stone-300 text-stone-600'
                }`}
              >
                <span className="text-2xl block mb-1">✏️</span>
                <span className="text-sm font-medium">Forme personnalisée</span>
              </button>
            </div>
          </div>

          {/* Dimensions for Rectangle mode */}
          {shape === 'rectangle' && (
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-stone-800 mb-3">📐 Dimensions du champ</h3>
              <div className="flex gap-6 flex-wrap">
                <div>
                  <label className="block text-sm text-stone-600 mb-1">Largeur (mètres)</label>
                  <input
                    type="number"
                    min="20"
                    max="1000"
                    step="5"
                    value={width}
                    onChange={(e) => setWidth(Number(e.target.value))}
                    className="border border-stone-300 rounded-lg px-3 py-2 w-32 text-stone-800"
                  />
                </div>
                <div>
                  <label className="block text-sm text-stone-600 mb-1">Hauteur (mètres)</label>
                  <input
                    type="number"
                    min="20"
                    max="1000"
                    step="5"
                    value={height}
                    onChange={(e) => setHeight(Number(e.target.value))}
                    className="border border-stone-300 rounded-lg px-3 py-2 w-32 text-stone-800"
                  />
                </div>
                <div className="flex items-end">
                  <span className="text-stone-500 text-sm">
                    Surface totale: {width * height} m² ({(width * height / 10000).toFixed(2)} hectares)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Custom Shape Drawing */}
          {shape === 'custom' && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-stone-800">🎨 Dessinez la forme de votre champ</h3>
              </div>

              {/* Drawing Tools */}
              <div className="flex gap-2 mb-4 flex-wrap">
                <div className="flex gap-1 bg-stone-100 p-1 rounded-lg">
                  <button
                    onClick={() => setTool('freehand')}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      tool === 'freehand' 
                        ? 'bg-green-500 text-white'
                        : 'hover:bg-stone-200 text-stone-700'
                    }`}
                    title="Dessiner librement"
                  >
                    ✍️ Main levée
                  </button>
                  <button
                    onClick={() => setTool('polygon')}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      tool === 'polygon' 
                        ? 'bg-green-500 text-white'
                        : 'hover:bg-stone-200 text-stone-700'
                    }`}
                    title="Cliquez pour ajouter des points, cliquez sur le premier point pour fermer"
                  >
                    📐 Polygone
                  </button>
                  <button
                    onClick={() => setTool('rectangle')}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      tool === 'rectangle' 
                        ? 'bg-green-500 text-white'
                        : 'hover:bg-stone-200 text-stone-700'
                    }`}
                    title="Dessiner un rectangle"
                  >
                    ▬ Rectangle
                  </button>
                  <button
                    onClick={() => setTool('ellipse')}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      tool === 'ellipse' 
                        ? 'bg-green-500 text-white'
                        : 'hover:bg-stone-200 text-stone-700'
                    }`}
                    title="Dessiner une ellipse/cercle"
                  >
                    ⬭ Ellipse
                  </button>
                </div>
                
                <div className="flex gap-2 ml-auto">
                  <button
                    onClick={fillEntireField}
                    className="px-3 py-2 text-sm bg-green-100 text-green-700 rounded-lg hover:bg-green-200"
                    title="Remplir tout le champ"
                  >
                    ▣ Tout remplir
                  </button>
                  <button
                    onClick={undoLastShape}
                    className="px-3 py-2 text-sm bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200"
                    disabled={shapes.length === 0 && polygonPoints.length === 0}
                  >
                    ↩️ Annuler
                  </button>
                  <button
                    onClick={clearShapes}
                    className="px-3 py-2 text-sm bg-green-100 text-green-700 rounded-lg hover:bg-green-200"
                    title="Effacer les formes"
                  >
                    🗑️ Effacer
                  </button>
                </div>
              </div>

              {/* Tool Tips */}
              <div className="mb-3 p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
                {tool === 'freehand' && '✍️ Cliquez et glissez pour dessiner une forme libre. Relâchez pour terminer.'}
                {tool === 'polygon' && '📐 Cliquez pour ajouter des points. Cliquez sur le point de départ rouge pour fermer la forme.'}
                {tool === 'rectangle' && '▬ Cliquez et glissez pour dessiner un rectangle.'}
                {tool === 'ellipse' && '⬭ Cliquez et glissez pour dessiner une ellipse ou un cercle.'}
              </div>
              
              {/* Drawing Canvas */}
              <div 
                className="border-2 border-stone-300 rounded-lg overflow-auto bg-stone-100"
                style={{ maxHeight: '450px' }}
              >
                <canvas
                  ref={canvasRef}
                  width={canvasWidth + RULER_SIZE}
                  height={canvasHeight + RULER_SIZE}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  onMouseLeave={handleMouseLeave}
                  className="cursor-crosshair"
                  style={{ display: 'block' }}
                />
              </div>
              
              <div className="mt-2 flex justify-between items-center text-xs text-stone-500">
                <div className="flex items-center gap-4">
                  <span>Formes: {shapes.length}</span>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showDimensions}
                      onChange={(e) => setShowDimensions(e.target.checked)}
                      className="rounded"
                    />
                    <span>Afficher les dimensions</span>
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  {mousePos && (
                    <span className="text-amber-600 font-medium">
                      📍 {Math.round(mousePos.x / CANVAS_SCALE)}m, {Math.round(mousePos.y / CANVAS_SCALE)}m
                    </span>
                  )}
                  {shapes.length > 0 && (
                    <span className="text-green-600 font-medium">
                      Taille finale: {getShapesBoundingBox().maxX}m × {getShapesBoundingBox().maxY}m
                    </span>
                  )}
                  <span>Éditeur: {EDITOR_SIZE}m × {EDITOR_SIZE}m</span>
                </div>
              </div>
            </div>
          )}

          {/* Info about custom shape */}
          {shape === 'custom' && shapes.length > 0 && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <h3 className="text-lg font-semibold text-green-800 mb-2">✅ Forme personnalisée prête</h3>
              <p className="text-sm text-green-700">
                Votre champ sera créé avec les dimensions: <strong>{getShapesBoundingBox().maxX}m × {getShapesBoundingBox().maxY}m</strong>
              </p>
              <p className="text-sm text-green-600 mt-1">
                Formes: {shapes.length}
              </p>
              <p className="text-xs text-green-500 mt-2">
                Taille des cellules: {CELL_SIZE}m × {CELL_SIZE}m
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-stone-200 px-6 py-4 flex justify-end gap-3 bg-stone-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-stone-600 hover:bg-stone-200 rounded-lg transition-colors"
          >
            Annuler
          </button>
          <button
            onClick={handleApply}
            className="px-6 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold transition-colors"
          >
            Appliquer
          </button>
        </div>
      </div>
    </div>
  );
}
