/**
 * 网易我的世界（基岩版）指令数据库
 * 包含常用指令、效果、物品、实体等数据
 */

// 指令分类
export type CommandCategory = 
  | 'effect'      // 效果
  | 'give'        // 给予物品
  | 'summon'      // 召唤实体
  | 'execute'     // 执行条件
  | 'scoreboard'  // 计分板
  | 'gamemode'    // 游戏模式
  | 'teleport'    // 传送
  | 'weather'     // 天气
  | 'time'        // 时间
  | 'clear'       // 清除
  | 'kill'        // 杀死
  | 'say'         // 说话
  | 'title'       // 标题
  | 'playsound'   // 播放声音
  | 'particle'    // 粒子
  | 'setblock'    // 设置方块
  | 'fill'        // 填充
  | 'clone'       // 克隆
  | 'testfor'     // 测试
  | 'tag'         // 标签
  | 'function'    // 函数
  | 'other';      // 其他

// 指令定义
export interface CommandDefinition {
  name: string;
  category: CommandCategory;
  description: string;
  syntax: string[];
  examples: string[];
  parameters?: CommandParameter[];
  notes?: string;
}

// 指令参数
export interface CommandParameter {
  name: string;
  type: 'selector' | 'string' | 'number' | 'boolean' | 'enum' | 'position' | 'item' | 'effect' | 'entity';
  required: boolean;
  description: string;
  options?: string[];
}

// 效果列表（基岩版）
export const EFFECTS: Record<string, { id: number; name: string; maxLevel: number }> = {
  speed: { id: 1, name: '速度', maxLevel: 255 },
  slowness: { id: 2, name: '缓慢', maxLevel: 255 },
  haste: { id: 3, name: '急迫', maxLevel: 255 },
  mining_fatigue: { id: 4, name: '挖掘疲劳', maxLevel: 255 },
  strength: { id: 5, name: '力量', maxLevel: 255 },
  instant_health: { id: 6, name: '瞬间治疗', maxLevel: 255 },
  instant_damage: { id: 7, name: '瞬间伤害', maxLevel: 255 },
  jump_boost: { id: 8, name: '跳跃提升', maxLevel: 255 },
  nausea: { id: 9, name: '反胃', maxLevel: 255 },
  regeneration: { id: 10, name: '生命恢复', maxLevel: 255 },
  resistance: { id: 11, name: '抗性提升', maxLevel: 255 },
  fire_resistance: { id: 12, name: '防火', maxLevel: 255 },
  water_breathing: { id: 13, name: '水下呼吸', maxLevel: 255 },
  invisibility: { id: 14, name: '隐身', maxLevel: 255 },
  blindness: { id: 15, name: '失明', maxLevel: 255 },
  night_vision: { id: 16, name: '夜视', maxLevel: 255 },
  hunger: { id: 17, name: '饥饿', maxLevel: 255 },
  weakness: { id: 18, name: '虚弱', maxLevel: 255 },
  poison: { id: 19, name: '中毒', maxLevel: 255 },
  wither: { id: 20, name: '凋零', maxLevel: 255 },
  health_boost: { id: 21, name: '生命提升', maxLevel: 255 },
  absorption: { id: 22, name: '伤害吸收', maxLevel: 255 },
  saturation: { id: 23, name: '饱和', maxLevel: 255 },
  levitation: { id: 24, name: '飘浮', maxLevel: 255 },
  fatal_poison: { id: 25, name: '致命中毒', maxLevel: 255 },
  conduit_power: { id: 26, name: '潮涌能量', maxLevel: 255 },
  slow_falling: { id: 27, name: '缓降', maxLevel: 255 },
  bad_omen: { id: 28, name: '不祥之兆', maxLevel: 5 },
  hero_of_the_village: { id: 29, name: '村庄英雄', maxLevel: 5 },
  darkness: { id: 30, name: '黑暗', maxLevel: 255 },
};

// 常用物品（基岩版）
export const COMMON_ITEMS: Record<string, { name: string; category: string }> = {
  'diamond_sword': { name: '钻石剑', category: '武器' },
  'diamond_pickaxe': { name: '钻石镐', category: '工具' },
  'diamond_axe': { name: '钻石斧', category: '工具' },
  'diamond_shovel': { name: '钻石锹', category: '工具' },
  'diamond_hoe': { name: '钻石锄', category: '工具' },
  'netherite_sword': { name: '下界合金剑', category: '武器' },
  'netherite_pickaxe': { name: '下界合金镐', category: '工具' },
  'bow': { name: '弓', category: '武器' },
  'crossbow': { name: '弩', category: '武器' },
  'arrow': { name: '箭', category: '弹药' },
  'trident': { name: '三叉戟', category: '武器' },
  'shield': { name: '盾牌', category: '防具' },
  'diamond_helmet': { name: '钻石头盔', category: '防具' },
  'diamond_chestplate': { name: '钻石胸甲', category: '防具' },
  'diamond_leggings': { name: '钻石护腿', category: '防具' },
  'diamond_boots': { name: '钻石靴子', category: '防具' },
  'netherite_helmet': { name: '下界合金头盔', category: '防具' },
  'netherite_chestplate': { name: '下界合金胸甲', category: '防具' },
  'netherite_leggings': { name: '下界合金护腿', category: '防具' },
  'netherite_boots': { name: '下界合金靴子', category: '防具' },
  'elytra': { name: '鞘翅', category: '装备' },
  'totem_of_undying': { name: '不死图腾', category: '装备' },
  'golden_apple': { name: '金苹果', category: '食物' },
  'enchanted_golden_apple': { name: '附魔金苹果', category: '食物' },
  'cooked_beef': { name: '牛排', category: '食物' },
  'bread': { name: '面包', category: '食物' },
  'potion': { name: '药水', category: '药水' },
  'splash_potion': { name: '喷溅药水', category: '药水' },
  'lingering_potion': { name: '滞留药水', category: '药水' },
  'experience_bottle': { name: '附魔之瓶', category: '杂项' },
  'ender_pearl': { name: '末影珍珠', category: '杂项' },
  'firework_rocket': { name: '烟花火箭', category: '杂项' },
  'tnt': { name: 'TNT', category: '红石' },
  'command_block': { name: '命令方块', category: '红石' },
  'barrier': { name: '屏障', category: '建筑' },
  'bedrock': { name: '基岩', category: '建筑' },
  'structure_block': { name: '结构方块', category: '建筑' },
};

// 常用实体（基岩版）
export const COMMON_ENTITIES: Record<string, { name: string; category: string }> = {
  'player': { name: '玩家', category: '玩家' },
  'zombie': { name: '僵尸', category: '敌对' },
  'skeleton': { name: '骷髅', category: '敌对' },
  'creeper': { name: '苦力怕', category: '敌对' },
  'spider': { name: '蜘蛛', category: '敌对' },
  'enderman': { name: '末影人', category: '敌对' },
  'blaze': { name: '烈焰人', category: '敌对' },
  'ghast': { name: '恶魂', category: '敌对' },
  'wither_skeleton': { name: '凋零骷髅', category: '敌对' },
  'warden': { name: '监守者', category: '敌对' },
  'wither': { name: '凋零', category: 'Boss' },
  'ender_dragon': { name: '末影龙', category: 'Boss' },
  'cow': { name: '牛', category: '友好' },
  'pig': { name: '猪', category: '友好' },
  'sheep': { name: '羊', category: '友好' },
  'chicken': { name: '鸡', category: '友好' },
  'horse': { name: '马', category: '友好' },
  'wolf': { name: '狼', category: '友好' },
  'cat': { name: '猫', category: '友好' },
  'villager': { name: '村民', category: '友好' },
  'iron_golem': { name: '铁傀儡', category: '友好' },
  'snow_golem': { name: '雪傀儡', category: '友好' },
  'armor_stand': { name: '盔甲架', category: '装饰' },
  'item': { name: '物品', category: '其他' },
  'xp_orb': { name: '经验球', category: '其他' },
  'arrow': { name: '箭', category: '投射物' },
  'fireball': { name: '火球', category: '投射物' },
  'falling_block': { name: '掉落方块', category: '其他' },
  'lightning_bolt': { name: '闪电', category: '其他' },
};

// 选择器说明
export const SELECTORS: Record<string, { name: string; description: string }> = {
  '@a': { name: '所有玩家', description: '选择所有在线玩家' },
  '@p': { name: '最近玩家', description: '选择距离最近的玩家' },
  '@r': { name: '随机玩家', description: '随机选择一个在线玩家' },
  '@s': { name: '自身', description: '选择执行命令的实体自身' },
  '@e': { name: '所有实体', description: '选择所有实体（包括玩家）' },
  '@initiator': { name: '发起者', description: '选择与NPC对话的玩家（仅NPC对话）' },
};

// 常用指令模板
export const COMMAND_TEMPLATES: CommandDefinition[] = [
  {
    name: 'give',
    category: 'give',
    description: '给予玩家物品',
    syntax: ['/give <玩家> <物品> [数量] [数据值] [组件]'],
    examples: [
      '/give @s diamond_sword 1',
      '/give @a diamond 64',
      '/give @p netherite_sword 1 0 {"minecraft:enchantments":{"levels":{"sharpness":5}}}',
    ],
    parameters: [
      { name: '玩家', type: 'selector', required: true, description: '目标玩家' },
      { name: '物品', type: 'item', required: true, description: '物品ID' },
      { name: '数量', type: 'number', required: false, description: '物品数量（1-64）' },
    ],
  },
  {
    name: 'effect',
    category: 'effect',
    description: '给予或清除玩家效果',
    syntax: [
      '/effect <玩家> <效果> [持续时间] [等级] [隐藏粒子]',
      '/effect <玩家> clear',
    ],
    examples: [
      '/effect @s strength 9999 255 true',
      '/effect @a speed 60 2',
      '/effect @p clear',
    ],
    parameters: [
      { name: '玩家', type: 'selector', required: true, description: '目标玩家' },
      { name: '效果', type: 'effect', required: true, description: '效果ID' },
      { name: '持续时间', type: 'number', required: false, description: '持续时间（秒）' },
      { name: '等级', type: 'number', required: false, description: '效果等级（0-255）' },
    ],
  },
  {
    name: 'execute',
    category: 'execute',
    description: '在指定条件下执行命令',
    syntax: [
      '/execute as <实体> at <实体> run <命令>',
      '/execute as <实体> if <条件> run <命令>',
      '/execute positioned <坐标> run <命令>',
    ],
    examples: [
      '/execute as @a at @s run effect @s strength 1 0 true',
      '/execute as @e[type=zombie] at @s run kill @s',
      '/execute as @a[nbt={SelectedItem:{id:"minecraft:bow"}}] at @s run effect @s strength 9999 255 true',
    ],
    parameters: [
      { name: '实体', type: 'selector', required: true, description: '执行命令的实体' },
      { name: '条件', type: 'string', required: false, description: '执行条件' },
      { name: '命令', type: 'string', required: true, description: '要执行的命令' },
    ],
    notes: '基岩版 execute 语法与 Java 版不同，注意使用 as/at/run 关键字',
  },
  {
    name: 'summon',
    category: 'summon',
    description: '召唤实体',
    syntax: ['/summon <实体类型> [名称] [坐标]'],
    examples: [
      '/summon zombie',
      '/summon zombie MyZombie ~ ~ ~',
      '/summon lightning_bolt ~ ~ ~',
    ],
    parameters: [
      { name: '实体类型', type: 'entity', required: true, description: '实体ID' },
      { name: '名称', type: 'string', required: false, description: '实体名称' },
      { name: '坐标', type: 'position', required: false, description: '召唤位置' },
    ],
  },
  {
    name: 'scoreboard',
    category: 'scoreboard',
    description: '管理计分板',
    syntax: [
      '/scoreboard objectives add <名称> dummy [显示名称]',
      '/scoreboard objectives setdisplay <位置> <名称>',
      '/scoreboard players set <玩家> <目标> <分数>',
      '/scoreboard players add <玩家> <目标> <分数>',
      '/scoreboard players operation <玩家> <目标> <操作> <玩家2> <目标2>',
    ],
    examples: [
      '/scoreboard objectives add kills dummy "击杀数"',
      '/scoreboard objectives setdisplay sidebar kills',
      '/scoreboard players set @a kills 0',
      '/scoreboard players add @s kills 1',
    ],
    parameters: [
      { name: '名称', type: 'string', required: true, description: '计分板目标名称' },
      { name: '玩家', type: 'selector', required: true, description: '目标玩家' },
      { name: '分数', type: 'number', required: false, description: '分数值' },
    ],
  },
  {
    name: 'testfor',
    category: 'testfor',
    description: '测试实体是否存在（基岩版专用）',
    syntax: ['/testfor <选择器>'],
    examples: [
      '/testfor @a[tag=holding_bow]',
      '/testfor @e[type=zombie,r=10]',
    ],
    parameters: [
      { name: '选择器', type: 'selector', required: true, description: '要测试的实体选择器' },
    ],
    notes: '基岩版专用指令，Java 版已移除。通常与条件命令方块配合使用。',
  },
  {
    name: 'tag',
    category: 'tag',
    description: '管理实体标签',
    syntax: [
      '/tag <实体> add <标签>',
      '/tag <实体> remove <标签>',
      '/tag <实体> list',
    ],
    examples: [
      '/tag @s add holding_bow',
      '/tag @a remove holding_bow',
      '/tag @e[type=zombie] add marked',
    ],
    parameters: [
      { name: '实体', type: 'selector', required: true, description: '目标实体' },
      { name: '标签', type: 'string', required: true, description: '标签名称' },
    ],
  },
  {
    name: 'gamemode',
    category: 'gamemode',
    description: '更改游戏模式',
    syntax: ['/gamemode <模式> [玩家]'],
    examples: [
      '/gamemode creative',
      '/gamemode survival @a',
      '/gamemode 1 @s',
    ],
    parameters: [
      { name: '模式', type: 'enum', required: true, description: '游戏模式', options: ['survival', 'creative', 'adventure', 'spectator', '0', '1', '2', '3'] },
      { name: '玩家', type: 'selector', required: false, description: '目标玩家' },
    ],
  },
  {
    name: 'teleport',
    category: 'teleport',
    description: '传送实体',
    syntax: [
      '/tp <目标> <目的地>',
      '/tp <目标> <x> <y> <z>',
      '/tp <目标> <x> <y> <z> <y旋转> <x旋转>',
    ],
    examples: [
      '/tp @s @p',
      '/tp @a 0 100 0',
      '/tp @s ~ ~10 ~',
    ],
    parameters: [
      { name: '目标', type: 'selector', required: true, description: '要传送的实体' },
      { name: '目的地', type: 'position', required: true, description: '目标位置或实体' },
    ],
  },
  {
    name: 'title',
    category: 'title',
    description: '显示标题',
    syntax: [
      '/title <玩家> title <文本>',
      '/title <玩家> subtitle <文本>',
      '/title <玩家> actionbar <文本>',
      '/title <玩家> times <淡入> <保持> <淡出>',
    ],
    examples: [
      '/title @a title {"rawtext":[{"text":"§c欢迎！"}]}',
      '/title @s actionbar {"rawtext":[{"text":"§a当前分数: "},{"score":{"name":"@s","objective":"score"}}]}',
    ],
    parameters: [
      { name: '玩家', type: 'selector', required: true, description: '目标玩家' },
      { name: '文本', type: 'string', required: true, description: '标题文本（JSON格式）' },
    ],
  },
  {
    name: 'playsound',
    category: 'playsound',
    description: '播放声音',
    syntax: ['/playsound <声音> <玩家> [坐标] [音量] [音调]'],
    examples: [
      '/playsound random.levelup @a',
      '/playsound mob.zombie.say @s ~ ~ ~ 1 0.5',
    ],
    parameters: [
      { name: '声音', type: 'string', required: true, description: '声音ID' },
      { name: '玩家', type: 'selector', required: true, description: '目标玩家' },
    ],
  },
  {
    name: 'particle',
    category: 'particle',
    description: '生成粒子效果',
    syntax: ['/particle <粒子> <坐标>'],
    examples: [
      '/particle minecraft:heart_particle ~ ~1 ~',
      '/particle minecraft:totem_particle ~ ~ ~',
    ],
    parameters: [
      { name: '粒子', type: 'string', required: true, description: '粒子ID' },
      { name: '坐标', type: 'position', required: true, description: '生成位置' },
    ],
  },
  {
    name: 'setblock',
    category: 'setblock',
    description: '设置方块',
    syntax: ['/setblock <坐标> <方块> [数据值] [处理方式]'],
    examples: [
      '/setblock ~ ~ ~ diamond_block',
      '/setblock ~ ~-1 ~ air',
      '/setblock ~ ~ ~ command_block 0 replace',
    ],
    parameters: [
      { name: '坐标', type: 'position', required: true, description: '方块位置' },
      { name: '方块', type: 'string', required: true, description: '方块ID' },
    ],
  },
  {
    name: 'fill',
    category: 'fill',
    description: '填充区域',
    syntax: ['/fill <起点> <终点> <方块> [数据值] [处理方式]'],
    examples: [
      '/fill ~ ~ ~ ~10 ~10 ~10 stone',
      '/fill ~ ~ ~ ~5 ~5 ~5 air',
    ],
    parameters: [
      { name: '起点', type: 'position', required: true, description: '区域起点' },
      { name: '终点', type: 'position', required: true, description: '区域终点' },
      { name: '方块', type: 'string', required: true, description: '方块ID' },
    ],
  },
  {
    name: 'clear',
    category: 'clear',
    description: '清除物品',
    syntax: ['/clear [玩家] [物品] [数据值] [数量]'],
    examples: [
      '/clear @s',
      '/clear @a diamond',
      '/clear @p diamond_sword 0 1',
    ],
    parameters: [
      { name: '玩家', type: 'selector', required: false, description: '目标玩家' },
      { name: '物品', type: 'item', required: false, description: '要清除的物品' },
    ],
  },
  {
    name: 'kill',
    category: 'kill',
    description: '杀死实体',
    syntax: ['/kill [目标]'],
    examples: [
      '/kill @s',
      '/kill @e[type=zombie]',
      '/kill @e[type=item]',
    ],
    parameters: [
      { name: '目标', type: 'selector', required: false, description: '要杀死的实体' },
    ],
  },
  {
    name: 'say',
    category: 'say',
    description: '发送消息',
    syntax: ['/say <消息>'],
    examples: [
      '/say 大家好！',
      '/say §c警告：§r即将爆炸！',
    ],
    parameters: [
      { name: '消息', type: 'string', required: true, description: '要发送的消息' },
    ],
  },
  {
    name: 'weather',
    category: 'weather',
    description: '更改天气',
    syntax: ['/weather <类型> [持续时间]'],
    examples: [
      '/weather clear',
      '/weather rain 600',
      '/weather thunder',
    ],
    parameters: [
      { name: '类型', type: 'enum', required: true, description: '天气类型', options: ['clear', 'rain', 'thunder'] },
      { name: '持续时间', type: 'number', required: false, description: '持续时间（秒）' },
    ],
  },
  {
    name: 'time',
    category: 'time',
    description: '更改时间',
    syntax: [
      '/time set <时间>',
      '/time add <时间>',
      '/time query <类型>',
    ],
    examples: [
      '/time set day',
      '/time set 18000',
      '/time add 1000',
    ],
    parameters: [
      { name: '时间', type: 'enum', required: true, description: '时间值或预设', options: ['day', 'night', 'noon', 'midnight', 'sunrise', 'sunset', '0-24000'] },
    ],
  },
];

// 选择器参数说明
export const SELECTOR_ARGUMENTS: Record<string, { name: string; description: string; example: string }> = {
  'type': { name: '实体类型', description: '筛选指定类型的实体', example: '@e[type=zombie]' },
  'name': { name: '实体名称', description: '筛选指定名称的实体', example: '@e[name="Boss"]' },
  'tag': { name: '标签', description: '筛选带有指定标签的实体', example: '@e[tag=marked]' },
  'r': { name: '最大半径', description: '筛选指定半径内的实体', example: '@e[r=10]' },
  'rm': { name: '最小半径', description: '筛选指定半径外的实体', example: '@e[rm=5]' },
  'c': { name: '数量', description: '限制选择的实体数量', example: '@e[c=5]' },
  'm': { name: '游戏模式', description: '筛选指定游戏模式的玩家', example: '@a[m=0]' },
  'l': { name: '最大等级', description: '筛选指定等级以下的玩家', example: '@a[l=10]' },
  'lm': { name: '最小等级', description: '筛选指定等级以上的玩家', example: '@a[lm=5]' },
  'scores': { name: '分数', description: '筛选指定分数范围的实体', example: '@a[scores={kills=10..}]' },
  'hasitem': { name: '持有物品', description: '筛选持有指定物品的玩家（基岩版）', example: '@a[hasitem={item=bow}]' },
  'has_permission': { name: '权限', description: '筛选具有指定权限的玩家', example: '@a[has_permission=operator]' },
  'family': { name: '家族', description: '筛选指定家族的实体', example: '@e[family=monster]' },
  'rx': { name: '最大X旋转', description: '筛选X旋转小于指定值的实体', example: '@e[rx=90]' },
  'rxm': { name: '最小X旋转', description: '筛选X旋转大于指定值的实体', example: '@e[rxm=-90]' },
  'ry': { name: '最大Y旋转', description: '筛选Y旋转小于指定值的实体', example: '@e[ry=180]' },
  'rym': { name: '最小Y旋转', description: '筛选Y旋转大于指定值的实体', example: '@e[rym=-180]' },
};

// 附魔列表（基岩版）
export const ENCHANTMENTS: Record<string, { name: string; maxLevel: number; applicable: string[] }> = {
  'sharpness': { name: '锋利', maxLevel: 5, applicable: ['sword', 'axe'] },
  'smite': { name: '亡灵杀手', maxLevel: 5, applicable: ['sword', 'axe'] },
  'bane_of_arthropods': { name: '节肢杀手', maxLevel: 5, applicable: ['sword', 'axe'] },
  'knockback': { name: '击退', maxLevel: 2, applicable: ['sword'] },
  'fire_aspect': { name: '火焰附加', maxLevel: 2, applicable: ['sword'] },
  'looting': { name: '抢夺', maxLevel: 3, applicable: ['sword'] },
  'efficiency': { name: '效率', maxLevel: 5, applicable: ['pickaxe', 'axe', 'shovel', 'hoe'] },
  'silk_touch': { name: '精准采集', maxLevel: 1, applicable: ['pickaxe', 'axe', 'shovel', 'hoe'] },
  'unbreaking': { name: '耐久', maxLevel: 3, applicable: ['all'] },
  'fortune': { name: '时运', maxLevel: 3, applicable: ['pickaxe', 'axe', 'shovel', 'hoe'] },
  'power': { name: '力量', maxLevel: 5, applicable: ['bow'] },
  'punch': { name: '冲击', maxLevel: 2, applicable: ['bow'] },
  'flame': { name: '火矢', maxLevel: 1, applicable: ['bow'] },
  'infinity': { name: '无限', maxLevel: 1, applicable: ['bow'] },
  'protection': { name: '保护', maxLevel: 4, applicable: ['armor'] },
  'fire_protection': { name: '火焰保护', maxLevel: 4, applicable: ['armor'] },
  'blast_protection': { name: '爆炸保护', maxLevel: 4, applicable: ['armor'] },
  'projectile_protection': { name: '弹射物保护', maxLevel: 4, applicable: ['armor'] },
  'thorns': { name: '荆棘', maxLevel: 3, applicable: ['armor'] },
  'feather_falling': { name: '摔落保护', maxLevel: 4, applicable: ['boots'] },
  'respiration': { name: '水下呼吸', maxLevel: 3, applicable: ['helmet'] },
  'aqua_affinity': { name: '水下速掘', maxLevel: 1, applicable: ['helmet'] },
  'depth_strider': { name: '深海探索者', maxLevel: 3, applicable: ['boots'] },
  'frost_walker': { name: '冰霜行者', maxLevel: 2, applicable: ['boots'] },
  'mending': { name: '经验修补', maxLevel: 1, applicable: ['all'] },
  'vanishing_curse': { name: '消失诅咒', maxLevel: 1, applicable: ['all'] },
  'binding_curse': { name: '绑定诅咒', maxLevel: 1, applicable: ['armor', 'elytra'] },
  'loyalty': { name: '忠诚', maxLevel: 3, applicable: ['trident'] },
  'impaling': { name: '穿刺', maxLevel: 5, applicable: ['trident'] },
  'riptide': { name: '激流', maxLevel: 3, applicable: ['trident'] },
  'channeling': { name: '引雷', maxLevel: 1, applicable: ['trident'] },
  'multishot': { name: '多重射击', maxLevel: 1, applicable: ['crossbow'] },
  'piercing': { name: '穿透', maxLevel: 4, applicable: ['crossbow'] },
  'quick_charge': { name: '快速装填', maxLevel: 3, applicable: ['crossbow'] },
  'soul_speed': { name: '灵魂疾行', maxLevel: 3, applicable: ['boots'] },
  'swift_sneak': { name: '迅捷潜行', maxLevel: 3, applicable: ['leggings'] },
};

// 搜索指令
export function searchCommands(query: string): CommandDefinition[] {
  const lowerQuery = query.toLowerCase();
  return COMMAND_TEMPLATES.filter(cmd => 
    cmd.name.includes(lowerQuery) ||
    cmd.description.includes(query) ||
    cmd.category.includes(lowerQuery) ||
    cmd.examples.some(ex => ex.toLowerCase().includes(lowerQuery))
  );
}

// 搜索效果
export function searchEffects(query: string): Array<{ id: string; numericId: number; name: string; maxLevel: number }> {
  const lowerQuery = query.toLowerCase();
  return Object.entries(EFFECTS)
    .filter(([id, effect]) => 
      id.includes(lowerQuery) || 
      effect.name.includes(query)
    )
    .map(([id, effect]) => ({ id, numericId: effect.id, name: effect.name, maxLevel: effect.maxLevel }));
}

// 搜索物品
export function searchItems(query: string): Array<{ id: string; name: string; category: string }> {
  const lowerQuery = query.toLowerCase();
  return Object.entries(COMMON_ITEMS)
    .filter(([id, item]) => 
      id.includes(lowerQuery) || 
      item.name.includes(query) ||
      item.category.includes(query)
    )
    .map(([id, item]) => ({ id, ...item }));
}

// 搜索实体
export function searchEntities(query: string): Array<{ id: string; name: string; category: string }> {
  const lowerQuery = query.toLowerCase();
  return Object.entries(COMMON_ENTITIES)
    .filter(([id, entity]) => 
      id.includes(lowerQuery) || 
      entity.name.includes(query) ||
      entity.category.includes(query)
    )
    .map(([id, entity]) => ({ id, ...entity }));
}
