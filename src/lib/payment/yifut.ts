/**
 * 易付通 V2 支付工具
 * 支持 RSA-SHA256 签名/验签、页面跳转支付、统一下单、订单查询
 */

const YIFUT_BASE_URL = 'https://www.yifut.com/api/pay';
const YIFUT_MERCHANT_BASE_URL = 'https://www.yifut.com/api/merchant';

// 从环境变量获取配置
function getConfig() {
  return {
    pid: parseInt(process.env.YIFUT_PID || '0'),
    privateKey: process.env.YIFUT_MERCHANT_PRIVATE_KEY || '',
    publicKey: process.env.YIFUT_PLATFORM_PUBLIC_KEY || '',
    notifyUrl: process.env.YIFUT_NOTIFY_URL || '',
    returnUrl: process.env.YIFUT_RETURN_URL || '',
  };
}

/**
 * RSA-SHA256 签名
 * 1. 获取所有非空参数（排除 sign、sign_type）
 * 2. 按 ASCII 升序排序
 * 3. 拼接成 key1=value1&key2=value2...
 * 4. 使用商户私钥签名
 */
async function sign(params: Record<string, string>, privateKey: string): Promise<string> {
  const crypto = await import('crypto');

  const sortedKeys = Object.keys(params)
    .filter(k => k !== 'sign' && k !== 'sign_type' && params[k] !== '' && params[k] != null)
    .sort();

  const signStr = sortedKeys.map(k => `${k}=${params[k]}`).join('&');

  const sign = crypto
    .createSign('RSA-SHA256')
    .update(signStr, 'utf8')
    .sign(formatPrivateKey(privateKey), 'base64');

  return sign;
}

/**
 * RSA-SHA256 验签
 */
async function verify(params: Record<string, string>, signValue: string, publicKey: string): Promise<boolean> {
  try {
    const crypto = await import('crypto');

    const sortedKeys = Object.keys(params)
      .filter(k => k !== 'sign' && k !== 'sign_type' && params[k] !== '' && params[k] != null)
      .sort();

    const signStr = sortedKeys.map(k => `${k}=${params[k]}`).join('&');

    return crypto
      .createVerify('RSA-SHA256')
      .update(signStr, 'utf8')
      .verify(formatPublicKey(publicKey), signValue, 'base64');
  } catch (error) {
    console.error('验签失败:', error);
    return false;
  }
}

/**
 * 格式化私钥（补全 PEM 头尾，按64字符换行）
 */
function formatPrivateKey(key: string): string {
  // 去除已有头尾和空白
  let cleanKey = key
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/-----BEGIN RSA PRIVATE KEY-----/g, '')
    .replace(/-----END RSA PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  
  // 每64字符换行
  const lines = cleanKey.match(/.{1,64}/g) || [];
  return `-----BEGIN PRIVATE KEY-----\n${lines.join('\n')}\n-----END PRIVATE KEY-----`;
}

/**
 * 格式化公钥（补全 PEM 头尾，按64字符换行）
 */
function formatPublicKey(key: string): string {
  let cleanKey = key
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '');
  
  const lines = cleanKey.match(/.{1,64}/g) || [];
  return `-----BEGIN PUBLIC KEY-----\n${lines.join('\n')}\n-----END PUBLIC KEY-----`;
}

/**
 * 生成10位时间戳
 */
function getTimestamp(): string {
  return Math.floor(Date.now() / 1000).toString();
}

/**
 * 生成商户订单号
 */
export function generateOrderNo(): string {
  const now = new Date();
  const timestamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join('');
  const random = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
  return `FC${timestamp}${random}`;
}

/**
 * 页面跳转支付
 * 构造支付表单参数，前端可直接用来提交表单跳转
 */
export async function createSubmitPayment(params: {
  outTradeNo: string;
  type: string;    // alipay / wxpay / qqpay
  name: string;
  money: string;
  notifyUrl?: string;
  returnUrl?: string;
  param?: string;
}): Promise<{ url: string; params: Record<string, string> }> {
  const config = getConfig();
  const timestamp = getTimestamp();

  const requestParams: Record<string, string> = {
    pid: String(config.pid),
    type: params.type,
    out_trade_no: params.outTradeNo,
    notify_url: params.notifyUrl || config.notifyUrl,
    return_url: params.returnUrl || config.returnUrl,
    name: params.name,
    money: params.money,
    timestamp,
    sign_type: 'RSA',
  };

  if (params.param) {
    requestParams.param = params.param;
  }

  // 签名
  requestParams.sign = await sign(requestParams, config.privateKey);

  return {
    url: `${YIFUT_BASE_URL}/submit`,
    params: requestParams,
  };
}

/**
 * 统一下单
 * 后端发起，返回支付二维码链接、跳转URL等
 */
export async function createPayment(params: {
  method: string;   // web / jump / jsapi / app / scan / applet
  device?: string;  // pc / mobile / qq / wechat / alipay
  type: string;     // alipay / wxpay / qqpay
  outTradeNo: string;
  name: string;
  money: string;
  clientip: string;
  notifyUrl?: string;
  returnUrl?: string;
  param?: string;
  subOpenid?: string;
  subAppid?: string;
  authCode?: string;
}): Promise<{
  code: number;
  msg?: string;
  tradeNo?: string;
  payType?: string;
  payInfo?: string;
  timestamp?: string;
  sign?: string;
}> {
  const config = getConfig();
  const timestamp = getTimestamp();

  const requestParams: Record<string, string> = {
    pid: String(config.pid),
    method: params.method,
    type: params.type,
    out_trade_no: params.outTradeNo,
    notify_url: params.notifyUrl || config.notifyUrl,
    return_url: params.returnUrl || config.returnUrl,
    name: params.name,
    money: params.money,
    clientip: params.clientip,
    timestamp,
    sign_type: 'RSA',
  };

  if (params.device) requestParams.device = params.device;
  if (params.param) requestParams.param = params.param;
  if (params.subOpenid) requestParams.sub_openid = params.subOpenid;
  if (params.subAppid) requestParams.sub_appid = params.subAppid;
  if (params.authCode) requestParams.auth_code = params.authCode;

  requestParams.sign = await sign(requestParams, config.privateKey);

  // 发起请求
  const response = await fetch(`${YIFUT_BASE_URL}/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(requestParams).toString(),
  });

  const result = await response.json();

  // 验签返回数据
  if (result.sign && result.code === 0) {
    const { sign: returnSign, sign_type, ...verifyParams } = result;
    const filteredParams: Record<string, string> = {};
    for (const [k, v] of Object.entries(verifyParams)) {
      if (v !== '' && v != null && typeof v !== 'object') {
        filteredParams[k] = String(v);
      }
    }
    const isValid = await verify(filteredParams, returnSign, config.publicKey);
    if (!isValid) {
      console.error('统一下单返回数据验签失败');
    }
  }

  return result;
}

/**
 * 订单查询
 */
export async function queryPayment(params: {
  tradeNo?: string;
  outTradeNo?: string;
}): Promise<Record<string, any>> {
  const config = getConfig();
  const timestamp = getTimestamp();

  if (!params.tradeNo && !params.outTradeNo) {
    throw new Error('tradeNo 和 outTradeNo 至少传一个');
  }

  const requestParams: Record<string, string> = {
    pid: String(config.pid),
    timestamp,
    sign_type: 'RSA',
  };

  if (params.tradeNo) requestParams.trade_no = params.tradeNo;
  if (params.outTradeNo) requestParams.out_trade_no = params.outTradeNo;

  requestParams.sign = await sign(requestParams, config.privateKey);

  const response = await fetch(`${YIFUT_BASE_URL}/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(requestParams).toString(),
  });

  return response.json();
}

/**
 * 验证异步通知签名
 * 用于 notify_url 回调验签
 */
export async function verifyNotify(params: Record<string, string>): Promise<boolean> {
  const config = getConfig();
  const signValue = params.sign;

  if (!signValue) return false;

  // 检查交易状态
  if (params.trade_status !== 'TRADE_SUCCESS') return false;

  return await verify(params, signValue, config.publicKey);
}

/**
 * 关闭订单
 */
export async function closePayment(params: {
  tradeNo?: string;
  outTradeNo?: string;
}): Promise<Record<string, any>> {
  const config = getConfig();
  const timestamp = getTimestamp();

  if (!params.tradeNo && !params.outTradeNo) {
    throw new Error('tradeNo 和 outTradeNo 至少传一个');
  }

  const requestParams: Record<string, string> = {
    pid: String(config.pid),
    timestamp,
    sign_type: 'RSA',
  };

  if (params.tradeNo) requestParams.trade_no = params.tradeNo;
  if (params.outTradeNo) requestParams.out_trade_no = params.outTradeNo;

  requestParams.sign = await sign(requestParams, config.privateKey);

  const response = await fetch(`${YIFUT_BASE_URL}/close`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(requestParams).toString(),
  });

  return response.json();
}
