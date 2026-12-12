/**
 * 检查功能限制 API
 * GET /api/restrictions/check?userId=xxx&featureType=xxx
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { checkRestriction, checkMultipleRestrictions, FEATURE_NAMES } from '@/lib/aegis-restrictions';
import { FEATURE_TYPES, type FeatureType } from '@/lib/aegis-schema';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const featureType = searchParams.get('featureType');
    const featureTypes = searchParams.get('featureTypes'); // 逗号分隔

    if (!userId) {
      return NextResponse.json(
        { error: '缺少 userId 参数' },
        { status: 400 }
      );
    }

    // 批量检查多个功能
    if (featureTypes) {
      const types = featureTypes.split(',').filter(t => 
        Object.values(FEATURE_TYPES).includes(t as FeatureType)
      ) as FeatureType[];

      if (types.length === 0) {
        return NextResponse.json(
          { error: '无效的功能类型' },
          { status: 400 }
        );
      }

      const results = await checkMultipleRestrictions(Number(userId), types);
      
      return NextResponse.json({
        success: true,
        userId: Number(userId),
        restrictions: results,
      });
    }

    // 检查单个功能
    if (!featureType) {
      return NextResponse.json(
        { error: '缺少 featureType 参数，或使用 featureTypes 批量检查' },
        { status: 400 }
      );
    }

    if (!Object.values(FEATURE_TYPES).includes(featureType as FeatureType)) {
      return NextResponse.json(
        { error: `无效的功能类型，可选值: ${Object.values(FEATURE_TYPES).join(', ')}` },
        { status: 400 }
      );
    }

    const result = await checkRestriction(Number(userId), featureType as FeatureType);

    return NextResponse.json({
      success: true,
      userId: Number(userId),
      featureType,
      featureName: FEATURE_NAMES[featureType as FeatureType],
      ...result,
    });
  } catch (error) {
    console.error('[API] 检查功能限制失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}
