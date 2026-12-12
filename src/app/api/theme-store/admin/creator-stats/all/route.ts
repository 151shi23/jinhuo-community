export const dynamic = 'force-dynamic';

import { getAllCreators } from '../route';
import { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  return getAllCreators(request);
}
