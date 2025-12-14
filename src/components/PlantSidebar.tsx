'use client';

import { PLANT_TYPES, PlantType } from '@/types/farm';

interface PlantSidebarProps {
  onDragStart: (plantType: string) => void;
}

export default function PlantSidebar({ onDragStart }: PlantSidebarProps) {
  const handleDragStart = (e: React.DragEvent, plantType: string) => {
    e.dataTransfer.setData('plantType', plantType);
    onDragStart(plantType);
  };

  return (
    <div className="w-64 flex-shrink-0 bg-amber-50 border-r-4 border-amber-800 p-4 h-screen overflow-y-auto">
      <h2 className="text-2xl font-bold text-amber-900 mb-2 flex items-center gap-2">
        🌱 Plantes
      </h2>
      <p className="text-sm text-amber-700 mb-4">
        Glissez les plantes sur votre champ
      </p>
      
      <div className="space-y-3">
        {Object.values(PLANT_TYPES).map((plant: PlantType) => (
          <div
            key={plant.id}
            draggable
            onDragStart={(e) => handleDragStart(e, plant.id)}
            className="bg-white rounded-lg p-3 shadow-md border-2 border-amber-200 
                       cursor-grab active:cursor-grabbing hover:border-amber-400 
                       hover:shadow-lg transition-all duration-200"
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl">{plant.icon}</span>
              <div>
                <h3 className="font-semibold text-amber-900">{plant.name}</h3>
                <p className="text-xs text-amber-600">
                  Espace: {plant.width}m × {plant.height}m
                </p>
              </div>
            </div>
            <div 
              className="mt-2 h-2 rounded-full"
              style={{ backgroundColor: plant.color }}
            />
          </div>
        ))}
      </div>

      <div className="mt-6 p-3 bg-amber-100 rounded-lg">
        <h3 className="font-semibold text-amber-800 text-sm">💡 Conseils</h3>
        <ul className="text-xs text-amber-700 mt-2 space-y-1">
          <li>• Glissez-déposez les plantes sur le champ</li>
          <li>• Clic droit sur une plante pour la gérer</li>
          <li>• Chaque plante a besoin de son espace</li>
        </ul>
      </div>
    </div>
  );
}
