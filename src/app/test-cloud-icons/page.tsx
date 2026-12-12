'use client';

import { CloudIcons, CloudNames, type CloudPlatformType } from '@/components/cloud-icons';
import { parseCloudLinksFromText } from '@/lib/cloud-link-parser';

const testLinks = [
  'https://niucow.com/s/123456 提取码:abc1',
  'https://www.aliyundrive.com/s/abcdef 提取码:xyz2',
  'https://flash.qq.com/123 提取码:test3',
  'https://pan.baidu.com/s/1abc2d 提取码:9999',
  'https://www.quark.cn/s/12345 提取码:abcd',
  'https://www.123pan.com/s/xxxxx 提取码:1234',
  'https://lanzou123.com/abcdef 提取码:8888',
  'https://github.com/user/repo 提取码:git1',
  'https://www.lanzouz.com/123456 提取码:lanz',
];

export default function TestCloudIconsPage() {
  return (
    <div className="min-h-screen bg-[#23272f] p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-center">云盘图标测试</h1>

        {/* 所有图标展示 */}
        <div className="lg-card rounded-xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">所有云盘图标</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {(Object.keys(CloudNames) as CloudPlatformType[]).map((platform) => {
              const IconComponent = CloudIcons[platform];
              return (
                <div key={platform} className="flex flex-col items-center p-4 border rounded-lg hover:bg-[#0f1117]">
                  <div className="w-16 h-16 mb-2">
                    <IconComponent className="w-full h-full" />
                  </div>
                  <span className="text-sm font-medium text-center">{CloudNames[platform]}</span>
                  <span className="text-xs text-[#9ca3af] mt-1">{platform}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 链接识别测试 */}
        <div className="lg-card rounded-xl p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">链接识别测试</h2>
          <div className="space-y-4">
            {testLinks.map((linkText, index) => {
              const parsedLinks = parseCloudLinksFromText(linkText);
              return (
                <div key={index} className="border rounded-lg p-4">
                  <div className="text-sm text-[#9ca3af] mb-2">
                    <strong>测试文本:</strong> {linkText}
                  </div>
                  {parsedLinks.length > 0 ? (
                    <div className="space-y-2">
                      {parsedLinks.map((link, linkIndex) => {
                        const IconComponent = CloudIcons[link.platform];
                        return (
                          <div key={linkIndex} className="flex items-center gap-3 bg-blue-500/10 p-3 rounded-lg">
                            <IconComponent className="w-8 h-8 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-semibold">{CloudNames[link.platform]}</div>
                              <div className="text-xs text-[#9ca3af] truncate">{link.url}</div>
                              {link.extractionCode && (
                                <div className="text-xs font-mono bg-yellow-500/15 px-2 py-1 rounded inline-block mt-1">
                                  提取码: {link.extractionCode}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-sm text-red-500">未识别到云盘链接</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 测试说明 */}
        <div className="bg-blue-500/10 rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-2">使用说明</h2>
          <ul className="list-disc list-inside text-sm text-[#e5e7eb] space-y-1">
            <li>在帖子内容中输入云盘链接，系统会自动识别</li>
            <li>支持格式：<code>链接 提取码:xxxx</code></li>
            <li>目前支持的云盘平台：{Object.values(CloudNames).join('、')}</li>
            <li>访问 /test-cloud-icons 可查看本测试页面</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
