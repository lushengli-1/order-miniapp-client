import { useState } from 'react';
import { View, Text, Input } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import { authAPI, uploadImage } from '../../../services/api';
import { wechatLogin } from '../../../utils/auth';
import { getImageUrl } from '../../../utils';
import SafeImage from '../../../components/SafeImage';
import { useNavBarHeight } from '../../../hooks/useNavBarHeight';
import './index.scss';

interface UserInfo {
  id: number; nickname: string; avatar: string; phone: string; role: number;
}

export default function Profile() {
  const storeTopMargin = useNavBarHeight();

  const [user, setUser] = useState<UserInfo | null>(Taro.getStorageSync('user') || null);
  const [isLoggedIn, setIsLoggedIn] = useState(!!Taro.getStorageSync('token'));
  const [editingNickname, setEditingNickname] = useState(false);
  const [nicknameValue, setNicknameValue] = useState('');

  useDidShow(() => {
    const token = Taro.getStorageSync('token');
    setIsLoggedIn(!!token);
    if (!token) {
      setUser(null);
      return;
    }
    authAPI.getUserInfo().then(user => {
      setUser(user);
      Taro.setStorageSync('user', user);
    }).catch(() => {});
  });

  async function handleWechatLogin() {
    try {
      const loggedUser = await wechatLogin();
      setUser(loggedUser as unknown as UserInfo);
      setIsLoggedIn(true);
      Taro.showToast({ title: '登录成功', icon: 'success' });
    } catch (err: any) {
      if (err?.errMsg?.includes('cancel')) return;
      // 接口错误已由 request() 统一 toast，这里只兜底非接口错误
      if (typeof err?.code === 'undefined') {
        Taro.showToast({ title: err?.message || '微信登录失败', icon: 'none' });
      }
    }
  }

  async function handleAvatarUpload() {
    try {
      const res = await Taro.chooseImage({ count: 1, sizeType: ['compressed'] });
      if (!res.tempFilePaths || !res.tempFilePaths[0]) {
        Taro.showToast({ title: '已取消', icon: 'none' });
        return;
      }
      Taro.showLoading({ title: '上传中...' });
      const avatarUrl = await uploadImage(res.tempFilePaths[0]);
      await authAPI.updateAvatar(avatarUrl);
      Taro.hideLoading();
      setUser(prev => prev ? { ...prev, avatar: avatarUrl } : null);
      const saved = Taro.getStorageSync('user');
      if (saved) Taro.setStorageSync('user', { ...saved, avatar: avatarUrl });
      Taro.showToast({ title: '头像更新成功', icon: 'success' });
    } catch (err: any) {
      Taro.hideLoading();
      if (err?.errMsg?.includes('cancel') || err?.errMsg?.includes('fail auth')) {
        return; // 用户取消，不弹错误
      }
      console.error('头像上传失败:', err);
      Taro.showToast({ title: '头像上传失败', icon: 'none' });
    }
  }

  async function handleNicknameSave() {
    if (!nicknameValue || nicknameValue === user?.nickname) {
      setEditingNickname(false);
      return;
    }
    try {
      await authAPI.updateUserInfo({ nickname: nicknameValue });
      setUser(prev => prev ? { ...prev, nickname: nicknameValue } : null);
      const saved = Taro.getStorageSync('user');
      if (saved) Taro.setStorageSync('user', { ...saved, nickname: nicknameValue });
      setEditingNickname(false);
      Taro.showToast({ title: '昵称已更新', icon: 'success' });
    } catch (err: any) {
      Taro.showToast({ title: err?.message || '更新失败', icon: 'none' });
    }
  }

  function logout() {
    Taro.showModal({
      title: '提示',
      content: '确定退出登录？',
      success: (res) => {
        if (res.confirm) {
          Taro.removeStorageSync('token');
          Taro.removeStorageSync('user');
          Taro.removeStorageSync('cart_items');
          setUser(null);
          setIsLoggedIn(false);
        }
      }
    });
  }

  function goTo(path: string) {
    Taro.navigateTo({ url: path });
  }

  return (
    <View className='profile-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
      <View className='custom-nav' style={{ height: storeTopMargin }}>
        <Text className='custom-nav-title'>我的</Text>
      </View>

      <View className='profile-content'>
        {isLoggedIn && (
          <View className='user-section'>
            <View className='user-top'>
              <View className='avatar' onClick={handleAvatarUpload}>
                {user?.avatar ? (
                  <SafeImage className='avatar-img' src={user.avatar} />
                ) : (
                  <Text>{user?.nickname ? user.nickname[0] : '?'}</Text>
                )}
              </View>
              <View className='user-info'>
                {editingNickname ? (
                  <Input
                    className='user-name-input'
                    type='nickname'
                    placeholder='填写昵称'
                    value={nicknameValue}
                    onInput={e => setNicknameValue(e.detail.value)}
                    onBlur={handleNicknameSave}
                    onConfirm={handleNicknameSave}
                  />
                ) : (
                  <Text className='user-name' onClick={() => { setNicknameValue(user?.nickname || ''); setEditingNickname(true); }}>{user?.nickname || '未登录'}</Text>
                )}
                {user?.phone && <Text className='user-phone'>{user.phone}</Text>}
              </View>
            </View>
            <View className='user-divider' />
            <View className='user-order-link' onClick={() => Taro.switchTab({ url: '/pages/user/orders/index' })}>
              <Text className='link-icon'>📋</Text>
              <Text className='link-label'>我的预约</Text>
              <Text className='link-arrow'>›</Text>
            </View>
          </View>
        )}

        {user?.role === 1 && (
          <View className='menu-card'>
            <Text className='section-title'>大厨管理</Text>
            <View className='menu-item' onClick={() => goTo('/pages/merchant/dashboard/index')}>
              <Text className='menu-icon'>📈</Text>
              <Text className='menu-label'>开饭概览</Text>
              <Text className='menu-arrow'>›</Text>
            </View>
            <View className='menu-item' onClick={() => goTo('/pages/merchant/orders/index')}>
              <Text className='menu-icon'>🧾</Text>
              <Text className='menu-label'>谁来吃饭</Text>
              <Text className='menu-arrow'>›</Text>
            </View>
            <View className='menu-item' onClick={() => goTo('/pages/merchant/dishes/index')}>
              <Text className='menu-icon'>🥘</Text>
              <Text className='menu-label'>菜单管理</Text>
              <Text className='menu-arrow'>›</Text>
            </View>
            <View className='menu-item' onClick={() => goTo('/pages/merchant/settings/index')}>
              <Text className='menu-icon'>🔧</Text>
              <Text className='menu-label'>开饭设置</Text>
              <Text className='menu-arrow'>›</Text>
            </View>
          </View>
        )}

        {!isLoggedIn && (
          <View className='form-wrapper'>
            <View className='form-card'>
              <View className='wechat-login-btn' onClick={handleWechatLogin}>
                <Text className='wechat-icon'>💬</Text>
                <Text className='wechat-text'>微信一键登录</Text>
              </View>
              <Text className='login-tip'>登录后可以看自己的预约记录</Text>
            </View>
          </View>
        )}

        {isLoggedIn && (
          <View className='action-section'>
            <View className='action-btn logout' onClick={logout}>退出登录</View>
          </View>
        )}
      </View>
    </View>
  );
}
