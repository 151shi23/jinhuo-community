import iconsData from './icons.json';

interface MCIcon {
  name: string;
  id: string;
  type: string;
  category: string;
  section: string;
  url: string;
}

const icons = iconsData as MCIcon[];

// Build search index
const searchIndex = icons.map(icon => ({
  ...icon,
  searchKey: `${icon.name} ${icon.id} ${icon.category} ${icon.section}`.toLowerCase(),
}));

export function searchMCIcons(query: string, limit: number = 20): MCIcon[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];

  const terms = q.split(/\s+/);

  // Score-based search
  const scored = searchIndex
    .map(icon => {
      let score = 0;
      for (const term of terms) {
        if (icon.name.toLowerCase() === term) score += 100;
        else if (icon.name.toLowerCase().includes(term)) score += 50;
        if (icon.id.toLowerCase().includes(term)) score += 40;
        if (icon.category.toLowerCase().includes(term)) score += 20;
        if (icon.section.toLowerCase().includes(term)) score += 10;
      }
      return { icon, score };
    })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(r => r.icon);
}

export function getIconById(id: string): MCIcon | undefined {
  return icons.find(i => i.id === id || i.id === `minecraft:${id}`);
}

export function getIconsByCategory(category: string, limit: number = 30): MCIcon[] {
  const q = category.toLowerCase();
  return icons
    .filter(i => i.category.toLowerCase().includes(q) || i.section.toLowerCase().includes(q))
    .slice(0, limit);
}

export type { MCIcon };
