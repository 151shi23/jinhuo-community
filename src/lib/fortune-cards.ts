// 集福卡活动配置

export interface Card {
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
  probability: number; // 概率（百分比）
  emoji: string;
  description: string;
}

export interface CardCollection {
  name: string;
  cards: string[]; // 需要的卡牌名称
  rewardType: 'contribution_points' | 'fire_coins' | 'both';
  contributionPoints: number;
  fireCoins: number;
  emoji: string;
  description: string;
}

// 卡牌定义
export const CARDS: Record<string, Card> = {
  '恭': {
    name: '恭',
    rarity: 'rare',
    probability: 3,
    emoji: '🎊',
    description: '恭贺新禧'
  },
  '喜': {
    name: '喜',
    rarity: 'epic',
    probability: 1,
    emoji: '🎉',
    description: '喜气洋洋'
  },
  '发': {
    name: '发',
    rarity: 'rare',
    probability: 8,
    emoji: '💰',
    description: '财源广进'
  },
  '财': {
    name: '财',
    rarity: 'rare',
    probability: 4,
    emoji: '💎',
    description: '财源滚滚'
  },
  '龙': {
    name: '龙',
    rarity: 'epic',
    probability: 0.8,
    emoji: '🐉',
    description: '龙马精神'
  },
  '马': {
    name: '马',
    rarity: 'epic',
    probability: 0.8,
    emoji: '🐴',
    description: '马到成功'
  },
  '精': {
    name: '精',
    rarity: 'legendary',
    probability: 0.1,
    emoji: '✨',
    description: '精神饱满'
  },
  '神': {
    name: '神',
    rarity: 'legendary',
    probability: 0.1,
    emoji: '🌟',
    description: '神采飞扬'
  },
  '新': {
    name: '新',
    rarity: 'rare',
    probability: 9,
    emoji: '🆕',
    description: '新春快乐'
  },
  '年': {
    name: '年',
    rarity: 'epic',
    probability: 2,
    emoji: '🧧',
    description: '年年有余'
  },
  '快': {
    name: '快',
    rarity: 'rare',
    probability: 5,
    emoji: '🎁',
    description: '快乐安康'
  },
  '乐': {
    name: '乐',
    rarity: 'legendary',
    probability: 0.2,
    emoji: '😄',
    description: '乐在其中'
  },
  '岁': {
    name: '岁',
    rarity: 'rare',
    probability: 4,
    emoji: '📅',
    description: '岁岁年年'
  },
  '卤': {
    name: '卤',
    rarity: 'mythic',
    probability: 0.0022,
    emoji: '🥚',
    description: '神秘卤蛋'
  },
  '蛋': {
    name: '蛋',
    rarity: 'mythic',
    probability: 0.001,
    emoji: '🥚',
    description: '神秘卤蛋'
  },
};

// 收集组合定义
export const COLLECTIONS: CardCollection[] = [
  {
    name: '恭喜发财',
    cards: ['恭', '喜', '发', '财'],
    rewardType: 'contribution_points',
    contributionPoints: 10,
    fireCoins: 0,
    emoji: '🧧',
    description: '恭喜发财，大吉大利'
  },
  {
    name: '龙马精神',
    cards: ['龙', '马', '精', '神'],
    rewardType: 'fire_coins',
    contributionPoints: 0,
    fireCoins: 5,
    emoji: '🐉',
    description: '龙马精神，斗志昂扬'
  },
  {
    name: '新年快乐',
    cards: ['新', '年', '快', '乐'],
    rewardType: 'contribution_points',
    contributionPoints: 4,
    fireCoins: 0,
    emoji: '🎉',
    description: '新年快乐，万事如意'
  },
  {
    name: '岁岁年年',
    cards: ['岁', '岁', '年', '年'],
    rewardType: 'contribution_points',
    contributionPoints: 4,
    fireCoins: 0,
    emoji: '📅',
    description: '岁岁年年，平平安安'
  },
  {
    name: '卤蛋',
    cards: ['卤', '蛋'],
    rewardType: 'both',
    contributionPoints: 999,
    fireCoins: 999,
    emoji: '🥚',
    description: '神秘卤蛋，超级大奖'
  },
];

// 根据概率随机抽取一张卡牌
export function drawRandomCard(): string {
  const cards = Object.entries(CARDS);
  const totalProbability = cards.reduce((sum, [_, card]) => sum + card.probability, 0);

  let random = Math.random() * totalProbability;

  for (const [cardName, card] of cards) {
    random -= card.probability;
    if (random <= 0) {
      return cardName;
    }
  }

  // 如果随机数超出范围，返回概率最高的卡
  return cards.reduce((max, [name, card]) =>
    card.probability > CARDS[max].probability ? name : max
  , cards[0][0]);
}

// 检查用户是否可以兑换某个收集组合
export function canRedeemCollection(
  userCards: Record<string, number>,
  collection: CardCollection
): boolean {
  return collection.cards.every(cardName => {
    const neededCount = collection.cards.filter(c => c === cardName).length;
    const userCount = userCards[cardName] || 0;
    return userCount >= neededCount;
  });
}

// 获取用户可以兑换的所有收集组合
export function getRedeemableCollections(
  userCards: Record<string, number>
): CardCollection[] {
  return COLLECTIONS.filter(collection =>
    canRedeemCollection(userCards, collection)
  );
}
