import type { Dict } from './en';
import p2pZh from '@/lib/i18n/p2p.zh';

const zh: Dict = {
  meta: {
    homeTitle: (site) => `P2P 行情数据 | ${site}`,
    homeDesc: '公开 P2P 商家广告的快照，按市场逐一对比。',
  },
  nav: {
    home: '首页', signUp: '注册', menu: '菜单', skip: '跳到正文',
  },
  home: {
    h1: 'P2P 行情数据',
    lead: '公开 P2P 商家广告的快照，按市场逐一对比。',
  },
  footer: {
    about: (site) => `${site} 展示公开行情数据的快照，仅供参考。`,
    explore: '浏览',
    risk: '风险提示：交易加密资产具有重大风险。页面所示价格为快照，可能与实时行情不同。不构成投资建议。',
    rights: (y, site) => `© ${y} ${site}`,
  },
  p2p: p2pZh,
  notFound: { title: '未找到该页面', text: '找不到这个页面。', back: '返回首页' },
};

export default zh;
