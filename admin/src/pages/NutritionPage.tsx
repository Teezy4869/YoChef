import { useState } from 'react';

import { btn } from '@/features/nutrition/utils/form';
import { IngredientsTab } from '@/features/nutrition/components/IngredientsTab';
import { UnitsTab } from '@/features/nutrition/components/UnitsTab';
import { RecipesTab } from '@/features/nutrition/components/RecipesTab';

/** Ingredient mappings (USDA), unit conversions and recipe results; all official values need verification. */
export function NutritionPage() {
  const [tab, setTab] = useState<'ingredients' | 'units' | 'recipes'>('ingredients');
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Dinh dưỡng</h1>
      <p className="text-sm text-slate-600">
        Giá trị chỉ được tính và công bố khi nguyên liệu, quy đổi và kết quả đều đã xác minh. Giá trị chưa rõ hiện là “—”, không phải 0.
      </p>
      <div role="tablist" className="flex gap-2">
        {([['ingredients', 'Nguyên liệu'], ['units', 'Quy đổi đơn vị'], ['recipes', 'Công thức']] as const).map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`${btn} ${tab === t ? 'bg-orange-700 text-white' : 'border border-slate-300'}`} onClick={() => setTab(t)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'ingredients' ? <IngredientsTab /> : tab === 'units' ? <UnitsTab /> : <RecipesTab />}
    </section>
  );
}
