import { useState, useEffect } from 'react';
import { View, Text, Input, Switch, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { dishAPI, merchantAPI } from '../../../services/api';
import { getImageUrl } from '../../../utils';
import { useNavBarHeight } from '../../../hooks/useNavBarHeight';
import './index.scss';

interface StoreInfo {
  id: number; name: string; logo: string; phone: string;
  address: string; notice: string; status: number;
}

const NAV_ITEMS = [
  { key: 'dashboard', label: '开饭概览', icon: '📈', path: '/pages/merchant/dashboard/index' },
  { key: 'orders', label: '谁来吃饭', icon: '🧾', path: '/pages/merchant/orders/index' },
  { key: 'dishes', label: '菜单管理', icon: '🥘', path: '/pages/merchant/dishes/index' },
  { key: 'settings', label: '开饭设置', icon: '🔧', path: '/pages/merchant/settings/index' },
];

export default function MerchantSettings() {
  const storeTopMargin = useNavBarHeight();

  useEffect(() => {
    const user = Taro.getStorageSync('user');
    if (!user || user.role !== 1) Taro.redirectTo({ url: '/pages/user/profile/index' });
  }, []);

  const storeId = (Taro.getStorageSync('user') as any)?.store_id;
  const [store, setStore] = useState<StoreInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const effectiveStoreId = storeId || undefined;

  useEffect(() => {
    dishAPI.getStoreInfo(effectiveStoreId).then(store => {
      setStore(store);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  function updateField(field: string, value: any) {
    setStore(prev => prev ? { ...prev, [field]: value } : null);
  }

  async function save() {
    if (!store) return;
    try {
      await merchantAPI.updateStore(storeId, {
        name: store.name,
        phone: store.phone,
        address: store.address,
        notice: store.notice,
        status: store.status
      });
      Taro.showToast({ title: '保存成功', icon: 'success' });
    } catch (err) {
      Taro.showToast({ title: '保存失败', icon: 'none' });
    }
  }

  if (loading) {
    return (
      <View className='merchant-layout' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
        <View className='custom-nav' style={{ height: storeTopMargin }}>
          <View className='nav-back' onClick={() => Taro.navigateBack()}>
            <Text className='nav-back-icon'>‹</Text>
          </View>
          <Text className='custom-nav-title'>开饭设置</Text>
        </View>
        <View className='loading'><Text>加载中...</Text></View>
        <View className='merchant-nav'>
          {NAV_ITEMS.map(item => (
            <View key={item.key} className={`nav-item ${item.key === 'settings' ? 'active' : ''}`}
              onClick={() => Taro.redirectTo({ url: item.path })}>
              <Text className='nav-icon'>{item.icon}</Text>
              <Text className='nav-label'>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View className='merchant-layout' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
      <View className='custom-nav' style={{ height: storeTopMargin }}>
        <View className='nav-back' onClick={() => Taro.navigateBack()}>
          <Text className='nav-back-icon'>‹</Text>
        </View>
        <Text className='custom-nav-title'>开饭设置</Text>
      </View>
      <ScrollView className='settings-page'>
        <View className='section'>
          <View className='form-group'>
            <Text className='form-label'>菜单名称</Text>
            <Input className='form-input' value={store?.name || ''}
              onInput={e => updateField('name', e.detail.value)} />
          </View>
          <View className='form-group'>
            <Text className='form-label'>联系电话</Text>
            <Input className='form-input' value={store?.phone || ''}
              onInput={e => updateField('phone', e.detail.value)} />
          </View>
          <View className='form-group'>
            <Text className='form-label'>地址（选填）</Text>
            <Input className='form-input' value={store?.address || ''}
              onInput={e => updateField('address', e.detail.value)} />
          </View>
          <View className='form-group'>
            <Text className='form-label'>菜单公告</Text>
            <Input className='form-input' value={store?.notice || ''}
              onInput={e => updateField('notice', e.detail.value)} />
          </View>
          <View className='form-group switch-group'>
            <Text className='form-label'>是否接受预约</Text>
            <Switch checked={store?.status === 1}
              onChange={e => updateField('status', e.detail.value ? 1 : 0)} />
          </View>
        </View>

        <View className='save-btn' onClick={save}>保存设置</View>
      </ScrollView>

      <View className='merchant-nav'>
        {NAV_ITEMS.map(item => (
          <View
            key={item.key}
            className={`nav-item ${item.key === 'settings' ? 'active' : ''}`}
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
