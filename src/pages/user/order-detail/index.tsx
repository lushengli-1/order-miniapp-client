import { useState, useEffect } from 'react';
import { View, Text } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { dishAPI, orderAPI } from '../../../services/api';
import { getImageUrl, getOrderStatusColor, getUserOrderStatusText } from '../../../utils';
import { useNavBarHeight } from '../../../hooks/useNavBarHeight';
import './index.scss';

interface OrderItem {
  dish_id: number; dish_name: string; dish_image: string; quantity: number;
  recommend_count?: number; recommended?: boolean; can_recommend?: boolean;
}

interface Order {
  id: number; order_no: string; status: number; remark: string; table_no: string;
  created_at: string; meal_time?: string; guest_count?: number;
  items: OrderItem[];
}

export default function OrderDetail() {
  const storeTopMargin = useNavBarHeight();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!Taro.getStorageSync('token')) {
      setLoading(false);
      Taro.showModal({
        title: '提示',
        content: '请先登录',
        success: (res) => { if (res.confirm) Taro.switchTab({ url: '/pages/user/profile/index' }); }
      });
      return;
    }
    const params = Taro.getCurrentInstance().router?.params;
    const id = params?.id;
    if (id) {
      orderAPI.getOrderDetail(parseInt(id as string)).then(detail => {
        setOrder(detail);
        setLoading(false);
      }).catch(() => {
        setLoading(false);
        Taro.showToast({ title: '获取预约失败', icon: 'none' });
      });
    }
  }, []);

  async function toggleRecommend(dishId: number) {
    try {
      const res = await dishAPI.toggleRecommend(dishId);
      setOrder(prev => prev ? {
        ...prev,
        items: prev.items.map(item => item.dish_id === dishId
          ? { ...item, recommended: res.recommended, recommend_count: res.count }
          : item)
      } : null);
      Taro.showToast({ title: res.recommended ? '已推荐' : '已取消推荐', icon: 'success', duration: 800 });
    } catch (_) {
      // 接口错误已由 request() 提示
    }
  }

  function cancelOrder() {
    if (!order) return;
    Taro.showModal({
      title: '提示',
      content: '确定取消这次预约？',
      success: (res) => {
        if (res.confirm) {
          orderAPI.cancelOrder(order.id).then(() => {
            Taro.showToast({ title: '已取消预约', icon: 'success' });
            setOrder(prev => prev ? { ...prev, status: 4 } : null);
          });
        }
      }
    });
  }

  if (loading) {
    return (
      <View className='detail-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
        <View className='custom-nav' style={{ height: storeTopMargin }}>
          <View className='nav-back' onClick={() => Taro.navigateBack()}>
            <Text className='nav-back-icon'>‹</Text>
          </View>
          <Text className='custom-nav-title'>预约详情</Text>
        </View>
        <View className='loading'><Text>加载中...</Text></View>
      </View>
    );
  }

  if (!order) {
    return (
      <View className='detail-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
        <View className='custom-nav' style={{ height: storeTopMargin }}>
          <View className='nav-back' onClick={() => Taro.navigateBack()}>
            <Text className='nav-back-icon'>‹</Text>
          </View>
          <Text className='custom-nav-title'>预约详情</Text>
        </View>
        <View className='error'><Text>预约不存在</Text></View>
      </View>
    );
  }

  return (
    <View className='detail-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
      <View className='custom-nav' style={{ height: storeTopMargin }}>
        <View className='nav-back' onClick={() => Taro.navigateBack()}>
          <Text className='nav-back-icon'>‹</Text>
        </View>
        <Text className='custom-nav-title'>预约详情</Text>
      </View>

      <View className='detail-content'>
        <View className='status-section' style={{ backgroundColor: getOrderStatusColor(order.status) }}>
          <Text className='status-icon'>
            {order.status === 3 ? '✅' : order.status === 4 ? '❌' : order.status === 2 ? '👨‍🍳' : '⏳'}
          </Text>
          <Text className='status-text'>{getUserOrderStatusText(order.status)}</Text>
          {order.status === 1 && (
            <Text className='status-hint'>预约已提交，等大厨确认</Text>
          )}
          {order.status === 2 && (
            <Text className='status-hint'>大厨正在做，请稍候...</Text>
          )}
          {order.status === 3 && (
            <Text className='status-hint'>开饭啦，趁热吃～</Text>
          )}
          {order.status === 4 && (
            <Text className='status-hint'>这次预约已取消</Text>
          )}
        </View>

        <View className='glass-section'>
          <Text className='section-title'>菜品信息</Text>
          {(order.items || []).map(item => (
            <View key={item.dish_id} className='order-item'>
              <View className='item-img'><Text>🍽️</Text></View>
              <View className='item-info'>
                <Text className='item-name'>{item.dish_name}</Text>
                <Text className='item-meta'>× {item.quantity}</Text>
                {!!item.recommend_count && item.recommend_count > 0 && (
                  <Text className='item-recommend-count'>👍 {item.recommend_count} 位朋友推荐</Text>
                )}
              </View>
              {item.can_recommend && (
                <View
                  className={`item-recommend-btn ${item.recommended ? 'active' : ''}`}
                  onClick={() => toggleRecommend(item.dish_id)}
                >
                  {item.recommended ? '已推荐' : '👍 推荐'}
                </View>
              )}
            </View>
          ))}
        </View>

        <View className='glass-section'>
          <View className='total-row'>
            <Text className='label'>预约编号</Text>
            <Text className='value'>{order.order_no}</Text>
          </View>
          <View className='total-row'>
            <Text className='label'>用餐时间</Text>
            <Text className='value'>{order.meal_time ? order.meal_time.slice(0, 16) : '—'}</Text>
          </View>
          <View className='total-row'>
            <Text className='label'>用餐人数</Text>
            <Text className='value'>{order.guest_count || 1} 人</Text>
          </View>
          {order.remark && (
            <View className='total-row'>
              <Text className='label'>备注</Text>
              <Text className='value'>{order.remark}</Text>
            </View>
          )}
          <View className='total-row'>
            <Text className='label'>提交时间</Text>
            <Text className='value'>{order.created_at}</Text>
          </View>
        </View>

        {order.status === 1 && (
          <View className='action-bar'>
            <View className='cancel-btn' onClick={cancelOrder}>取消预约</View>
          </View>
        )}
      </View>
    </View>
  );
}
