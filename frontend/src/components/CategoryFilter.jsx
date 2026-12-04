import { useStore } from '../context/StoreContext';

const categories = [
  ['All', 'All'],
];

export default function CategoryFilter({ category, setCategory, diet, setDiet }) {
  const { categories: availableCategories } = useStore();
  const knownCategories = new Set(categories.map(([value]) => value));
  const categoryOptions = [
    ...categories,
    ...availableCategories
      .filter((value) => !knownCategories.has(value))
      .map((value) => [value, value]),
  ];

  return (
    <>
      <div className="diet-filters" role="group" aria-label="Dietary filters">
        {[
          ['all', 'Everything'],
          ['veg', <><span className="veg-mark" />Veg</>],
          ['non-veg', <><span className="nonveg-mark" />Non-veg</>],
        ].map(([value, label]) => (
          <button key={value} className={`diet-chip${diet === value ? ' active' : ''}`} type="button"
            aria-pressed={diet === value} onClick={() => setDiet(value)}>{label}</button>
        ))}
      </div>
      <div className="category-list" role="group" aria-label="Filter menu by category">
        {categoryOptions.map(([value, label]) => (
          <button key={value} className={`category-chip${category === value ? ' active' : ''}`} type="button"
            aria-pressed={category === value} onClick={() => setCategory(value)}>{label}</button>
        ))}
      </div>
    </>
  );
}
