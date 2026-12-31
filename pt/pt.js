'use strict';
// ポルトガル語版：日本語版の画面（../index.html）を読み込み、文字を置き換えてから app.js を動かす。
// ここにない文字は日本語のまま出るので、index.html に文字を足したらここにも足す。
// app.js の中の文字は、app.js の tr('日本語', 'português') に書く。
const PT_TEXT = {
  // 今日
  '今日は完了しました': 'Treino de hoje concluído',
  '今日は休養日': 'Hoje é dia de descanso',
  'やる場合は「追加分」として記録されます': 'Se treinar, fica salvo como “extra”',
  '今週': 'Esta semana',
  '日連続': ' dias seguidos',
  '今日のメニュー': 'Treino de hoje',
  '開始': 'Começar',
  // 記録
  '記録': 'Progresso',
  '前の月': 'Mês anterior',
  '次の月': 'Próximo mês',
  '完了': 'Completo',
  '途中': 'Parcial',
  '休養日': 'Descanso',
  '週ごとの達成率（過去8週・月〜土の完了日）': 'Dias completos por semana (últimas 8 semanas, seg. a sáb.)',
  '累計': 'Total',
  'スクワット': 'Agachamento',
  'プランク': 'Prancha',
  '実施日数': 'Dias de treino',
  'メダル': 'Medalhas',
  '履歴': 'Histórico',
  'もっと見る': 'Ver mais',
  // 設定
  '設定': 'Ajustes',
  '① スクワット': '① Agachamento',
  '④ プランク': '② Prancha',
  '回数': 'Repetições',
  'セット数': 'Séries',
  'セット間の休憩': 'Descanso entre séries',
  '始める前の休憩': 'Descanso antes de começar',
  '秒数': 'Duração',
  '減らす': 'Diminuir',
  '増やす': 'Aumentar',
  '変えた値は次のトレーニングから反映されます。': 'As mudanças valem a partir do próximo treino.',
  '合図': 'Avisos',
  '音・振動・声の案内': 'Som, vibração e voz',
  'お祝い': 'Comemorações',
  '連続日数のお祝い': 'Medalhas por dias seguidos',
  '見た目': 'Aparência',
  '記録の保存': 'Seus dados',
  'データ（バックアップ）': 'Dados (backup)',
  '閉じる': 'Fechar',
  '音': 'Som',
  '振動': 'Vibração',
  '声の案内': 'Voz',
  'セットの開始・休憩・残り10秒・5秒前などを声で知らせる': 'Avisa por voz o início das séries, o descanso e os segundos finais',
  '音・振動・声を試す': 'Testar som, vibração e voz',
  '明るい色にする': 'Tema claro',
  'オフにすると黒い画面に戻ります': 'Desligue para voltar à tela escura',
  'アクセントの色': 'Cor de destaque',
  'ボタン・カレンダー・グラフなどの色': 'Cor dos botões, do calendário e dos gráficos',
  'オレンジ': 'Laranja',
  '青': 'Azul',
  '緑': 'Verde',
  'ピンク': 'Rosa',
  '紫': 'Roxo',
  '文字の大きさ': 'Tamanho do texto',
  '今日・記録・設定の画面': 'Nas telas Hoje, Progresso e Ajustes',
  'ふつう': 'Normal',
  '大きめ': 'Grande',
  'お祝いの紙吹雪': 'Confete nas comemorações',
  'オフにするとメダルだけを表示します': 'Desligue para mostrar só a medalha',
  '連続日数がこの日数に届いた日に、完了画面でメダルを渡してお祝いします（7日からシルバー、30日からゴールド、100日からプラチナ）。消すときは日数を押してください。':
    'Ao completar estes dias seguidos, você ganha uma medalha no fim do treino (prata a partir de 7 dias, ouro a partir de 30, platina a partir de 100). Toque em um número para remover.',
  '日数を入力': 'Nº de dias',
  'お祝いする日数': 'Dias seguidos para comemorar',
  '追加': 'Adicionar',
  'お祝いを見てみる': 'Ver uma comemoração',
  '押すたびに、次のお祝い（メダル→パーフェクトウィーク→累計）を表示します': 'Cada toque mostra a próxima: medalhas, semana perfeita e total',
  '記録を書き出す（バックアップ）': 'Salvar backup',
  'バックアップから読み込む': 'Restaurar backup',
  '記録をすべて消す': 'Apagar todos os treinos',
  '記録と設定はこのスマホの中と、自動保存を始めた場合は GitHub の非公開の保管場所にだけ保存されます。':
    'Seus treinos ficam só neste celular. Se você apagar os dados do site no Chrome, eles somem; por isso, salve um backup de vez em quando.',
  // トレーニング中・完了
  '一時停止': 'Pausar',
  '中止': 'Encerrar',
  '秒': 's',
  'おつかれさま！': 'Muito bem!',
  '日曜の追加分': 'Treino extra de domingo',
  '今日の所要時間': 'Tempo de treino',
  '今週の達成状況': 'Esta semana',
  'ホームへ': 'Voltar ao início',
  'おめでとう！': 'Parabéns!',
  'さらに達成': 'E tem mais',
  'これまでの合計': 'Total até agora',
  'やったね！': 'Oba!',
  // 下のタブ
  '今日': 'Hoje',
};

(async () => {
  try {
    const res = await fetch('../index.html');
    if (!res.ok) throw new Error(String(res.status));
    const body = new DOMParser().parseFromString(await res.text(), 'text/html').body;
    body.querySelectorAll('script').forEach((el) => el.remove());

    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const pt = PT_TEXT[node.data.trim()];
      if (pt) node.data = pt;
    }
    for (const attr of ['aria-label', 'placeholder']) {
      body.querySelectorAll(`[${attr}]`).forEach((el) => {
        const pt = PT_TEXT[el.getAttribute(attr)];
        if (pt) el.setAttribute(attr, pt);
      });
    }

    document.body.replaceChildren(...body.childNodes);
    const app = document.createElement('script');
    app.src = '../app.js';
    document.body.append(app);
  } catch {
    document.body.textContent = 'Não foi possível abrir o app. Verifique a internet e abra de novo.';
  }
})();
