import Taro from '@tarojs/taro';
import { authAPI, cartAPI } from '../services/api';

export interface LoginUser {
  id: number;
  nickname: string;
  avatar: string;
  role: number;
  store_id?: number | null;
  is_new?: boolean;
}

let pendingLogin: Promise<LoginUser> | null = null;

/**
 * 微信一键登录：wx.login 换 code -> 后端换 openid -> 存 token -> 合并游客购物车。
 * 并发调用时复用同一个请求，避免重复登录。
 */
export function wechatLogin(): Promise<LoginUser> {
  if (pendingLogin) return pendingLogin;

  pendingLogin = (async () => {
    const { code } = await Taro.login();
    if (!code) throw new Error('微信登录失败');

    const data = await authAPI.wechatLogin({ code });
    Taro.setStorageSync('token', data.token);
    Taro.setStorageSync('user', data.user);

    await mergeLocalCart();

    let user = data.user as LoginUser;
    // 首次登录时给一个可跳过的昵称设置，方便大厨认出是谁点的
    if (data.is_new && (!user.nickname || user.nickname === '微信用户')) {
      user = await promptNickname(user);
      Taro.setStorageSync('user', user);
    }
    return user;
  })();

  return pendingLogin.finally(() => {
    pendingLogin = null;
  });
}

/** 把游客期间存在本地的购物车写入服务端（本地数量为准） */
async function mergeLocalCart() {
  const local: any[] = Taro.getStorageSync('cart_items') || [];
  if (!Array.isArray(local) || local.length === 0) return;

  for (const item of local) {
    if (!item?.dish_id) continue;
    try {
      // add 保证记录存在，update 以本地数量为准，避免重复累加
      await cartAPI.addToCart(item.dish_id, item.quantity || 1);
      await cartAPI.updateCart(item.dish_id, item.quantity || 1);
    } catch (_) {
      // 单个菜品失败（如下架）不阻塞登录
    }
  }
}

/** 首次登录后可选设置昵称，跳过也没关系 */
async function promptNickname(user: LoginUser): Promise<LoginUser> {
  const res: any = await new Promise((resolve) => {
    Taro.showModal({
      title: '让大厨认出你',
      content: '留个昵称吧？大厨看到预约就知道是你啦，不设置也没关系。',
      editable: true,
      placeholderText: '你的昵称',
      confirmText: '好',
      cancelText: '先不设',
      success: resolve,
      fail: () => resolve({ confirm: false })
    } as any);
  });

  const nickname = (res?.content || '').trim();
  if (!res?.confirm || !nickname) return user;

  try {
    const updated = await authAPI.updateUserInfo({ nickname });
    return { ...user, ...updated };
  } catch (_) {
    return user;
  }
}

/** 确保已登录：未登录时给出明确的微信登录入口，返回是否登录成功 */
export async function ensureLogin(): Promise<boolean> {
  if (Taro.getStorageSync('token')) return true;

  const res = await Taro.showModal({
    title: '微信登录',
    content: '登录后就能提交预约，也能在“我的预约”里查看记录。',
    confirmText: '微信登录',
    cancelText: '再想想'
  });
  if (!res.confirm) return false;

  try {
    await wechatLogin();
    return true;
  } catch (_) {
    return false;
  }
}
