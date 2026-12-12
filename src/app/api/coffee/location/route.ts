export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';

/**
 * IP 定位 API
 * 通过 IP 地址获取用户大致位置，用于瑞幸门店搜索
 * 主数据源: ip-api.com (免费、无需 Key、直接返回经纬度)
 * 备用数据源: 360 IP API
 */

interface IpApiResult {
  status: string;
  country: string;
  regionName: string;
  city: string;
  lat: number;
  lon: number;
  query: string;
}

interface Location360Result {
  ip: string;
  location: string;
}

// 城市名到坐标的映射（用于 360 API 回退时匹配）
const CITY_COORDS: Record<string, { lng: number; lat: number }> = {
  '北京': { lng: 116.407526, lat: 39.90403 },
  '上海': { lng: 121.473701, lat: 31.230416 },
  '广州': { lng: 113.264385, lat: 23.129112 },
  '深圳': { lng: 114.057868, lat: 22.543099 },
  '杭州': { lng: 120.153576, lat: 30.287459 },
  '成都': { lng: 104.065735, lat: 30.659462 },
  '武汉': { lng: 114.305393, lat: 30.593099 },
  '南京': { lng: 118.796877, lat: 32.060255 },
  '重庆': { lng: 106.551556, lat: 29.563009 },
  '西安': { lng: 108.939621, lat: 34.343147 },
  '长沙': { lng: 112.938814, lat: 28.228209 },
  '厦门': { lng: 118.089425, lat: 24.479834 },
  '苏州': { lng: 120.585315, lat: 31.298886 },
  '天津': { lng: 117.190186, lat: 39.125596 },
  '郑州': { lng: 113.625368, lat: 34.746611 },
  '青岛': { lng: 120.382639, lat: 36.067082 },
  '大连': { lng: 121.614682, lat: 38.914003 },
  '福州': { lng: 119.296494, lat: 26.074508 },
  '合肥': { lng: 117.227239, lat: 31.820587 },
  '昆明': { lng: 102.832891, lat: 25.038924 },
};

function matchCity(locationStr: string): { city: string; lng: number; lat: number } | null {
  for (const [name, coords] of Object.entries(CITY_COORDS)) {
    if (locationStr.includes(name)) {
      return { city: name, ...coords };
    }
  }
  return null;
}

export async function GET() {
  // 主数据源: ip-api.com
  try {
    const res = await fetch('http://ip-api.com/json/?lang=zh-CN', {
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const data = (await res.json()) as IpApiResult;
      if (data.status === 'success' && data.lat && data.lon) {
        return NextResponse.json({
          success: true,
          ip: data.query,
          city: data.city || data.regionName || '未知',
          lng: data.lon,
          lat: data.lat,
          rawLocation: `${data.country} ${data.regionName} ${data.city}`,
        });
      }
    }
  } catch {
    // ip-api.com failed, try fallback
  }

  // 备用数据源: 360 IP API
  try {
    const res = await fetch('http://ip.360.cn/IPShare/info', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'http://ip.360.cn/',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const text = await res.text();
      let data: Location360Result;
      try {
        data = JSON.parse(text) as Location360Result;
      } catch {
        return NextResponse.json({ success: false, error: '无法解析定位数据' });
      }

      if (data.location) {
        const parts = data.location.split('\t');
        const cityPart = parts[0] || '';
        const matched = matchCity(cityPart);

        if (matched) {
          return NextResponse.json({
            success: true,
            ip: data.ip,
            city: matched.city,
            lng: matched.lng,
            lat: matched.lat,
            rawLocation: data.location,
          });
        }
      }
    }
  } catch {
    // 360 API also failed
  }

  return NextResponse.json({
    success: false,
    error: '无法获取位置信息，请手动选择城市',
  });
}
