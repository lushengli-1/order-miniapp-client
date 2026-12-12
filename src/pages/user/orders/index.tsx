import { useState, useEffect, useRef } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { orderAPI } from '../../../services/api';
import { wechatLogin } from '../../../utils/auth';
import { getImageUrl, getOrderStatusColor, getUserOrderStatusText } from '../../../utils';
import { useNavBarHeight } from '../../../hooks/useNavBarHeight';
import './index.scss';

interface Order {
  id: number; order_no: string; status: number; created_at: string;
  meal_time?: string; guest_count?: number; remark?: string;
}

const TABS = [
  { key: -1, label: '全部' },
  { key: 1, label: '等确认' },
  { key: 2, label: '正在做' },
  { key: 3, label: '已开饭' }
];

export default function Orders() {
  const storeTopMargin = useNavBarHeight();

  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState(-1);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [isMerchant, setIsMerchant] = useState(false);
  const stateRef = useRef({ activeTab, page });
  stateRef.current = { activeTab, page };
  const [needLogin, setNeedLogin] = useState(!Taro.getStorageSync('token'));

  useEffect(() => {
    if (needLogin) return;
    loadPageData();
  }, []);

  useDidShow(() => {
    const token = Taro.getStorageSync('token');
    if (token) {
      setNeedLogin(false);
      loadPageData();
    } else {
      setNeedLogin(true);
    }
  });

  function loadPageData() {
    const user = Taro.getStorageSync('user');
    if (user?.role === 1) {
      setIsMerchant(true);
      return;
    }
    setIsMerchant(false);
    const { activeTab, page } = stateRef.current;
    loadOrders(activeTab, page);
  }

  async function loadOrders(tab: number, pg: number, append = false) {
    setLoading(true);
    try {
      const result = await orderAPI.getOrders(tab === -1 ? undefined : tab, pg);
      const list = result.list || [];
      setOrders(prev => append ? [...prev, ...list] : list);
      setHasMore(list.length >= 10);
    } catch (err) {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin() {
    try {
      await wechatLogin();
      setNeedLogin(false);
      loadPageData();
    } catch (_) {
      // 登录失败已由 request() 提示
    }
  }

  function switchTab(key: number) {
    setActiveTab(key);
    setPage(1);
    setOrders([]);
    loadOrders(key, 1);
  }

  function loadMore() {
    if (!hasMore || loading) return;
    const nextPage = page + 1;
    setPage(nextPage);
    loadOrders(activeTab, nextPage, true);
  }

  function goToDetail(id: number) {
    Taro.navigateTo({ url: `/pages/user/order-detail/index?id=${id}` });
  }

  if (needLogin) {
    return (
      <View className='orders-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
        <View className='custom-nav' style={{ height: storeTopMargin }}>
          <Text className='custom-nav-title'>我的预约</Text>
        </View>
        <View className='empty-state'>
          <View className='empty-card'>
            <Text className='empty-icon'>👤</Text>
            <Text className='empty-text'>请先登录</Text>
            <Text className='empty-hint'>登录后才能查看预约</Text>
            <View className='empty-btn' onClick={handleLogin}>
              微信一键登录
            </View>
          </View>
        </View>
      </View>
    );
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
    <View className='orders-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
      <View className='custom-nav' style={{ height: storeTopMargin }}>
        <Text className='custom-nav-title'>我的预约</Text>
      </View>

      <ScrollView className='tabs' scrollX showScrollbar={false}>
        {TABS.map(tab => (
          <View
            key={tab.key}
            className={`tab-item ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => switchTab(tab.key)}
          >
            <Text>{tab.label}</Text>
          </View>
        ))}
      </ScrollView>

      {loading && orders.length === 0 ? (
        <View className='empty-state'>
          <View className='empty-card'>
            <Text className='empty-icon'>⏳</Text>
            <Text className='empty-text'>加载中...</Text>
            <Text className='empty-hint'>请稍候</Text>
          </View>
        </View>
      ) : orders.length > 0 || loading ? (
        <View className='order-content' style={{ maxHeight: `calc(100vh - ${storeTopMargin}px - 100px - 24px)` }}>
          <ScrollView className='order-list' scrollY onScrollToLower={loadMore}>
            {orders.map(order => (
              <View key={order.id} className='order-card' onClick={() => goToDetail(order.id)}>
                <View className='order-header'>
                  <Text className='order-no'>#{order.order_no.slice(-10)}</Text>
                  <Text className='order-status' style={{ color: getOrderStatusColor(order.status) }}>
                    {getUserOrderStatusText(order.status)}
                  </Text>
                </View>
                <View className='order-body'>
                  <Text className='order-time'>
                    用餐时间：{order.meal_time ? order.meal_time.slice(0, 16) : '—'}
                  </Text>
                  <Text className='order-table'>用餐人数：{order.guest_count || 1} 人</Text>
                  {order.remark ? <Text className='order-table'>备注：{order.remark}</Text> : null}
                </View>
                <View className='order-footer'>
                  <Text className='order-detail-link'>查看详情 ›</Text>
                </View>
              </View>
            ))}
            {loading && <View className='loading-more'><Text>加载中...</Text></View>}
          </ScrollView>
        </View>
      ) : (
        <View className='empty-state'>
          <View className='empty-card'>
            <Text className='empty-icon'>📋</Text>
            <Text className='empty-text'>暂无预约</Text>
            <Text className='empty-hint'>去菜单里挑几道想吃的吧～</Text>
          </View>
        </View>
      )}
    </View>
  );
}
