import Taro from '@tarojs/taro';
import { API_ORIGIN } from '../config/env';

// 服务器基础地址（不含 /api）
const SERVER_BASE = API_ORIGIN;

// 获取完整图片 URL
export function getImageUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${SERVER_BASE}${path}`;
}

// 获取用户登录状态
export function getToken(): string {
  return Taro.getStorageSync('token') || '';
}

// 检查是否已登录
export function isLoggedIn(): boolean {
  return !!getToken();
}

// 清除登录状态（开发调试用）
export function clearAuth() {
  Taro.removeStorageSync('token');
  Taro.removeStorageSync('user');
}

// 格式化金额
export function formatPrice(price: number): string {
  return `¥${(Number(price) || 0).toFixed(2)}`;
}

// 预约状态文本
export function getOrderStatusText(status: number): string {
  const map: Record<number, string> = {
    0: '待确认',
    1: '待确认',
    2: '准备中',
    3: '已完成',
    4: '已取消'
  };
  return map[status] || '未知';
}

// 用户端预约状态文本（对朋友友好的描述）
export function getUserOrderStatusText(status: number): string {
  const map: Record<number, string> = {
    0: '等大厨确认',
    1: '等大厨确认',
    2: '大厨正在做',
    3: '开饭了',
    4: '已取消'
  };
  return map[status] || '未知';
}

// 订单状态颜色
export function getOrderStatusColor(status: number): string {
  const map: Record<number, string> = {
    0: '#8DB580',
    1: '#E6A23C',
    2: '#2196f3',
    3: '#4caf50',
    4: '#999'
  };
  return map[status] || '#999';
}
