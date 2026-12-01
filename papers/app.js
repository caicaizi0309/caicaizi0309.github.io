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
  elastic: '鍗歌浇鍚庡ぇ浣撹兘鎭㈠鍘熺姸銆傚湪绾挎€ц繎浼间笅锛岃儭鍏嬪畾寰嬪啓浣?蟽 = E蔚锛屾枩鐜?E 灏辨槸寮规€фā閲忋€?,
  yield: '鏉愭枡寮€濮嬪彂鐢熶笉鍙€嗗鎬у彉褰㈢殑鍒嗙晫銆傝鏂囧厛棰勬祴杩欎釜鐐癸紝鍐嶅喅瀹氫袱濂楁ā鍨嬪悇鑷礋璐ｅ摢涓€娈点€?,
  plastic: '鍗歌浇鍚庝粛浼氱暀涓嬫案涔呭彉褰€備綔鑰呮寜鏉愭枡绫诲瀷鍒嗗埆宓屽叆 Voce 鎴?Hollomon 纭寲瀹氬緥銆?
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
      quiz.querySelector('.quiz-feedback').textContent = correct ? '姝ｇ‘銆備綘鎶撲綇浜嗕綔鑰呮柟娉曟垚绔嬬殑鏉′欢銆? : '鍐嶆兂涓€姝ワ細鍏抽敭涓嶅彧鏄暟鎹噺锛岃€屾槸绾︽潫鎴栨簮鐭ヨ瘑鏄惁涓庣洰鏍囪涓虹浉绗︺€?;
    });
  });
});

