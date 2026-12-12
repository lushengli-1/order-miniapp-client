// 后端地址统一配置：开发期用局域网 IP，上线时改成 HTTPS 域名
// 例如：export const API_ORIGIN = 'https://api.example.com';
export const API_ORIGIN = 'http://192.168.1.16:3001';

export const API_BASE = `${API_ORIGIN}/api`;
