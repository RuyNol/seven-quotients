export const dimensions = [
  {
    id: 'IQ', name: '智商', focus: '认知习惯', color: '#80adff', icon: '✦',
    description: '拆解问题、核对证据和理解新知识。',
    strengths: '把复杂信息分成小块，找出能验证的关键点。',
    practice: '挑一个最近没想清楚的问题，写下「已知、未知、下一步怎么验证」。先验证最关键的一条。',
    items: [
      '面对一个复杂问题，我会先把它拆成几个具体的小问题。',
      '遇到互相矛盾的说法，我会查看它们各自依据的证据。',
      '学到新概念后，我会试着用自己的例子解释它。',
      '碰到听起来合理的说法，我常在没查看依据时就接受。',
      '发现新信息和原先判断不一致时，我会重新检查原先的判断。',
      '尝试过一种办法后，我会回看实际结果是否符合预期。',
    ],
  },
  {
    id: 'EQ', name: '情商', focus: '情绪觉察与调节', color: '#f69abe', icon: '♥',
    description: '辨认情绪、表达感受和缓和冲动。',
    strengths: '在情绪升高时，先辨认感受，再选择怎么回应。',
    practice: '下一次心烦时，先写下「发生了什么」「我现在感到什么」，停十秒，再决定要不要回应。',
    items: [
      '心情起变化时，我能用具体的词说出自己正在感受什么。',
      '我会留意哪些情境容易引发我的某种情绪。',
      '情绪很强烈时，我会先停一停再回复消息或开口。',
      '感到不舒服时，我会用描述感受的方式表达，而不是指责对方。',
      '我在情绪正激动时会马上做出容易后悔的回应。',
      '遇到需要平复情绪的时候，我会尝试一种对自己有用的办法。',
    ],
  },
  {
    id: 'SQ', name: '社交商', focus: '沟通与协作', color: '#ffd477', icon: '◈',
    description: '倾听、协作，以及清楚地表达边界。',
    strengths: '确认彼此的理解，减少合作中不必要的误会。',
    practice: '和别人商量一件事时，先用一句话复述对方的重点，再确认「我理解得对吗？」',
    items: [
      '当别人的意思不太清楚时，我会请对方再具体说一说。',
      '一起做事时，我会和他人确认由谁负责什么。',
      '我不方便答应请求时，会直接而礼貌地说明。',
      '别人还没表达完，我就会替对方下结论。',
      '遇到意见分歧时，我会试着找出双方都在意的部分。',
      '我发现某次沟通产生了误会时，会找机会澄清。',
    ],
  },
  {
    id: 'AQ', name: '逆商', focus: '应对挫折', color: '#ff927d', icon: '△',
    description: '在受阻时调整计划、求助和继续行动。',
    strengths: '受挫时，把注意力转向仍有办法改变的部分。',
    practice: '写下一件卡住的事，区分「可控」「暂时不可控」，然后为可控的一项安排一个十分钟内能开始的动作。',
    items: [
      '事情受阻时，我会区分哪些部分自己还能改变。',
      '原先的办法行不通时，我会试着调整做法。',
      '遇到难以独自解决的问题时，我会向合适的人寻求帮助。',
      '一次尝试不顺利，我就会停止为这件事尝试别的办法。',
      '遇到压力时，我会先做一个小步骤，而不是等到完全有把握。',
      '一件难事过去后，我会回顾哪些应对方式值得保留。',
    ],
  },
  {
    id: 'MQ', name: '德商', focus: '原则与责任', color: '#c7a8ff', icon: '◇',
    description: '关注诚信、公平、承诺与决定的影响。',
    strengths: '在承诺或做决定前，留意别人会受到怎样的影响。',
    practice: '挑一项需要做的决定，写下「谁会受影响」「如果角色互换，我觉得公平吗？」再看是否要调整。',
    items: [
      '发现自己可能无法兑现承诺时，我会尽早告诉受影响的人。',
      '发现自己提供的信息有错时，我会主动说明并更正。',
      '做涉及其他人的决定前，我会考虑他们会受到什么影响。',
      '对自己有利时，我会忽略事先和别人约定的规则。',
      '使用他人分享的信息前，我会考虑自己是否有权限转发。',
      '分配合作成果的功劳时，我会说清楚别人的具体贡献。',
    ],
  },
  {
    id: 'PQ', name: '体商', focus: '身心照护习惯', color: '#8be2af', icon: '✚',
    description: '觉察身体状态，安排活动、休息和恢复。',
    strengths: '留意疲劳和活动后的感受，并据此调整日常安排。',
    practice: '选一个自己方便做到的恢复动作，如结束长时间坐着后起来活动一下；未来一周记下什么时候最容易做到。',
    items: [
      '安排日程时，我会给睡眠留出足够的时间。',
      '我会安排适合自己身体状况的活动。',
      '长时间保持同一姿势后，我会找机会改变姿势或短暂活动。',
      '明显觉得疲劳时，我仍会照原计划继续，不留恢复时间。',
      '我会根据睡眠或疲劳状况调整当天的活动量。',
      '我会留意哪些日常习惯让我第二天更容易恢复精力。',
    ],
  },
  {
    id: 'TQ', name: '技商', focus: '技术使用与判断', color: '#74e0e6', icon: '⌗',
    description: '学习新工具、核对技术输出、保护隐私。',
    strengths: '用实际任务验证工具是否有用，同时留意输出与隐私。',
    practice: '选一个无敏感信息的小任务，试用一个数字工具；记录它是否省时，并用可靠来源核对一项关键输出。',
    items: [
      '需要学习一个数字工具时，我会用一个小任务试着操作。',
      '工具生成的结果会被用于重要决定时，我会先核对关键信息。',
      '使用新服务之前，我会留意它要求哪些数据权限。',
      '我会直接照用工具生成的重要内容，不检查是否出错。',
      '选工具时，我会根据任务需要比较几种可行的做法。',
      '工具出现问题时，我会查看提示信息或官方说明来定位原因。',
    ],
  },
];

export const options = ['几乎从不', '很少', '有时', '经常', '几乎总是'];
export const bands = [
  { min: 0, max: 12, label: '接近几乎从不', note: '这些行为很少出现。先挑一项自己有机会尝试的行为。' },
  { min: 13, max: 37, label: '接近很少', note: '这些行为偶尔出现，可以从一个容易重复的小动作开始。' },
  { min: 38, max: 62, label: '接近有时', note: '这些行为在部分情境下出现，可以留意哪些条件有助于做到。' },
  { min: 63, max: 87, label: '接近经常', note: '这些行为较常出现，可以观察哪些情境例外，并提前做准备。' },
  { min: 88, max: 100, label: '接近几乎总是', note: '自评中这些行为较稳定，可以留意什么在帮助你维持。' },
];

// Indices are zero-based; each dimension has one reverse-scored statement.
const reverseIndices = { IQ: 3, EQ: 4, SQ: 3, AQ: 3, MQ: 3, PQ: 3, TQ: 3 };
export const sections = dimensions.map((dimension) => ({
  ...dimension,
  questions: dimension.items.map((text, index) => ({
    id: `${dimension.id}-${index + 1}`, text, reverse: index === reverseIndices[dimension.id],
  })),
}));
export const questions = sections.flatMap((dimension) => dimension.questions);

export function isAnswer(value) {
  return Number.isInteger(value) && value >= 0 && value < options.length;
}

export function normalizeAnswers(input) {
  return Object.fromEntries(questions.filter(({ id }) => isAnswer(input?.[id])).map(({ id }) => [id, input[id]]));
}

export function scoreAnswers(answers) {
  if (questions.some(({ id }) => !isAnswer(answers?.[id]))) return null;
  return sections.map((dimension) => {
    const raw = dimension.questions.reduce((sum, { id, reverse }) => sum + (reverse ? 4 - answers[id] : answers[id]), 0);
    const score = Math.round(raw / (dimension.questions.length * 4) * 100);
    return { ...dimension, score, band: bands.find(({ min, max }) => min <= score && score <= max) };
  });
}

export function makeAiPrompt(results) {
  return [
    '请解读我的一份七维行为自评报告。它反映过去四周的自评频率，并非标准化测验、诊断或人群排名。每项分数满分 100，维度独立，IQ 不代表标准智商。各维度的结果为：',
    ...results.map(({ id, focus, score, band }) => `- ${id}（${focus}）：${score}/100，${band.label}`),
    '请用简体中文，先总结分数中较高和较低的行为维度（并列时请说明），再为未来一周提供 2–3 项低成本、可打勾记录的行动。把解释写成待验证的假设，不推断人格、智商、健康状况或道德水平。没有逐题答案，也没有人群常模，请不要编造。',
  ].join('\n');
}
