/** Minimalist practice-book line-art sketches for concrete and visual words.
 *  Each entry defines SVG primitives on an 80x64 viewBox. */
export type SketchDef = {
  id: string
  /** SVG inner markup (paths, circles, lines, rects) on viewBox 0 0 80 64. */
  svg: string
  /** Exact hanzi matches checked first. */
  words: string[]
}

const SKETCHES: SketchDef[] = [
  {
    id: 'sun',
    words: ['太阳', '阳光', '晴', '晴天', '日', '白天', '早', '早上', '早晨', '亮', '光明', '温暖', '晒'],
    svg: '<circle cx="40" cy="32" r="12"/><path d="M40 10v6M40 48v6M18 32h6M56 32h6M24.4 16.4l4.2 4.2M51.4 43.4l4.2 4.2M55.6 16.4l-4.2 4.2M28.6 43.4l-4.2 4.2"/>',
  },
  {
    id: 'moon',
    words: ['月亮', '月', '晚上', '夜晚', '夜里', '黑夜', '半夜', '失眠'],
    svg: '<path d="M48 16a18 18 0 1 0 12 28 14 14 0 0 1-12-28z"/><path d="M56 18l1.5 3.5 3.5 1.5-3.5 1.5L56 28l-1.5-3.5L51 23l3.5-1.5z"/>',
  },
  {
    id: 'cloud-rain',
    words: ['雨', '下雨', '雨水', '雨季', '湿', '潮湿'],
    svg: '<path d="M24 38h33a10 10 0 0 0 1-20 14 14 0 0 0-27-3A11 11 0 0 0 24 38z"/><path d="M28 45l-3 9M40 45l-3 9M52 45l-3 9"/>',
  },
  {
    id: 'cloud',
    words: ['云', '白云', '阴', '阴天', '天气', '空气'],
    svg: '<path d="M22 44h36a11 11 0 0 0 1-22 15 15 0 0 0-29-3 12 12 0 0 0-8 25z"/>',
  },
  {
    id: 'snow',
    words: ['雪', '下雪', '雪花', '冷', '冰', '冬天', '寒', '寒冷', '冻'],
    svg: '<path d="M40 10v44M21 21l38 22M59 21L21 43"/><path d="M35 15l5 5 5-5M35 49l5-5 5 5M24 27l5-2-1-5M56 37l-5 2 1 5"/>',
  },
  {
    id: 'wind',
    words: ['风', '刮风', '大风', '台风', '吹'],
    svg: '<path d="M12 24h36a6 6 0 1 0-6-6M10 34h48a7 7 0 1 1-7 7M16 44h24a5 5 0 1 1-5 5"/>',
  },
  {
    id: 'mountain',
    words: ['山', '爬山', '高山', '山峰', '风景', '自然'],
    svg: '<path d="M10 50L30 18l14 22 8-12 18 22z"/><path d="M25 26l5 3 5-3"/>',
  },
  {
    id: 'water',
    words: ['水', '河', '江', '海', '湖', '流', '游泳', '波浪', '洪水', '漂'],
    svg: '<path d="M10 26c6-5 12-5 18 0s12 5 18 0 12-5 18 0M10 38c6-5 12-5 18 0s12 5 18 0 12-5 18 0M10 50c6-5 12-5 18 0s12 5 18 0 12-5 18 0"/>',
  },
  {
    id: 'fire',
    words: ['火', '着火', '烧', '热', '温暖', '烤', '燃烧'],
    svg: '<path d="M40 10c8 10 16 18 16 28a16 16 0 1 1-32 0c0-7 4-13 8-17 0 5 3 8 6 8-2-6 0-13 2-19z"/><path d="M40 34c4 4 6 8 6 12a6 6 0 1 1-12 0c0-4 2-8 6-12z"/>',
  },
  {
    id: 'tree',
    words: ['树', '树木', '森林', '木', '公园', '树叶', '植物'],
    svg: '<path d="M40 54V34"/><circle cx="40" cy="24" r="14"/><path d="M32 42l8-6 8 6M28 54h24"/>',
  },
  {
    id: 'flower',
    words: ['花', '鲜花', '草', '开花', '香', '春天'],
    svg: '<circle cx="40" cy="24" r="5"/><circle cx="40" cy="14" r="5"/><circle cx="49" cy="21" r="5"/><circle cx="46" cy="31" r="5"/><circle cx="34" cy="31" r="5"/><circle cx="31" cy="21" r="5"/><path d="M40 36v18M40 46c-6-4-10-2-11 2"/>',
  },
  {
    id: 'house',
    words: ['家', '家庭', '房子', '房间', '住', '回家', '家乡', '建筑', '搬家'],
    svg: '<path d="M14 30L40 12l26 18M20 26v26h40V26"/><rect x="34" y="36" width="12" height="16"/><rect x="24" y="32" width="6" height="6"/>',
  },
  {
    id: 'door',
    words: ['门', '门口', '开', '关', '进', '出', '敲门'],
    svg: '<rect x="24" y="10" width="32" height="44" rx="2"/><circle cx="49" cy="33" r="2.2"/><path d="M18 54h44"/>',
  },
  {
    id: 'window',
    words: ['窗', '窗户'],
    svg: '<rect x="20" y="12" width="40" height="40" rx="2"/><path d="M40 12v40M20 32h40"/>',
  },
  {
    id: 'bed',
    words: ['床', '睡', '睡觉', '休息', '卧室', '醒', '做梦'],
    svg: '<path d="M14 22v28M66 32v18M14 40h52M14 32h22a6 6 0 0 1 6 6v2"/><circle cx="24" cy="27" r="4"/>',
  },
  {
    id: 'chair',
    words: ['椅子', '坐', '座位'],
    svg: '<path d="M26 14v22h28v18M26 36v18M26 36h28"/>',
  },
  {
    id: 'table',
    words: ['桌子', '桌'],
    svg: '<path d="M14 24h52v6H14zM20 30v24M60 30v24"/>',
  },
  {
    id: 'book',
    words: ['书', '看书', '读书', '课本', '小说', '杂志', '词典', '字典', '图书馆', '学习', '复习', '预习', '知识', '文化', '教育'],
    svg: '<path d="M40 18c-8-4-18-4-24 0v32c6-4 16-4 24 0 8-4 18-4 24 0V18c-6-4-16-4-24 0zM40 18v32"/><path d="M22 26h12M22 34h12M46 26h12M46 34h12"/>',
  },
  {
    id: 'pen',
    words: ['笔', '钢笔', '铅笔', '写', '写字', '画', '画画', '作业', '签名', '记录'],
    svg: '<path d="M20 48l4-12L50 10l8 8-26 26zM44 16l8 8M20 48l12-4"/>',
  },
  {
    id: 'letter',
    words: ['信', '写信', '寄', '邮件', '电子邮件', '信封', '通知', '消息'],
    svg: '<rect x="14" y="16" width="52" height="34" rx="3"/><path d="M15 18l25 18 25-18"/>',
  },
  {
    id: 'phone',
    words: ['手机', '电话', '打电话', '短信', '联系', '接', '挂'],
    svg: '<rect x="26" y="8" width="28" height="48" rx="4"/><path d="M35 13h10M26 47h28"/><circle cx="40" cy="51.5" r="1.8"/>',
  },
  {
    id: 'laptop',
    words: ['电脑', '上网', '网络', '网站', '软件', '信息', '打字'],
    svg: '<rect x="18" y="14" width="44" height="28" rx="2"/><path d="M12 46h56l-4 6H16z"/>',
  },
  {
    id: 'tv',
    words: ['电视', '节目', '新闻', '电影', '看电影'],
    svg: '<rect x="14" y="16" width="52" height="34" rx="3"/><path d="M30 16l-6-8M50 16l6-8M28 54h24"/>',
  },
  {
    id: 'camera',
    words: ['照相', '照片', '相机', '拍照', '拍'],
    svg: '<rect x="14" y="20" width="52" height="32" rx="4"/><path d="M28 20l4-6h16l4 6"/><circle cx="40" cy="36" r="9"/>',
  },
  {
    id: 'clock',
    words: ['表', '手表', '钟', '时间', '点', '小时', '分钟', '刻', '准时', '迟到', '早', '晚'],
    svg: '<circle cx="40" cy="32" r="20"/><path d="M40 20v12l8 5M36 9h8"/>',
  },
  {
    id: 'money',
    words: ['钱', '元', '块', '毛', '角', '分', '买', '卖', '花钱', '便宜', '贵', '价格', '银行', '工资', '发财', '穷', '富'],
    svg: '<circle cx="40" cy="32" r="19"/><path d="M34 22l6 8 6-8M33 32h14M33 38h14M40 30v14"/>',
  },
  {
    id: 'bag',
    words: ['包', '书包', '钱包', '行李', '购物', '商店', '超市'],
    svg: '<path d="M20 24h40l-3 28H23zM30 24v-4a10 10 0 0 1 20 0v4"/>',
  },
  {
    id: 'gift',
    words: ['礼物', '送', '节日', '春节', '生日'],
    svg: '<rect x="18" y="26" width="44" height="28" rx="2"/><path d="M16 20h48v6H16zM40 20v34M40 20c-6-8-14-4-10 0M40 20c6-8 14-4 10 0"/>',
  },
  {
    id: 'cake',
    words: ['蛋糕', '甜点', '庆祝'],
    svg: '<rect x="18" y="32" width="44" height="20" rx="3"/><path d="M18 40c6 3 11 3 15 0s9-3 14 0 9 3 15 0M40 20v12M40 12c2 3 2 5 0 6-2-1-2-3 0-6z"/>',
  },
  {
    id: 'rice',
    words: ['饭', '米饭', '米', '吃', '吃饭', '早饭', '午饭', '晚饭', '饿', '饱', '餐厅', '饭店', '食堂'],
    svg: '<path d="M16 32h48a24 24 0 0 1-48 0zM28 52h24M24 24c4-6 28-6 32 0M48 12l10 16M54 10l8 18"/>',
  },
  {
    id: 'cup',
    words: ['茶', '喝茶', '喝', '杯子', '水杯', '咖啡', '渴', '饮料', '牛奶', '果汁'],
    svg: '<path d="M20 22h32v18a12 12 0 0 1-12 12h-8a12 12 0 0 1-12-12zM52 26h6a5 5 0 0 1 0 10h-6M28 12c0 3 2 4 2 6M40 12c0 3 2 4 2 6"/>',
  },
  {
    id: 'apple',
    words: ['苹果', '水果', '梨', '桃', '果'],
    svg: '<path d="M40 22c-10-4-20 4-18 18 1 10 8 16 14 14 2-1 6-1 8 0 6 2 13-4 14-14 2-14-8-22-18-18z"/><path d="M40 22c0-6 4-10 8-11"/>',
  },
  {
    id: 'bread',
    words: ['面包', '饼干', '包子', '饺子'],
    svg: '<path d="M18 32c-4-10 6-18 22-18s26 8 22 18v16H18z"/><path d="M30 22l-4 8M40 20l-4 10M50 22l-4 8"/>',
  },
  {
    id: 'noodles',
    words: ['面条', '面', '汤', '碗'],
    svg: '<path d="M16 34h48a24 24 0 0 1-48 0zM26 20v14M34 18v16M42 20v14M20 14l32 4"/>',
  },
  {
    id: 'medicine',
    words: ['药', '吃药', '生病', '病', '医院', '医生', '护士', '健康', '头疼', '发烧', '感冒'],
    svg: '<rect x="18" y="22" width="44" height="20" rx="10" transform="rotate(-30 40 32)"/><path d="M35 23l10 18"/>',
  },
  {
    id: 'car',
    words: ['车', '汽车', '出租车', '公共汽车', '开车', '司机', '交通', '堵车', '停车场'],
    svg: '<path d="M14 38l5-14h32l8 14h7v10H14z"/><circle cx="24" cy="48" r="5"/><circle cx="56" cy="48" r="5"/>',
  },
  {
    id: 'bike',
    words: ['自行车', '骑', '骑车'],
    svg: '<circle cx="20" cy="44" r="10"/><circle cx="60" cy="44" r="10"/><path d="M20 44l14-16h16l10 16M34 28l6 16h20M48 22h8"/>',
  },
  {
    id: 'train',
    words: ['火车', '地铁', '火车站', '站', '铁路', '高铁'],
    svg: '<rect x="22" y="12" width="36" height="34" rx="6"/><path d="M22 30h36M30 46l-6 8M50 46l6 8M28 52h24"/><circle cx="30" cy="38" r="2.5"/><circle cx="50" cy="38" r="2.5"/>',
  },
  {
    id: 'plane',
    words: ['飞机', '机场', '飞', '航班', '起飞', '降落', '旅游', '旅行', '出国'],
    svg: '<path d="M12 34l56-16-22 24 8 10-8 2-10-10-14 4 4-8z"/>',
  },
  {
    id: 'boat',
    words: ['船', '轮船', '航海'],
    svg: '<path d="M14 40h52l-8 10H22zM38 14v26M38 14l18 20H38"/>',
  },
  {
    id: 'map-road',
    words: ['路', '马路', '街道', '街', '地图', '方向', '迷路', '走', '散步', '出发'],
    svg: '<path d="M40 12a14 14 0 0 1 14 14c0 11-14 24-14 24S26 37 26 26a14 14 0 0 1 14-14z"/><circle cx="40" cy="26" r="5"/>',
  },
  {
    id: 'shirt',
    words: ['衣服', '衬衫', '穿', '脱', '洗', '裤子', '裙子', '外套', '毛衣'],
    svg: '<path d="M26 14l14 6 14-6 12 10-7 9-7-5v24H28V28l-7 5-7-9z"/>',
  },
  {
    id: 'glasses',
    words: ['眼镜', '戴', '近视'],
    svg: '<circle cx="24" cy="34" r="10"/><circle cx="56" cy="34" r="10"/><path d="M34 34h12M14 32l-4-8M66 32l4-8"/>',
  },
  {
    id: 'umbrella',
    words: ['伞', '雨伞', '打伞'],
    svg: '<path d="M14 34a26 26 0 0 1 52 0zM40 34v18a4 4 0 0 1-8 0"/>',
  },
  {
    id: 'key',
    words: ['钥匙', '锁', '开锁'],
    svg: '<circle cx="26" cy="32" r="9"/><path d="M35 32h29M54 32v8M61 32v6"/>',
  },
  {
    id: 'cat',
    words: ['猫', '小猫'],
    svg: '<path d="M22 28l4-14 10 8h8l10-8 4 14a18 18 0 1 1-36 0z"/><circle cx="33" cy="32" r="2"/><circle cx="47" cy="32" r="2"/><path d="M38 37l2 2 2-2M16 34h8M16 38h8M56 34h8M56 38h8"/>',
  },
  {
    id: 'dog',
    words: ['狗', '小狗', '宠物'],
    svg: '<path d="M22 24c-6 0-8 10-4 14l4-4v10a16 16 0 0 0 36 0V34l4 4c4-4 2-14-4-14l-6 4H28z"/><circle cx="33" cy="34" r="2"/><circle cx="47" cy="34" r="2"/><path d="M37 41h6l-3 3z"/>',
  },
  {
    id: 'bird',
    words: ['鸟', '小鸟', '鸽子', '飞翔'],
    svg: '<path d="M16 38c8-14 22-18 34-12l12-4-6 8c0 12-10 20-24 20-8 0-14-4-16-12z"/><circle cx="48" cy="28" r="1.8"/>',
  },
  {
    id: 'fish',
    words: ['鱼', '钓鱼', '海鲜'],
    svg: '<path d="M16 32c10-14 28-14 38 0-10 14-28 14-38 0zM54 32l12-10v20z"/><circle cx="26" cy="30" r="2"/>',
  },
  {
    id: 'eye',
    words: ['眼睛', '眼', '看', '看见', '观察', '注意', '发现', '盯着'],
    svg: '<path d="M12 32c10-14 46-14 56 0-10 14-46 14-56 0z"/><circle cx="40" cy="32" r="7"/>',
  },
  {
    id: 'ear',
    words: ['耳朵', '听', '听见', '听懂', '声音', '音乐', '歌', '唱歌'],
    svg: '<path d="M28 24a14 14 0 0 1 26 4c0 8-8 10-8 16a6 6 0 0 1-12 0"/><path d="M36 28a6 6 0 0 1 8 6c0 4-4 5-4 8"/>',
  },
  {
    id: 'heart',
    words: ['心', '爱', '喜欢', '爱情', '感动', '关心', '感情', '心情'],
    svg: '<path d="M40 52S16 38 16 24a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 14-24 28-24 28z"/>',
  },
  {
    id: 'smile',
    words: ['笑', '微笑', '高兴', '快乐', '开心', '幸福', '幽默', '愉快'],
    svg: '<circle cx="40" cy="32" r="20"/><circle cx="33" cy="27" r="2"/><circle cx="47" cy="27" r="2"/><path d="M31 38a10 10 0 0 0 18 0"/>',
  },
  {
    id: 'sad',
    words: ['哭', '难过', '伤心', '悲伤', '失望', '后悔', '痛苦'],
    svg: '<circle cx="40" cy="32" r="20"/><circle cx="33" cy="27" r="2"/><circle cx="47" cy="27" r="2"/><path d="M31 43a10 10 0 0 1 18 0"/>',
  },
  {
    id: 'hand',
    words: ['手', '拿', '抓', '拉', '推', '打', '帮忙', '帮助', '握手', '鼓掌'],
    svg: '<path d="M24 34V20a3 3 0 0 1 6 0v10M30 16a3 3 0 0 1 6 0v14M36 14a3 3 0 0 1 6 0v16M42 18a3 3 0 0 1 6 0v16l6-6a3 3 0 0 1 4 4L48 48a14 14 0 0 1-24-10z"/>',
  },
  {
    id: 'person',
    words: ['人', '我', '你', '他', '她', '朋友', '同学', '老师', '学生', '医生', '爸爸', '妈妈', '哥哥', '姐姐', '弟弟', '妹妹', '孩子'],
    svg: '<circle cx="40" cy="20" r="8"/><path d="M22 52a18 18 0 0 1 36 0"/>',
  },
  {
    id: 'ball',
    words: ['球', '足球', '篮球', '打球', '踢', '运动', '体育', '比赛'],
    svg: '<circle cx="40" cy="32" r="19"/><path d="M22 26c12 4 24 4 36 0M22 38c12-4 24-4 36 0M40 13v38"/>',
  },
  {
    id: 'music',
    words: ['音乐', '歌', '唱歌', '跳舞', '演奏', '乐器', '钢琴'],
    svg: '<circle cx="28" cy="46" r="6"/><circle cx="52" cy="42" r="6"/><path d="M34 46V18l24-5v29M34 26l24-5"/>',
  },
  {
    id: 'arrows-up-down',
    words: ['上', '下', '上升', '下降', '提高', '降低', '增长', '减少'],
    svg: '<path d="M28 50V16M20 24l8-8 8 8M52 14v34M44 40l8 8 8-8"/>',
  },
  {
    id: 'arrows-lr',
    words: ['左', '右', '左边', '右边', '来', '去', '来回'],
    svg: '<path d="M14 24h36M22 16l-8 8 8 8M66 40H30M58 32l8 8-8 8"/>',
  },
  {
    id: 'size',
    words: ['大', '小', '大小', '高', '矮', '长', '短', '胖', '瘦'],
    svg: '<rect x="14" y="16" width="28" height="28" rx="3"/><rect x="50" y="32" width="14" height="14" rx="2"/>',
  },
  {
    id: 'school',
    words: ['学校', '大学', '中学', '小学', '教室', '考试', '毕业', '专业', '硕士', '博士'],
    svg: '<path d="M12 26l28-12 28 12-28 12z"/><path d="M22 31v13c0 5 8 8 18 8s18-3 18-8V31M64 28v16"/>',
  },
  {
    id: 'work',
    words: ['工作', '公司', '上班', '办公室', '经理', '同事', '职业', '面试', '辞职', '生意'],
    svg: '<rect x="16" y="22" width="48" height="30" rx="3"/><path d="M32 22v-6h16v6M16 34h48"/>',
  },
]

const BY_WORD = new Map<string, SketchDef>()
for (const s of SKETCHES) {
  for (const w of s.words) {
    if (!BY_WORD.has(w)) BY_WORD.set(w, s)
  }
}

/** Finds a minimalist sketch for a word, first by exact hanzi match, then by character cues. */
export function sketchFor(hanzi: string): SketchDef | undefined {
  const exact = BY_WORD.get(hanzi)
  if (exact) return exact
  for (const c of hanzi) {
    const byChar = BY_WORD.get(c)
    if (byChar) return byChar
  }
  return undefined
}
