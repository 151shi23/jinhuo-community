export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import iconsData from '@/lib/mc-data/icons.json';

interface MCIcon {
  name: string;
  id: string;
  type: string;
  category: string;
  section: string;
  url: string;
}

const icons = iconsData as MCIcon[];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const search = searchParams.get('search');

  let filtered = icons;

  if (category) {
    const cat = category.toLowerCase();
    filtered = icons.filter(i =>
      i.category.toLowerCase() === cat ||
      i.section.toLowerCase() === cat
    );
  }

  if (search) {
    const q = search.toLowerCase().trim();
    const terms = q.split(/\s+/);
    filtered = filtered
      .map(icon => {
        let score = 0;
        const searchKey = `${icon.name} ${icon.id} ${icon.category}`.toLowerCase();
        for (const term of terms) {
          if (icon.name.toLowerCase() === term) score += 100;
          else if (icon.name.toLowerCase().includes(term)) score += 50;
          if (icon.id.toLowerCase().includes(term)) score += 40;
          if (searchKey.includes(term)) score += 10;
        }
        return { icon, score };
      })
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(r => r.icon);
  }

  // Group by section and category
  const grouped: Record<string, Record<string, MCIcon[]>> = {};
  for (const icon of filtered) {
    const section = icon.section || '其他';
    const cat = icon.category || '未分类';
    if (!grouped[section]) grouped[section] = {};
    if (!grouped[section][cat]) grouped[section][cat] = [];
    grouped[section][cat].push(icon);
  }

  // Get all unique sections and categories for navigation
  const sections = Object.keys(grouped).sort();
  const categories: Record<string, string[]> = {};
  for (const section of sections) {
    categories[section] = Object.keys(grouped[section]).sort();
  }

  return NextResponse.json({
    success: true,
    total: filtered.length,
    sections,
    categories,
    grouped,
  });
}
