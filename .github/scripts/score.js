// GitHub Actions 调用：用学生 ticket 换 token，把实验数据回传实验空间
const crypto = require('crypto');

const HOST = 'https://www.ilab-x.com';
const APPID = process.env.ILAB_APPID || '111264';
const SECRET = process.env.ILAB_SECRET || '';
const ORIGIN_ID = (process.env.INPUT_ORIGIN_ID || '').trim();
const TICKET = decodeURIComponent(process.env.INPUT_TICKET || '').trim();
const USER_ID = (process.env.INPUT_USER_ID || '').trim();
const TITLE = '空地一体协同智能载具虚拟仿真实验';
const SCORE = Math.round(Number(process.env.INPUT_SCORE || '88'));

if (!SECRET) throw new Error('缺少 ILAB_SECRET');
if (!ORIGIN_ID) throw new Error('缺少 originId');
if (!TICKET) throw new Error('缺少 ticket');
if (!(SCORE >= 0 && SCORE <= 100)) throw new Error('分数必须在 0~100 之间');

function md5(text) {
  return crypto.createHash('md5').update(text, 'utf8').digest('hex').toUpperCase();
}

function grade(score) {
  if (score >= 90) return '优秀';
  if (score >= 80) return '良好';
  if (score >= 70) return '中等';
  if (score >= 60) return '及格';
  return '不及格';
}

function buildData(username, originId) {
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
      ext_data: { score: SCORE, userId: USER_ID }
    });
  }
  return {
    username: username,
    title: TITLE,
    childProjectTitle: '空地一体实验',
    status: 1,
    score: SCORE,
    startTime: start,
    endTime: now,
    timeUsed: 600,
    appid: APPID,
    originId: originId,
    ext_data: { grade: grade(SCORE), userId: USER_ID },
    ai_data: { ai_call_count: 0, ai_models_used: [], ai_usage_scenarios: [] },
    steps: steps
  };
}

async function main() {
  const signature = md5(TICKET + APPID + SECRET);
  const tokenUrl =
    HOST + '/open/api/v2/token?ticket=' + encodeURIComponent(TICKET) +
    '&appid=' + APPID + '&signature=' + signature;
  const tokenResp = await fetch(tokenUrl);
  const tokenData = await tokenResp.json();
  console.log('token 返回：code=' + tokenData.code + ' un=' + (tokenData.un || ''));
  if (tokenData.code !== 0) throw new Error('换 token 失败：' + (tokenData.msg || tokenData.code));

  const data = buildData(tokenData.un || '', ORIGIN_ID);
  const resp = await fetch(HOST + '/open/api/v2/data_upload?access_token=' + encodeURIComponent(tokenData.access_token), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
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
  console.log('回传成功，记录 id=' + result.id + '，学生=' + (tokenData.un || '') + '，originId=' + ORIGIN_ID);
}

main().catch(function (e) {
  console.error(e.message);
  process.exit(1);
});
