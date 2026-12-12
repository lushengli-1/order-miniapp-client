import { useState, useEffect } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { merchantAPI } from '../../../services/api';
import { getImageUrl, getOrderStatusText, getOrderStatusColor } from '../../../utils';
import { useNavBarHeight } from '../../../hooks/useNavBarHeight';
import './index.scss';

interface OrderItem {
  id: number; order_no: string; status: number; nickname: string; created_at: string;
  table_no: string; remark: string; meal_time?: string; guest_count?: number;
}

const TABS = [
  { key: '', label: '全部' },
  { key: '1', label: '待确认' },
  { key: '2', label: '准备中' },
  { key: '3', label: '已完成' }
];

const NAV_ITEMS = [
  { key: 'dashboard', label: '开饭概览', icon: '📈', path: '/pages/merchant/dashboard/index' },
  { key: 'orders', label: '谁来吃饭', icon: '🧾', path: '/pages/merchant/orders/index' },
  { key: 'dishes', label: '菜单管理', icon: '🥘', path: '/pages/merchant/dishes/index' },
  { key: 'settings', label: '开饭设置', icon: '🔧', path: '/pages/merchant/settings/index' },
];

export default function MerchantOrders() {
  const storeTopMargin = useNavBarHeight();

  useEffect(() => {
    const user = Taro.getStorageSync('user');
    if (!user || user.role !== 1) Taro.redirectTo({ url: '/pages/user/profile/index' });
  }, []);

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [activeTab, setActiveTab] = useState(0);
  const [loading, setLoading] = useState(false);

  useDidShow(() => {
    loadOrdersByTab(activeTab);
  });

  async function loadOrdersByTab(tabIdx: number) {
    const status = TABS[tabIdx].key ? Number(TABS[tabIdx].key) : undefined;
    setLoading(true);
    try {
      const result = await merchantAPI.getOrders(status);
      setOrders(result.list || []);
      setLoading(false);
    } catch (err) {
      setLoading(false);
    }
  }

  function switchTab(idx: number) {
    setActiveTab(idx);
    loadOrdersByTab(idx);
  }

  async function updateStatus(id: number, status: number) {
    if (status === 4) {
      const res = await Taro.showModal({
        title: '无法接待',
        content: '确定拒绝这次预约吗？拒绝后朋友会看到“已取消”。',
        confirmText: '拒绝'
      });
      if (!res.confirm) return;
    }
    try {
      await merchantAPI.updateOrderStatus(id, status);
      Taro.showToast({ title: status === 4 ? '已拒绝' : '更新成功', icon: 'success' });
      loadOrdersByTab(activeTab);
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <View className='merchant-layout' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
      <View className='custom-nav' style={{ height: storeTopMargin }}>
        <View className='nav-back' onClick={() => Taro.navigateBack()}>
          <Text className='nav-back-icon'>‹</Text>
        </View>
        <Text className='custom-nav-title'>谁来吃饭</Text>
        <Text className='nav-refresh' onClick={() => loadOrdersByTab(activeTab)}>刷新</Text>
      </View>
      <View className='merchant-main'>
        <ScrollView className='tabs' scrollX showScrollbar={false}>
          {TABS.map((tab, idx) => (
            <View
              key={idx}
              className={`tab-item ${activeTab === idx ? 'active' : ''}`}
              onClick={() => switchTab(idx)}
            >
              <Text>{tab.label}</Text>
            </View>
          ))}
        </ScrollView>

        {orders.length > 0 ? (
          <ScrollView className='order-list' scrollY style={{ maxHeight: `calc(100vh - ${storeTopMargin}px - 130px)` }}>
            {orders.map(order => (
              <View key={order.id} className='order-card'>
                <View className='order-header'>
                  <View>
                    <Text className='user-name'>{order.nickname || '朋友'}</Text>
                    <Text className='table-no'>
                      用餐时间: {order.meal_time ? order.meal_time.slice(0, 16) : '—'} · {order.guest_count || 1} 人
                    </Text>
                  </View>
                  <Text className='order-status' style={{ color: getOrderStatusColor(order.status) }}>
                    {getOrderStatusText(order.status)}
                  </Text>
                </View>
                <Text className='order-no'>#{order.order_no}</Text>
                <Text className='order-time'>{order.created_at}</Text>
                {order.remark && <Text className='order-remark'>备注: {order.remark}</Text>}
                <View className='order-footer'>
                  <View className='action-btns'>
                    {order.status === 1 && (
                      <>
                        <View className='action-btn reject' onClick={() => updateStatus(order.id, 4)}>
                          无法接待
                        </View>
                        <View className='action-btn accept' onClick={() => updateStatus(order.id, 2)}>
                          确认预约
                        </View>
                      </>
                    )}
                    {order.status === 2 && (
                      <View className='action-btn complete' onClick={() => updateStatus(order.id, 3)}>
                        完成
                      </View>
                    )}
                  </View>
                </View>
              </View>
            ))}
            <View style='height: 80px'></View>
          </ScrollView>
        ) : !loading && (
          <View className='empty-state'>
            <View className='empty-card'>
              <Text className='empty-icon'>📋</Text>
              <Text className='empty-text'>还没有人点菜</Text>
              <Text className='empty-hint'>朋友提交后会出现在这里</Text>
            </View>
          </View>
        )}
      </View>

      <View className='merchant-nav'>
        {NAV_ITEMS.map(item => (
          <View
            key={item.key}
            className={`nav-item ${item.key === 'orders' ? 'active' : ''}`}
            onClick={() => Taro.redirectTo({ url: item.path })}
          >
            <Text className='nav-icon'>{item.icon}</Text>
            <Text className='nav-label'>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
