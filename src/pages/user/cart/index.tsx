import { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, Input, Picker } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { cartAPI, orderAPI } from '../../../services/api';
import { ensureLogin } from '../../../utils/auth';
import { getImageUrl } from '../../../utils';
import SafeImage from '../../../components/SafeImage';
import { useNavBarHeight } from '../../../hooks/useNavBarHeight';
import './index.scss';

interface CartItem {
  dish_id: number; name: string; image: string; price: number; quantity: number;
  stock?: number;
}

function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function Cart() {
  const storeTopMargin = useNavBarHeight();

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [isMerchant, setIsMerchant] = useState(false);

  const today = formatDate(new Date());
  const [mealDate, setMealDate] = useState(() => {
    const d = new Date();
    if (d.getHours() >= 17) d.setDate(d.getDate() + 1);
    return formatDate(d);
  });
  const [mealTime, setMealTime] = useState('18:00');
  const [guestCount, setGuestCount] = useState(2);
  const [remark, setRemark] = useState('');

  const totalCount = useMemo(() => cartItems.reduce((s, i) => s + i.quantity, 0), [cartItems]);

  useEffect(() => {
    loadPageData();
  }, []);

  useDidShow(() => {
    loadPageData();
  });

  function loadPageData() {
    const user = Taro.getStorageSync('user');
    if (Taro.getStorageSync('token') && user?.role === 1) {
      setIsMerchant(true);
      return;
    }
    setIsMerchant(false);
    loadCart();
  }

  function syncToStorage(items: CartItem[]) {
    Taro.setStorageSync('cart_items', items);
  }

  async function loadCart() {
    // 先从本地存储加载，确保切换 tab 时能立即看到数据
    const localCart = Taro.getStorageSync('cart_items') || [];
    if (localCart.length > 0) {
      setCartItems(localCart);
    }

    // 游客的已选菜品只存在本地，不请求服务端
    if (!Taro.getStorageSync('token')) return;

    // 再异步从服务端同步
    try {
      const items = await cartAPI.getCart();
      const mapped = items.map(item => ({
        dish_id: item.dish_id, name: item.name, image: item.image,
        price: item.price, quantity: item.quantity, stock: item.stock
      }));
      setCartItems(mapped);
      syncToStorage(mapped);
    } catch (err) {
      // 服务端失败，本地存储已加载
    }
  }

  async function updateQuantity(dishId: number, delta: number) {
    const items = [...cartItems];
    const idx = items.findIndex(i => i.dish_id === dishId);
    if (idx < 0) return;

    const newQty = items[idx].quantity + delta;
    if (newQty <= 0) {
      items.splice(idx, 1);
    } else {
      items[idx].quantity = newQty;
    }
    setCartItems(items);
    syncToStorage(items);

    if (Taro.getStorageSync('token')) {
      try {
        await cartAPI.updateCart(dishId, newQty <= 0 ? 0 : newQty);
      } catch (e) {}
    }
  }

  function changeGuests(delta: number) {
    setGuestCount(prev => Math.min(20, Math.max(1, prev + delta)));
  }

  async function submitOrder() {
    if (cartItems.length === 0) {
      Taro.showToast({ title: '还没有选菜', icon: 'none' });
      return;
    }

    const mealTimeValue = `${mealDate} ${mealTime}:00`;
    if (new Date(mealTimeValue.replace(/-/g, '/')) <= new Date()) {
      Taro.showToast({ title: '请选择晚于当前时间的用餐时间', icon: 'none' });
      return;
    }

    setSubmitting(true);
    try {
      // 未登录时给一个明确的微信登录入口，登录后自动合并本地已选菜品
      if (!Taro.getStorageSync('token')) {
        const ok = await ensureLogin();
        if (!ok) return;
      }

      await orderAPI.createOrder({
        items: cartItems.map(i => ({ dish_id: i.dish_id, quantity: i.quantity })),
        meal_time: mealTimeValue,
        guest_count: guestCount,
        remark
      });

      setCartItems([]);
      Taro.removeStorageSync('cart_items');
      Taro.showToast({ title: '预约已提交，等大厨确认', icon: 'success', duration: 1500 });
      setTimeout(() => {
        Taro.switchTab({ url: '/pages/user/orders/index' });
      }, 800);
    } catch (err) {
      console.error('提交预约失败:', err);
    } finally {
      setSubmitting(false);
    }
  }

  if (isMerchant) {
    return (
      <View className='role-notice'>
        <Text className='role-notice-icon'>🏠</Text>
        <Text className='role-notice-title'>当前是大厨身份</Text>
        <Text className='role-notice-desc'>请前往“我的”页面管理菜单</Text>
        <View className='role-notice-btn' onClick={() => Taro.switchTab({ url: '/pages/user/profile/index' })}>
          前往“我的”
        </View>
      </View>
    );
  }

  return (
    <View className='cart-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
      <View className='custom-nav' style={{ height: storeTopMargin }}>
        <Text className='custom-nav-title'>已选菜品</Text>
      </View>

      {cartItems.length > 0 && (
        <View className='cart-content' style={{ maxHeight: `calc(100vh - ${storeTopMargin}px - 80px - 24px)` }}>
          <View className='reserve-card'>
            <Text className='reserve-title'>开饭安排</Text>
            <View className='reserve-row'>
              <Text className='reserve-label'>哪天来</Text>
              <Picker mode='date' value={mealDate} start={today} onChange={e => setMealDate(e.detail.value)}>
                <Text className='reserve-value'>{mealDate}</Text>
              </Picker>
            </View>
            <View className='reserve-row'>
              <Text className='reserve-label'>几点来</Text>
              <Picker mode='time' value={mealTime} onChange={e => setMealTime(e.detail.value)}>
                <Text className='reserve-value'>{mealTime}</Text>
              </Picker>
            </View>
            <View className='reserve-row'>
              <Text className='reserve-label'>几个人</Text>
              <View className='guest-stepper'>
                <Text className='stepper-btn' onClick={() => changeGuests(-1)}>－</Text>
                <Text className='stepper-value'>{guestCount} 人</Text>
                <Text className='stepper-btn' onClick={() => changeGuests(1)}>＋</Text>
              </View>
            </View>
            <View className='reserve-row'>
              <Text className='reserve-label'>备注</Text>
              <Input
                className='reserve-input'
                placeholder='口味、忌口等（选填）'
                maxlength={100}
                value={remark}
                onInput={e => setRemark(e.detail.value)}
              />
            </View>
          </View>

          <Text className='section-label'>已选菜品</Text>
          <ScrollView className='cart-list' scrollY>
            {cartItems.map(item => (
              <View key={item.dish_id} className='cart-item'>
                <View className='item-img'>
                  {item.image ? (
                    <SafeImage className='item-img-content' src={item.image.split(',')[0]} mode='aspectFill' />
                  ) : (
                    <Text>🍽️</Text>
                  )}
                </View>
                <View className='item-info'>
                  <Text className='item-name'>{item.name}</Text>
                </View>
                <View className='qty-control'>
                  <Text className='qty-btn' onClick={() => updateQuantity(item.dish_id, -1)}>-</Text>
                  <Text className='qty-num'>{item.quantity}</Text>
                  <Text className='qty-btn primary' onClick={() => updateQuantity(item.dish_id, 1)}>+</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
      {cartItems.length === 0 && (
        <View className='empty-cart'>
          <View className='empty-card'>
            <Text className='empty-icon'>🍽️</Text>
            <Text className='empty-text'>还没有选菜</Text>
            <Text className='empty-hint'>去菜单里挑几道想吃的吧～</Text>
          </View>
        </View>
      )}

      {cartItems.length > 0 && (
        <View className='cart-bottom'>
          <View className='total'>
            <Text className='total-label'>共 {totalCount} 份</Text>
          </View>
          <View className={`submit-btn ${submitting ? 'disabled' : ''}`} onClick={submitOrder}>
            {submitting ? '提交中...' : '告诉大厨'}
          </View>
        </View>
      )}
    </View>
  );
}
