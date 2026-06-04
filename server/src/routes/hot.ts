import { Router } from 'express';
import type { HotItem, PlatformHotSuccess } from '../types/hot.js';

const router = Router();

const WEIBO_MOCK_ITEMS: HotItem[] = [
  { rank: 1, title: '春日踏青好去处推荐', url: 'https://s.weibo.com/weibo?q=%E6%98%A5%E6%97%A5%E8%B8%8F%E9%9D%92' },
  { rank: 2, title: '国产科幻电影票房破十亿', url: 'https://s.weibo.com/weibo?q=%E5%9B%BD%E4%BA%A7%E7%A7%91%E5%B9%BB' },
  { rank: 3, title: '城市马拉松报名开启', url: 'https://s.weibo.com/weibo?q=%E9%A9%AC%E6%8B%89%E6%9D%BE' },
  { rank: 4, title: '新能源汽车补贴政策解读', url: 'https://s.weibo.com/weibo?q=%E6%96%B0%E8%83%BD%E6%BA%90%E6%B1%BD%E8%BD%A6' },
  { rank: 5, title: '高校毕业季就业形势分析', url: 'https://s.weibo.com/weibo?q=%E6%AF%95%E4%B8%9A%E5%AD%A3' },
  { rank: 6, title: '夏季防暑降温小贴士', url: 'https://s.weibo.com/weibo?q=%E9%98%B2%E6%9A%91' },
  { rank: 7, title: '热门综艺新一季官宣', url: 'https://s.weibo.com/weibo?q=%E7%BB%BC%E8%89%BA' },
  { rank: 8, title: 'AI 助手进入日常生活', url: 'https://s.weibo.com/weibo?q=AI%E5%8A%A9%E6%89%8B' },
  { rank: 9, title: '各地美食节开幕', url: 'https://s.weibo.com/weibo?q=%E7%BE%8E%E9%A3%9F%E8%8A%82' },
  { rank: 10, title: '周末天气预报一览', url: 'https://s.weibo.com/weibo?q=%E5%A4%A9%E6%B0%94%E9%A2%84%E6%8A%A5' },
];

router.get('/hot/weibo', (_req, res) => {
  const body: PlatformHotSuccess = {
    platform: 'weibo',
    platformName: '微博',
    updatedAt: new Date().toISOString(),
    fromCache: false,
    items: WEIBO_MOCK_ITEMS,
  };

  res.json(body);
});

export default router;
