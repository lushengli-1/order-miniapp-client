import { useState, useEffect } from 'react';
import { View, Text, Swiper, SwiperItem } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { dishAPI, cartAPI } from '../../../services/api';
import { getImageUrl } from '../../../utils';
import SafeImage from '../../../components/SafeImage';
import { useNavBarHeight } from '../../../hooks/useNavBarHeight';
import './index.scss';

interface DishDetail {
  id: number; name: string; image: string; price: number;
  original_price: number; description: string; recipe: string;
  unit: string; sales: number; stock: number;
  recommend_count?: number; recommended?: boolean; can_recommend?: boolean;
}

export default function RecipeDetail() {
  const storeTopMargin = useNavBarHeight();

  const [dish, setDish] = useState<DishDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadDish();
  }, []);

  async function loadDish() {
    const params = Taro.getCurrentInstance().router?.params;
    const id = params?.id;
    if (!id) {
      setLoading(false);
      setError('参数错误');
      return;
    }
    try {
      const dish = await dishAPI.getDishDetail(Number(id));
      setDish(dish);
      setLoading(false);
    } catch (err) {
      setLoading(false);
      setError('菜品不存在');
    }
  }

  async function toggleRecommend() {
    if (!dish) return;
    try {
      const res = await dishAPI.toggleRecommend(dish.id);
      setDish({ ...dish, recommended: res.recommended, recommend_count: res.count });
      Taro.showToast({ title: res.recommended ? '已推荐' : '已取消推荐', icon: 'success', duration: 800 });
    } catch (_) {
      // 接口错误已由 request() 提示
    }
  }

  function addToCart() {
    if (!dish) return;

    // 游客也可选菜，仅写本地；登录后会合并到服务端
    const cart = Taro.getStorageSync('cart_items') || [];
    const idx = cart.findIndex((item: any) => item.dish_id === dish.id);
    if (idx >= 0) {
      cart[idx].quantity += 1;
    } else {
      cart.push({ dish_id: dish.id, name: dish.name, image: dish.image, price: dish.price, quantity: 1 });
    }
    Taro.setStorageSync('cart_items', cart);

    if (Taro.getStorageSync('token')) {
      cartAPI.addToCart(dish.id).catch(() => {});
    }
    Taro.showToast({ title: '已加入已选菜品', icon: 'success', duration: 800 });
  }

  if (loading) {
    return (
      <View className='recipe-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
        <View className='custom-nav' style={{ height: storeTopMargin }}>
          <View className='nav-back' onClick={() => Taro.navigateBack()}>
            <Text className='nav-back-icon'>‹</Text>
          </View>
          <Text className='custom-nav-title'>菜品详情</Text>
        </View>
        <View className='recipe-loading'><Text>加载中...</Text></View>
      </View>
    );
  }

  if (error || !dish) {
    return (
      <View className='recipe-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
        <View className='custom-nav' style={{ height: storeTopMargin }}>
          <View className='nav-back' onClick={() => Taro.navigateBack()}>
            <Text className='nav-back-icon'>‹</Text>
          </View>
          <Text className='custom-nav-title'>菜品详情</Text>
        </View>
        <View className='recipe-error'>
          <Text>{error || '菜品不存在'}</Text>
          <Text className='error-btn' onClick={() => Taro.navigateBack()}>← 返回</Text>
        </View>
      </View>
    );
  }

  return (
    <View className='recipe-page' style={`background-image: url(${getImageUrl('/uploads/bg.jpg')})`}>
      <View className='custom-nav' style={{ height: storeTopMargin }}>
        <View className='nav-back' onClick={() => Taro.navigateBack()}>
          <Text className='nav-back-icon'>‹</Text>
        </View>
        <Text className='custom-nav-title'>菜品详情</Text>
      </View>

      <View className='recipe-scroll'>
        <View className='recipe-scroll-inner'>
        <View className='dish-hero'>
          {dish.image ? (
            <Swiper
              className='dish-hero-swiper'
              indicatorColor='rgba(255,255,255,0.4)'
              indicatorActiveColor='#fff'
              circular
              indicatorDots
            >
              {dish.image.split(',').map((img, idx) => (
                <SwiperItem key={idx}>
                  <SafeImage
                    className='dish-hero-img'
                    src={img.trim()}
                    mode='aspectFill'
                    onClick={() => {
                      const urls = dish.image.split(',').map(u => getImageUrl(u.trim()));
                      Taro.previewImage({ current: urls[idx], urls });
                    }}
                  />
                </SwiperItem>
              ))}
            </Swiper>
          ) : (
            <Text>🍽️</Text>
          )}
        </View>

        <View className='glass-section dish-summary'>
          <Text className='dish-name'>{dish.name}</Text>
          {dish.description && <Text className='dish-desc'>{dish.description}</Text>}
        </View>

        <View className='glass-section'>
          <Text className='section-title'>📖 做法</Text>
          {dish.recipe ? (
            <Text className='recipe-content'>{dish.recipe}</Text>
          ) : (
            <Text className='recipe-empty'>暂无做法说明</Text>
          )}
        </View>

        <View className='glass-section recommend-section'>
          <View className='recommend-head'>
            <Text className='section-title'>👍 朋友推荐</Text>
            <Text className='recommend-count'>{dish.recommend_count || 0} 位朋友推荐</Text>
          </View>
          {dish.can_recommend ? (
            <View className={`recommend-btn ${dish.recommended ? 'active' : ''}`} onClick={toggleRecommend}>
              {dish.recommended ? '已推荐，点一下取消' : '推荐这道菜'}
            </View>
          ) : (
            <Text className='recommend-hint'>
              {Taro.getStorageSync('token')
                ? '等你尝过这道菜、预约完成后就可以推荐'
                : '登录后，吃过这道菜就可以推荐'}
            </Text>
          )}
        </View>
        </View>
      </View>

      <View className='recipe-bottom-bar'>
        <View className='add-cart-btn' onClick={addToCart}>加入已选菜品</View>
      </View>
    </View>
  );
}
