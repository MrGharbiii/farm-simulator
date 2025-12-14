'use client';

import { useState, useMemo } from 'react';
import { PLANT_TYPES } from '@/types/farm';

interface AutofillPanelProps {
  fieldWidth: number;
  fieldHeight: number;
  onAutofill: (quantities: Record<string, number>) => void;
  onClose: () => void;
}

export default function AutofillPanel({ 
  fieldWidth, 
  fieldHeight, 
  onAutofill, 
  onClose 
}: AutofillPanelProps) {
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    Object.keys(PLANT_TYPES).forEach(key => {
      initial[key] = 0;
    });
    return initial;
  });

  const fieldArea = fieldWidth * fieldHeight;

  const { totalArea, plantCounts } = useMemo(() => {
    let total = 0;
    const counts: { type: string; count: number; area: number }[] = [];
    
    Object.entries(quantities).forEach(([type, count]) => {
      if (count > 0) {
        const plant = PLANT_TYPES[type];
        const plantArea = plant.width * plant.height * count;
        total += plantArea;
        counts.push({ type, count, area: plantArea });
      }
    });
    
    return { totalArea: total, plantCounts: counts };
  }, [quantities]);

  const capacityPercent = Math.min(100, (totalArea / fieldArea) * 100);
  const isOverCapacity = totalArea > fieldArea;

  const updateQuantity = (type: string, delta: number) => {
    setQuantities(prev => ({
      ...prev,
      [type]: Math.max(0, (prev[type] || 0) + delta)
    }));
  };

  const setQuantity = (type: string, value: number) => {
    setQuantities(prev => ({
      ...prev,
      [type]: Math.max(0, value)
    }));
  };

  const handleAutofill = () => {
    onAutofill(quantities);
  };

  const clearAll = () => {
    const cleared: Record<string, number> = {};
    Object.keys(PLANT_TYPES).forEach(key => {
      cleared[key] = 0;
    });
    setQuantities(cleared);
  };

  const totalPlants = Object.values(quantities).reduce((sum, q) => sum + q, 0);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">🪄 Remplissage Automatique</h2>
            <p className="text-green-100 text-sm">Spécifiez la quantité pour chaque type de plante</p>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white text-2xl font-bold w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/20"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {/* Field Info */}
          <div className="mb-4 p-3 bg-stone-100 rounded-lg">
            <p className="text-sm text-stone-600">
              <span className="font-medium">Taille du champ:</span> {fieldWidth}m × {fieldHeight}m = {fieldArea.toLocaleString()} m²
            </p>
          </div>

          {/* Plant Quantities */}
          <div className="space-y-3">
            {Object.entries(PLANT_TYPES).map(([key, plant]) => (
              <div 
                key={key}
                className="flex items-center gap-3 p-3 bg-stone-50 rounded-lg border border-stone-200"
              >
                <div className="text-2xl">{plant.icon}</div>
                <div className="flex-1">
                  <div className="font-medium text-stone-800">{plant.name}</div>
                  <div className="text-xs text-stone-500">
                    {plant.width}m × {plant.height}m = {plant.width * plant.height}m² chacun
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateQuantity(key, -1)}
                    disabled={quantities[key] <= 0}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-stone-200 hover:bg-stone-300 disabled:opacity-50 disabled:cursor-not-allowed font-bold text-stone-700"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={quantities[key]}
                    onChange={(e) => setQuantity(key, parseInt(e.target.value) || 0)}
                    className="w-16 text-center border border-stone-300 rounded-lg py-1 font-medium"
                  />
                  <button
                    onClick={() => updateQuantity(key, 1)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-green-500 hover:bg-green-600 text-white font-bold"
                  >
                    +
                  </button>
                  <button
                    onClick={() => updateQuantity(key, 10)}
                    className="px-2 py-1 text-xs bg-green-100 hover:bg-green-200 text-green-700 rounded font-medium"
                  >
                    +10
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Summary */}
          {totalPlants > 0 && (
            <div className="mt-6 p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200">
              <h3 className="font-semibold text-green-800 mb-2">📊 Résumé</h3>
              
              <div className="space-y-1 text-sm mb-3">
                {plantCounts.map(({ type, count, area }) => (
                  <div key={type} className="flex justify-between text-stone-600">
                    <span>{PLANT_TYPES[type].icon} {PLANT_TYPES[type].name} × {count}</span>
                    <span>{area.toLocaleString()} m²</span>
                  </div>
                ))}
                <div className="flex justify-between font-semibold text-stone-800 pt-2 border-t border-green-200">
                  <span>Total ({totalPlants} plantes)</span>
                  <span>{totalArea.toLocaleString()} m²</span>
                </div>
              </div>

              {/* Capacity Bar */}
              <div className="mb-2">
                <div className="flex justify-between text-xs text-stone-600 mb-1">
                  <span>Capacité du champ</span>
                  <span className={isOverCapacity ? 'text-red-600 font-medium' : ''}>
                    {capacityPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="h-3 bg-stone-200 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all ${isOverCapacity ? 'bg-red-500' : 'bg-green-500'}`}
                    style={{ width: `${Math.min(100, capacityPercent)}%` }}
                  />
                </div>
              </div>

              {isOverCapacity && (
                <p className="text-xs text-red-600 mt-2">
                  ⚠️ La surface totale dépasse la capacité du champ. Certaines plantes pourraient ne pas être placées.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-stone-200 px-6 py-4 flex justify-between items-center bg-stone-50">
          <button
            onClick={clearAll}
            className="px-4 py-2 text-stone-600 hover:text-stone-800 hover:bg-stone-200 rounded-lg transition-colors"
          >
            Tout effacer
          </button>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-stone-300 rounded-lg text-stone-700 hover:bg-stone-100"
            >
              Annuler
            </button>
            <button
              onClick={handleAutofill}
              disabled={totalPlants === 0}
              className="px-6 py-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg font-medium hover:from-green-600 hover:to-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
            >
              🪄 Remplir le champ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
