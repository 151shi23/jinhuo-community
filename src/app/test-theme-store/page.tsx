'use client';

import { useEffect, useState } from 'react';

export default function TestThemeStorePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const testData = async () => {
      try {
        console.log('开始测试API...');
        const response = await fetch('/api/theme-store');
        const json = await response.json();
        console.log('API响应:', json);
        setData(json);
      } catch (error) {
        console.error('测试失败:', error);
      } finally {
        setLoading(false);
      }
    };
    testData();
  }, []);

  return (
    <div className="min-h-screen p-8">
      <h1 className="text-2xl font-bold mb-4">主题商店测试页面</h1>
      
      {loading && <p>加载中...</p>}
      
      {data && (
        <div className="space-y-4">
          <div className="bg-green-500/15 p-4 rounded">
            <p><strong>API状态:</strong> {data.success ? '成功' : '失败'}</p>
          </div>
          
          <div className="bg-blue-500/15 p-4 rounded">
            <p><strong>主题数量:</strong> {data.themes?.length || 0}</p>
            <p><strong>字体数量:</strong> {data.fontSizes?.length || 0}</p>
          </div>
          
          {data.themes && data.themes.length > 0 && (
            <div className="bg-purple-500/15 p-4 rounded">
              <h2 className="font-bold mb-2">前3个主题:</h2>
              <ul>
                {data.themes.slice(0, 3).map((theme: any) => (
                  <li key={theme.id}>
                    {theme.name} - {theme.price}🔥币
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
