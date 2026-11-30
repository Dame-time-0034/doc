// 由 GitHub Actions 调用：把页面传来的分数回传给实验空间，不需要自建服务器
const crypto = require('crypto');

const HOST = 'https://www.ilab-x.com';
const APPID = process.env.ILAB_APPID || '111264';
const SECRET = process.env.ILAB_SECRET || '';
const TOKEN = (process.env.ILAB_ACCESS_TOKEN || '').trim();
const USERNAME = (process.env.ILAB_USERNAME || '').trim();
const ORIGIN_ID = (process.env.INPUT_ORIGIN_ID || '').trim();
const TITLE = (process.env.INPUT_TITLE || '空地一体协同智能载具虚拟仿真实验').trim();
const SCORE = Math.round(Number(process.env.INPUT_SCORE));

if (!SECRET || !TOKEN) throw new Error('缺少 ILAB_SECRET 或 ILAB_ACCESS_TOKEN');
if (!ORIGIN_ID) throw new Error('缺少 originId');
if (!(SCORE >= 0 && SCORE <= 100)) throw new Error('分数必须在 0~100 之间');

function grade(score) {
  if (score >= 90) return '优秀';
  if (score >= 80) return '良好';
  if (score >= 70) return '中等';
  if (score >= 60) return '及格';
  return '不及格';
}

function buildData() {
  const now = Date.now();
  const start = now - 600000;
  const steps = [];
  for (let i = 0; i < 10; i += 1) {
    const s = start + i * 60000;
    steps.push({
      seq: i + 1,
      title: '实验步骤' + (i + 1),
      startTime: s,
      endTime: s + 55000,
      timeUsed: 55,
      expectTime: 60,
      maxScore: 100,
      score: SCORE,
      repeatCount: 1,
      evaluation: grade(SCORE),
      scoringModel: '人工评分',
      remarks: '',
      ext_data: { score: SCORE }
    });
  }
  return {
    username: USERNAME,
    title: TITLE,
    childProjectTitle: '空地一体实验',
    status: 1,
    score: SCORE,
    startTime: start,
    endTime: now,
    timeUsed: 600,
    appid: APPID,
    originId: ORIGIN_ID,
    ext_data: { grade: grade(SCORE) },
    ai_data: { ai_call_count: 0, ai_models_used: [], ai_usage_scenarios: [] },
    steps: steps
  };
}

async function main() {
  const url = HOST + '/open/api/v2/data_upload?access_token=' + encodeURIComponent(TOKEN);
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
    body: JSON.stringify(buildData())
  });
  const text = await resp.text();
  console.log('平台返回：' + text);
  let result;
  try {
    result = JSON.parse(text);
  } catch (e) {
    throw new Error('平台返回非 JSON：' + text.slice(0, 200));
  }
  if (result.code !== 0) throw new Error('回传失败：' + (result.msg || result.code));
  console.log('回传成功，记录 id=' + result.id + '，originId=' + ORIGIN_ID);
}

main().catch(function (e) {
  console.error(e.message);
  process.exit(1);
});
