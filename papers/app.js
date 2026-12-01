const progress = document.querySelector('.read-progress span');
if (progress) {
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = `${max > 0 ? (scrollY / max) * 100 : 0}%`;
  };
  addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();
}

const curveNotes = {
  elastic: '卸载后大体能恢复原状。在线性近似下，胡克定律写作 σ = Eε，斜率 E 就是弹性模量。',
  yield: '材料开始发生不可逆塑性变形的分界。论文先预测这个点，再决定两套模型各自负责哪一段。',
  plastic: '卸载后仍会留下永久变形。作者按材料类型分别嵌入 Voce 或 Hollomon 硬化定律。'
};
document.querySelectorAll('[data-note]').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-note]').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    document.querySelector('#curve-note').textContent = curveNotes[button.dataset.note];
  });
});

document.querySelectorAll('[data-tab]').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-tab], .tab-panel').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    document.querySelector(`#${button.dataset.tab}`).classList.add('active');
  });
});

document.querySelectorAll('.quiz').forEach((quiz) => {
  quiz.querySelectorAll('[data-choice]').forEach((button) => {
    button.addEventListener('click', () => {
      quiz.querySelectorAll('[data-choice]').forEach((item) => item.classList.remove('correct', 'wrong'));
      const correct = button.dataset.choice === quiz.dataset.answer;
      button.classList.add(correct ? 'correct' : 'wrong');
      quiz.querySelector('.quiz-feedback').textContent = correct ? '正确。你抓住了作者方法成立的条件。' : '再想一步：关键不只是数据量，而是约束或源知识是否与目标行为相符。';
    });
  });
});
